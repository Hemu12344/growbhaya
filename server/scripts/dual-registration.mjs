// Isolated replica set only. No external identity, mail, SMS or payments.
import assert from 'node:assert/strict'
import {sendVerifyCode} from '../src/services/twilioVerify.js'
import {templates} from '../src/services/indiaSMS.js'
import {createHash,randomBytes} from 'node:crypto'
import {mock} from 'node:test'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import nodemailer from 'nodemailer'
import request from 'supertest'
import {OAuth2Client} from 'google-auth-library'

assert.equal(process.env.NODE_ENV,'test')
// Different runs get independent databases and IP rate limit windows. Neither
// suite changes or bypasses the production rate limit middleware.
const apiSuite=process.argv.includes('--api')
const designSuite=process.argv.includes('--action-design')
const v2=process.argv.includes('--v2')
const workAI=v2&&process.argv.includes('--work')
const siteAI=v2&&!process.argv.includes('--store')&&process.argv.includes('--trial-site')
const storeAI=v2&&process.argv.includes('--store')&&process.argv.includes('--store-design')
if(v2)process.env.VERIFIED_TRIAL_V2='true'
if(!apiSuite&&!designSuite&&!v2){
  // Exercise the entire registration journey through the existing CI entry point.
  const journeys=['login-codes','whatsapp-otp','local-market','guided-registration']
  const suites=journeys.map(file=>[fileURLToPath(new URL('./'+file+'.mjs',import.meta.url))])
  for(const args of [[fileURLToPath(import.meta.url),'--api'],[fileURLToPath(import.meta.url),'--action-design'],...suites]){
    const child=spawn(process.execPath,args,{stdio:'inherit'})
    assert.equal((await once(child,'exit'))[0],0)
  }
}
const random=()=>randomBytes(32).toString('hex')
Object.assign(process.env,{JWT_SECRET:random(),MOBILE_OTP_SECRET:random(),MOBILE_SIGNUP_PILOT:'false',
  LOGIN_MOBILE_ENABLED:'true',GUIDED_REGISTRATION:'true',OTP_ENROLLMENT:'new',SMS_LIVE_APPROVED:'false',GOOGLE_CLIENT_ID:'fixture',
  STORE_LIVE_CHECKOUT:'false',RANKAI_BILLING_MODE:'test',SETUP_AI_PROVIDER:'',
  MAIL_PROVIDER:'smtp',SMTP_HOST:'fixture.invalid',SMTP_PORT:'2525',SMTP_USER:'fake',SMTP_PASS:'fake'})
const {default:api}=await import('../src/app.js')
const {default:User}=await import('../src/models/user.js')
const {default:Invitation}=await import('../src/models/Workspaceinvitation.js')
const db='dual_'+random().slice(0,24)
await mongoose.connect('mongodb://127.0.0.1:27017/'+db+'?replicaSet=rs0')
let server,email,sms
try{
  mock.method(nodemailer,'createTransport',()=>({sendMail:async message=>{
    assert.match(message.to.address,/@example\.invalid$/)
    email=message.text.match(/(\d{6})/)[1]
  }}))
  mock.method(OAuth2Client.prototype,'verifyIdToken',async({idToken,audience})=>({getPayload:()=>({
    iss:'accounts.google.com',aud:audience,exp:Date.now()/1000+60,sub:audience,nonce:idToken,
    email_verified:true,email:audience==='browser'?'web@example.invalid':'google@example.invalid',hd:'example.invalid',name:'Example Studio',
  })}))
  // Simulate Twilio at its HTTP boundary, including template selection.
  const service='VA'+'1'.repeat(32)
  const provider={TWILIO_VERIFY_SID:service,TWILIO_VERIFY_APPROVED:'true',
    TWILIO_API_KEY_SID:'SK'+'2'.repeat(32),TWILIO_API_KEY_SECRET:random(),
    ...Object.fromEntries(templates().map((r,i)=>['TWILIO_'+r.idKey,'HJ'+String(i).repeat(32)]))}
  const fakeSMS=details=>sendVerifyCode({...details,host:'growbhaya.com'},templates(),provider,async(url,{body})=>{
    assert.equal(url,'https://verify.twilio.com/v2/Services/'+service+'/Verifications')
    const to=body.get('To')
    assert.match(to,/^\+9190000000\d{2}$/)
    sms=body.get('CustomCode')
    return {status:201,json:async()=>({service_sid:service,to,status:'pending',channel:'sms',sid:'VE'+'4'.repeat(32)})}
  })
  const sampleDesigns={choices:[
    {design:'Elegant',tone:'pine',intent:'estimate',first:'Gallery',grid:'feature',frame:'arch',invitation:'सर्वे का खर्च पूछें'},
    {design:'Modern',tone:'night',intent:'visit',first:'About',grid:'list',frame:'cut',invitation:'मिलने का समय पूछें'},
    {design:'Editorial',tone:'sand',intent:'dates',first:'Services',grid:'tiles',frame:'soft',invitation:'सर्वे की तारीख़ पूछें'}
  ]}
  if(apiSuite){
    const post=(path,data={},token)=>request(api).post('/api/'+path)
      .set('Authorization',token?'Bearer '+token:'').send(data)
    const get=(path,token)=>request(api).get('/api/'+path).set('Authorization','Bearer '+token)
    const phone={phone:'9000000010',language:'hi',consent:true}
    const local={name:'Example',password:random(),email:'proof@example.invalid',signup:{intent:'local',language:'hi'}}
    await post('auth/register',local).expect(503)
    await post('auth/mobile/first/send',phone).expect(503)
    api.locals.sendDualCode=fakeSMS
    await post('auth/mobile/register/send',phone).expect(404)
    await post('auth/mobile/first/send',{...phone,host:'example.invalid'}).expect(400)
    await post('auth/register',{...local,signupMobileAt:new Date()}).expect(400)
    const proofFor=async number=>{
      const sent=await post('auth/mobile/first/send',{...phone,phone:number}).expect(200)
      const answer={challenge:sent.body.challenge,code:sms}
      const verified=await post('auth/mobile/first/verify',answer).expect(200)
      assert.deepEqual(Object.keys(verified.body.data),['proof'])
      await post('auth/mobile/first/verify',answer).expect(400)
      return verified.body.data.proof
    }
    const mobileProof=await proofFor(phone.phone)
    assert.equal(await User.countDocuments(),0)
    const trials=await Promise.all(['one','two'].map(name=>post('auth/register',{...local,mobileProof,email:name+'@example.invalid'})))
    assert.deepEqual(trials.map(t=>t.status).sort(),[201,400])
    const owner=trials.find(t=>t.status===201).body.data
    const expired=await proofFor('9000000011')
    await mongoose.model('SignupMobileProof').updateMany({},{$set:{expires:new Date(0)}})
    await post('auth/register',{...local,mobileProof:expired}).expect(400)
    assert.equal((await get('auth/workspaces',owner.token).expect(403)).body.code,'EMAIL_REQUIRED')
    const invitation=random()
    await Invitation.create({workspace:owner.workspace.id,role:'member',invitedBy:owner.user.id,
      email:'invite@example.invalid',tokenHash:createHash('sha256').update(invitation).digest('hex'),
      expiresAt:new Date(Date.now()+600000)})
    const invited=await post('workspaces/invitations/register',{name:'Example',token:invitation,password:random()}).expect(201)
    const initial=invited.body.data.token
    assert.equal((await get('auth/me',initial)).body.data.user.verificationStep,'email')
    await post('auth/mobile/member/send',phone,initial).expect(403)
    await post('account/verify',{},initial).expect(200)
    const afterEmail=(await post('account/otp',{code:email},initial).expect(200)).body.token
    await get('auth/me',initial).expect(401)
    assert.equal((await get('auth/workspaces',afterEmail).expect(403)).body.code,'MOBILE_REQUIRED')
    const member=async(token,number)=>{
      const sent=await post('auth/mobile/member/send',{...phone,phone:number},token).expect(200)
      return {challenge:sent.body.challenge,code:sms}
    }
    const answer=await member(afterEmail,'9000000012')
    const another=(await post('auth/register',{...local,signup:undefined}).expect(201)).body.data.token
    await post('account/verify',{},another).expect(200)
    const other=(await post('account/otp',{code:email},another).expect(200)).body.token
    await post('auth/mobile/member/verify',answer,other).expect(400)
    await post('auth/mobile/first/verify',answer).expect(400)
    const completed=await post('auth/mobile/member/verify',answer,afterEmail).expect(200)
    await get('auth/me',afterEmail).expect(401)
    await get('auth/workspaces',completed.body.data.token).expect(200)
    console.log('PASS delivery gates, proof race, expiry, invite and deferred checks, workspace binding and session rotation')

    await post('account/verify',{},owner.token).expect(200)
    const localToken=(await post('account/otp',{code:email},owner.token).expect(200)).body.token
    const shop={startWith:'store',approved:true,language:'hi',name:'Sample Shop',city:'Agra',offer:'Mangoes and apples',category:'Mangoes and apples'}
    const createShop=values=>post('experience/simple/confirm',{...shop,...values},localToken)
    Object.assign(process.env,{LOCAL_FIRST_WEBSITE:'true',LOCAL_START_CHOICE_WORKSPACES:'',MERCHANT_HOME_WORKSPACES:'*'})
    await createShop({}).expect(403)
    process.env.LOCAL_START_CHOICE_WORKSPACES=String(owner.workspace.id)
    await createShop({approved:false}).expect(400)
    await createShop({preferredDesign:'Modern'}).expect(400)
    const firstPresentation={...sampleDesigns.choices[1],intent:'bulk',invitation:'थोक का भाव पूछें'}
    await createShop({firstPresentation}).expect(403)
    Object.assign(process.env,{SIMPLE_SETUP_WORKSPACES:String(owner.workspace.id),LOCAL_ACTION_DESIGN_WORKSPACES:String(owner.workspace.id)})
    const created=(await createShop({firstPresentation}).expect(201)).body.businessId
    assert.equal((await createShop({firstPresentation}).expect(200)).body.businessId,created)
    const path='presence/manage/'+created
    const listing=(await get(path+'/market',localToken).expect(200)).body
    assert.deepEqual(listing.draft.items.map(i=>i.name),['Mangoes','apples'])
    assert.ok(!listing.live&&!listing.slug)
    assert.deepEqual(listing.draft.presentation,firstPresentation)
    const saveMarket=(draft,revision)=>request(api).put('/api/'+path+'/market')
      .set('Authorization','Bearer '+localToken).send({action:'save',draft,revision})
    const saved=(await saveMarket(listing.draft,0).expect(200)).body
    assert.deepEqual(saved.draft.presentation,firstPresentation)
    assert.ok(!saved.live)
    process.env.LOCAL_ACTION_DESIGN_WORKSPACES=''
    await saveMarket({...saved.draft,presentation:sampleDesigns.choices[0]},1).expect(409)
    const oldClient={...saved.draft}
    delete oldClient.presentation
    assert.deepEqual((await saveMarket(oldClient,1).expect(200)).body.draft.presentation,firstPresentation)
    assert.equal(await mongoose.model('Business').countDocuments({workspaceId:owner.workspace.id,startWith:'store'}),1)
    assert.equal(await mongoose.model('PlatformAudit').countDocuments({workspace:owner.workspace.id,action:'confirm_first_shop'}),1)
    assert.equal((await get(path+'/today?summary=1',localToken).expect(200)).body.home.startWith,'store')
    console.log('PASS local store choice, consent, replay, same-business catalogue and no publication')

    // Production default while India SMS registration is pending.
    process.env.OTP_ENROLLMENT='off'
    const nonce=(await post('auth/google/challenge').expect(200)).body.nonce
    const google=(await post('auth/google/register',{credential:nonce}).expect(201)).body.data
    assert.equal((await get('auth/me',google.token)).body.data.user.verificationStep,'email')
    await post('auth/mobile/first/send',phone).expect(404)
    await post('account/verify',{},google.token).expect(200)
    const googleEmail=(await post('account/otp',{code:email},google.token).expect(200)).body.token
    await get('auth/workspaces',googleEmail).expect(200)
    console.log('PASS email OTP on new Google account with live SMS disabled')
  }else{
    api.locals.sendDualCode=fakeSMS
    const work='खेतों का ड्रोन सर्वे और मिट्टी की जाँच'
    // Exercise the actual reservations and provider schema with no network calls.
    const policy={version:'fixture',plans:{trial:10000},providers:{gemini:10000},
      planTokens:{trial:10000},providerTokens:{gemini:10000},rates:{'gemini/fixture':{input:10,output:10,fixed:3}}}
    Object.assign(process.env,{LOCAL_FIRST_WEBSITE:'true',LOCAL_START_CHOICE_WORKSPACES:'*',LOCAL_COVER_PREVIEW:'true',LOCAL_QUICK_ENQUIRY:'true',SIMPLE_SETUP_WORKSPACES:'*',AI_SPEND_WORKSPACES:'*',
      SIMPLE_BRIEF_PROVIDER:'gemini',SIMPLE_BRIEF_MODEL:'fixture',GEMINI_API_KEY:'fixture',AI_SPEND_POLICY:JSON.stringify(policy)})
    if(workAI)Object.assign(process.env,{AI_PROVIDER_MODE:'metered',AI_WORKFLOW_WORKSPACES:'*',GEMINI_MODEL:'fixture',GEMINI_API_KEY:'synthetic'})
    if(siteAI)Object.assign(process.env,{AI_PROVIDER_MODE:'metered',AI_TRIAL_SITE_WORKSPACES:'*',GEMINI_MODEL:'fixture',GEMINI_API_KEY:'synthetic'})
    if(storeAI)Object.assign(process.env,{AI_PROVIDER_MODE:'metered',AI_STORE_WORKSPACES:'*',GEMINI_MODEL:'fixture',GEMINI_API_KEY:'synthetic',
      AI_SPEND_POLICY:JSON.stringify({...policy,planTokens:{trial:30000},providerTokens:{gemini:30000}})})
    if(designSuite)Object.assign(process.env,{LOCAL_ACTION_DESIGN_WORKSPACES:'*',MERCHANT_HOME_WORKSPACES:'*'})
    const transport=mock.method(globalThis,'fetch',async(url,options)=>{
      assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com')
      if(workAI){
        assert.match(options.body,/commissioned artwork/)
        assert.doesNotMatch(options.body,/Kalaa|Jaipur|example.invalid|9000000020|base64/u)
        const design={title:'Custom artwork',stages:['Request','In progress','Delivered'],fields:[{label:'Estimate',kind:'amount'}]}
        return {ok:true,json:async()=>({usageMetadata:{promptTokenCount:380,candidatesTokenCount:110},
          candidates:[{content:{parts:[{text:JSON.stringify(design)}]}}]})}
      }
      if(siteAI){
        assert.match(options.body,/Prints/)
        assert.doesNotMatch(options.body,/Kalaa|Jaipur|example.invalid|9000000020|base64/u)
        const choices=[{layout:'Studio',theme:'Forest',about:'Explore our prints'},{layout:'Classic',theme:'Plum',about:'A collection of prints'}]
        await new Promise(done=>setTimeout(done,1200))
        return {ok:true,json:async()=>({usageMetadata:{promptTokenCount:380,candidatesTokenCount:110},
          candidates:[{content:{parts:[{text:JSON.stringify({choices})}]}}]})}
      }
      if(storeAI){
        assert.ok(options.body.includes('Clay mugs'))
        assert.doesNotMatch(options.body,/Kalaa|Jaipur|example.invalid|9000000020|base64/u)
        const choices=sampleDesigns.choices.map((p,i)=>({...p,art:'craft',cover:['showcase','statement','monogram'][i],
          grid:['tiles','list','feature'][i],tone:['sand','pine','bloom'][i],spacing:i?'compact':'airy',
          intent:'browse',invitation:['See the collection','Ask about ceramics','Explore the range'][i]}))
        await new Promise(done=>setTimeout(done,2100))
        return {ok:true,json:async()=>({usageMetadata:{promptTokenCount:530,candidatesTokenCount:320},
          candidates:[{content:{parts:[{text:JSON.stringify({choices})}]}}]})}
      }
      assert.ok(options.body.includes(work))
      assert.doesNotMatch(options.body,/Owner|example.invalid|धरती साथी|जयपुर|9000000020|data:image|base64/u)
      const text=JSON.stringify(designSuite?sampleDesigns:{family:'other',mark:'landscape',order:['Elegant','Modern','Editorial']})
      return {ok:true,json:async()=>({usageMetadata:{promptTokenCount:211,candidatesTokenCount:23},
        candidates:[{content:{parts:[{text}]}}]})}
    })
    process.env.GOOGLE_CLIENT_ID='browser'
    const site=express()
    site.get('/fixture/email',(_req,res)=>res.json({code:email}))
    site.get('/fixture/sms',(_req,res)=>res.json({code:sms}))
    const dist=resolve(process.env.ENTRY_DIST||fileURLToPath(new URL('../../client/dist/',import.meta.url)))
    site.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
    site.use(express.static(dist))
    site.get('/*path',(_req,res)=>res.sendFile(dist+'/index.html'))
    server=site.listen(0,'127.0.0.1')
    await once(server,'listening')
    const script=fileURLToPath(new URL('../../client/scripts/dual-registration.py',import.meta.url))
    const child=spawn('python3',['-B',script,'http://127.0.0.1:'+server.address().port,...(designSuite?['--action-design']:v2?['--v2',...(workAI?['--work']:[]),...(siteAI?['--trial-site']:[]),...(storeAI?['--store-design']:[]),...(process.argv.includes('--store')?['--store']:[])]:[])],{stdio:'inherit'})
    assert.equal((await once(child,'exit'))[0],0)
    if(v2){
      assert.equal(transport.mock.callCount(),storeAI?2:siteAI||workAI?1:0)
      if(workAI){
        assert.equal(await mongoose.model('AiSpendEntry').countDocuments({state:'settled',action:'workflow'}),1)
        assert.equal(await mongoose.model('LocalSetupCredits').countDocuments({'entries.action':'workflow','entries.state':'used'}),1)
        const boards=await mongoose.model('WorkBoard').find().lean()
        assert.equal(boards.length,1)
        assert.equal(boards[0].revision,4)
        assert.equal(boards[0].rows[0].stage,2)
        assert.equal(await mongoose.model('LocalMarket').countDocuments(),0)
      }
      if(siteAI){
        assert.equal(await mongoose.model('AiSpendEntry').countDocuments({state:'settled',action:'sitePair'}),1)
        assert.equal(await mongoose.model('LocalSetupCredits').countDocuments({'entries.action':'sitePair','entries.state':'used'}),1)
      }
      if(storeAI){
        assert.equal(await mongoose.model('AiSpendEntry').countDocuments({state:'settled',action:'storeDesign'}),2)
        const store=await mongoose.model('LocalMarket').findOne().lean()
        assert.equal(store.revision,1)
        assert.equal(store.draft.presentation.cover,'monogram')
        assert.equal(store.draft.items.length,3)
        assert.ok(!store.live)
      }
      const businesses=await mongoose.model('Business').find().select('+onboarding').lean()
      assert.equal(businesses.length,3)
      assert.equal(businesses.filter(x=>x.entryChannel===(workAI?'work':process.argv.includes('--store')?'store':'website')).length,1)
      assert(businesses.some(x=>x.onboarding?.agency?.count===4))
      assert(businesses.some(x=>x.onboarding?.objective==='Get enquiries'))
      assert.equal(await mongoose.model('VerifiedTrialGrant').countDocuments(),3)
    }else if(designSuite){
      assert.equal(transport.mock.callCount(),2)
      assert.equal(await mongoose.model('AiSpendEntry').countDocuments({state:'settled',action:'storeDesign'}),2)
      const credits=await mongoose.model('LocalSetupCredits').findOne().lean()
      assert.deepEqual(credits.entries.map(e=>[e.action,e.state]),[['actionDesign','used'],['actionDesign','used']])
      assert.equal(await mongoose.model('LocalMarket').countDocuments({revision:1,live:null}),1)
      console.log('PASS voice onboarding, adaptive preview, owner edits, isolated store, privacy and two settled credits')
    }else{
      assert.equal(transport.mock.callCount(),1)
      assert.equal(await mongoose.model('AiSpendEntry').countDocuments({state:'settled',action:'storeDesign'}),1)
      assert.equal(await mongoose.model('LocalSetupCredits').countDocuments({'entries.action':'firstDesign','entries.state':'used'}),1)
      assert.equal(await mongoose.model('Business').countDocuments({category:work,firstMark:'landscape',preferredDesign:'Modern',startWith:'website'}),1)
      const store=await mongoose.model('LocalMarket').findOne().lean()
      assert.equal(store.revision,1)
      assert.ok(!store.live)
      assert.equal(await mongoose.model('PlatformAudit').countDocuments({action:'market_share'}),0)
      for(const intent of ['local','web','team']){
        const account=await User.findOne({email:intent+'@example.invalid'})
        assert.ok(account.dualVerification&&account.emailVerified&&account.signupEmailAt&&account.signupMobileAt)
        assert.ok(!account.phoneVerifiedAt)
        assert.equal(await mongoose.model('PlatformAudit').countDocuments({actor:account._id,action:'signup_mobile_verified'}),1)
      }
      console.log('PASS independent possession checks and audit for three journeys')

      // Reuse the actual verified local account. Simulate a paid plan and
      // intercept the SDK transport. Do not touch a real provider or payment.
      transport.mock.restore()
      const business=await mongoose.model('Business').findOne({category:work}).lean()
      const {workspaceId,name,category,city,localOffer}=business
      const writerToken=async intent=>{
        const u=await User.findOne({email:intent+'@example.invalid'})
        return 'Bearer '+jwt.sign({userId:String(u._id),workspaceId:String(u.memberships[0].workspace),
          tokenVersion:u.tokenVersion||0},process.env.JWT_SECRET,{expiresIn:'5m'})
      }
      const auth=await writerToken('local'),other=await writerToken('web')
      const path='/api/growth/'+business._id+'/website-draft'
      const post=(body,token=auth)=>request(api).post(path).set('Authorization',token).send(body)
      const base={language:'Hindi',style:'Modern',requirements:'सरल भाषा'}
      const review={provider:'gemini',consent:true,facts:{name,category,city,localOffer}}
      const body={...base,review}
      const writer=mock.method(globalThis,'fetch',async(url,options)=>{
        assert.equal(new URL(url).hostname,'generativelanguage.googleapis.com')
        assert.ok(options.body.includes(work)&&options.body.includes(name)&&options.body.includes(base.requirements))
        assert.doesNotMatch(options.body,/private-marker|example.invalid|data:image|base64|9000000020/u)
        const text=JSON.stringify({headline:name,tagline:work,cta:'पूछें',aboutTitle:'हमारे बारे में'})
        return Response.json({usageMetadata:{promptTokenCount:300,candidatesTokenCount:50,totalTokenCount:350},
          candidates:[{content:{role:'model',parts:[{text}]},finishReason:'STOP'}]})
      })
      await post(body).expect(403)
      await mongoose.model('Workspace').updateOne({_id:workspaceId},{$set:{plan:'starter',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}})
      await mongoose.model('Business').updateOne({_id:business._id},{$set:{description:'private-marker'}})
      policy.plans.starter=10000
      policy.planTokens.starter=16000
      policy.providerTokens.gemini=24000
      Object.assign(process.env,{AI_SPEND_POLICY:JSON.stringify(policy),GEMINI_MODEL:'fixture',SHOP_COPY_REVIEW_WORKSPACES:String(workspaceId)})
      const me=await request(api).get('/api/auth/me').set('Authorization',auth).expect(200)
      assert.equal(me.body.data.workspace.simpleSetup.copyReview,true)
      assert.equal(me.body.data.workspace.simpleSetup.websiteAI,'gemini')
      await post(body,other).expect(404)
      await post(base).expect(409)
      await post({...base,review:{...review,consent:false}}).expect(400)
      await post({...base,review:{...review,provider:'openai'}}).expect(409)
      await post({...base,review:{...review,facts:{...review.facts,city:'Pune'}}}).expect(409)
      assert.equal(writer.mock.callCount(),0)
      const generated=await post(body).expect(200)
      assert.equal(generated.body.data.tagline,work)
      await post(body).expect(429)
      assert.equal(writer.mock.callCount(),1)
      assert.equal(await mongoose.model('AiSpendEntry').countDocuments({workspace:workspaceId,state:'settled',action:'website'}),1)
      const balance=await request(api).get('/api/experience/simple/credits').set('Authorization',auth).expect(200)
      assert.equal(balance.body.remaining,8)
      console.log('PASS verified owner, disclosure, stale source, wrong tenant, duplicate and one priced website draft')
    }
  }
}finally{
  server?.close()
  assert.equal(mongoose.connection.name,db)
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
