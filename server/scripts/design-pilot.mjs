import {checkPages} from './store-pages-pilot.mjs'
// Called only after the local release fixture. No provider traffic or credentials.
import {checkMerchantHome} from './merchant-home.mjs'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import {createToken} from '../src/controllers/auth.controller.js'
import {ownerMembership} from '../src/config/guidedRegistration.js'
import Workspace from '../src/models/workspace.js'
import User from '../src/models/user.js'
import Business from '../src/models/Business.js'

export async function testDesigns(api,server){
  assert.equal(process.env.NODE_ENV,'test')
  assert.equal(server.address().address,'127.0.0.1')
  assert.match(mongoose.connection.name,/^verify_/)
  const originalEnv={...process.env}
  const providers=['gemini','openai','claude','perplexity']
  const host=['generativelanguage.googleapis.com','api.openai.com','api.anthropic.com','api.perplexity.ai']
  const caps=list=>Object.fromEntries(list.map(k=>[k,1000000]))
  const plans=caps(['trial','starter','growth','agency'])
  const budgets=caps(providers)
  const policy={version:'design-test',plans,planTokens:plans,providers:budgets,providerTokens:budgets,
    rates:Object.fromEntries(providers.map(id=>[id+'/fixture',{input:10,output:10,fixed:3}]))}
  for(const prefix of ['GEMINI','OPENAI','ANTHROPIC','PERPLEXITY']){
    process.env[prefix+'_MODEL']='fixture'
    process.env[prefix+'_API_KEY']='fixture'
  }
  const uid=new mongoose.Types.ObjectId()
  const workspace=await Workspace.create({name:'Ceramic shop',owner:uid,guidedStart:'local',guidedLanguage:'en'})
  const id=workspace.id
  const owner=await User.create({_id:uid,name:'Shop owner',email:'studio@example.invalid',password:randomUUID(),
    emailVerified:true,memberships:[ownerMembership(workspace)]})
  const token=createToken(owner,id)
  const business=await Business.create({workspaceId:id,name:'Mitti House',city:'Jaipur',category:'Retail',
    localOffer:'Stoneware cups, Clay bowls, Serving platters',siteChoices:['orders']})
  const auth='Bearer '+token
  const post=body=>request(api).post('/api/experience/simple/designs').set('Authorization',auth).send(body)
  const me=async()=>(await request(api).get('/api/auth/me').set('Authorization',auth).expect(200)).body.data.workspace.simpleSetup
  const input={businessId:business.id,providers:['gemini'],kind:'retail',preference:'Elegant',goal:'enquiry',
    consent:true,styles:['Ocean','Plum','Forest'].map(theme=>({theme,layout:'Classic',design:'Modern'}))}
  const activate=plan=>Workspace.updateOne({_id:id},{$set:{plan,billingMode:'manual',paidEndsAt:new Date(Date.now()+3600000)}})
  process.env.SIMPLE_SETUP_WORKSPACES=id
  process.env.BUSINESS_STUDIO_WORKSPACES=id
  process.env.STORE_EDITOR_WORKSPACES=id
  process.env.STORE_PAGES_WORKSPACES=id
  process.env.AI_SPEND_WORKSPACES=id
  process.env.AI_SPEND_POLICY=JSON.stringify(policy)
  const original=globalThis.fetch
  const calls=[]
  const votes=[[0,1,2,3],[1,0,2,3],[2,0,1,3],[3,1,2,0]]
  let fail=false
  globalThis.fetch=async(url,opts)=>{
    const i=host.indexOf(new URL(url).host)
    assert.notEqual(i,-1)
    assert.doesNotMatch(opts.body,/Mitti|Jaipur|Stoneware|Serving|example.invalid/)
    assert.ok(!opts.body.includes(id)&&!opts.body.includes(business.id))
    calls.push(providers[i])
    if(fail&&i===1)return {ok:false}
    const visual=opts.body.includes('Prioritise appointment requests')||opts.body.includes('image-led')?
      {scene:'showroom',frame:'round',font:'display',motion:opts.body.includes('curtain')?'curtain':'rise'}:undefined
    const text=JSON.stringify({visual,picks:votes[i].slice(0,opts.body.includes('Choose 3')?3:4),
      scale:[1,3,5,5][i],space:[2,3,5,1][i],curve:[5,3,4,2][i]})
    return {ok:true,json:async()=>({usage:{input_tokens:30,output_tokens:40},
      ...(i===0?{candidates:[{content:{parts:[{text}]}}]}:i===2?{content:[{type:'text',text}]}:
        {output:[{type:'message',content:[{type:'output_text',text}]}]})})}
  }
  try{
    await post(input).expect(404)
    process.env.DESIGN_STUDIO_WORKSPACES=id
    process.env.AI_SPEND_WORKSPACES=''
    assert.deepEqual((await me()).designs.providers,[])
    await post(input).expect(409)
    process.env.AI_SPEND_WORKSPACES=id
    assert.deepEqual((await me()).designs,{tier:'Basic',limit:1,providers:['gemini']})
    await post({...input,providers}).expect(409)
    await request(api).post('/api/experience/simple/styles').set('Authorization',auth).send(input).expect(409)
    await post({...input,consent:false}).expect(400)
    await post({...input,businessId:new mongoose.Types.ObjectId().toString()}).expect(404)
    await post({...input,goal:'shop'}).expect(403)
    assert.equal(calls.length,0)
    await post(input).expect(200)
    await post(input).expect(429)
    assert.deepEqual(calls,['gemini'])
    await activate('growth')
    assert.equal((await me()).designs.limit,2)
    fail=true
    const pair={...input,goal:'shop',providers:providers.slice(0,2)}
    await post({...pair,providers:pair.providers.slice().reverse()}).expect(409)
    const partial=(await post(pair).expect(200)).body.data
    assert.deepEqual(partial.missing,['openai'])
    assert.equal(partial.votes.length,1)
    fail=false
    await activate('agency')
    const offer=await me()
    assert.deepEqual(offer.designs,{tier:'Luxury',limit:4,providers})
    assert.equal(offer.credits.remaining,58)
    await checkMerchantHome(api,auth,workspace,business)
    const samples=[]
    for(const [plan,name,category,localOffer,tier] of [
      ['trial','Chai Ghar','Cafe','Masala chai, Kulhad chai','Basic'],
      ['growth','Noor Studio','Fashion','Silk saree, Cotton kurta','Premium'],
    ]){
      const actor=new mongoose.Types.ObjectId()
      const w=await Workspace.create({name,plan,owner:actor,guidedStart:'local',guidedLanguage:'en',
        billingMode:'manual',paidEndsAt:new Date(Date.now()+3600000)})
      const u=await User.create({_id:actor,name:'Pilot owner',email:plan+'@example.invalid',password:randomUUID(),
        emailVerified:true,memberships:[ownerMembership(w)]})
      const b=await Business.create({workspaceId:w.id,name,category,localOffer,city:'Lucknow'})
      for(const key of ['SIMPLE_SETUP_WORKSPACES','AI_SPEND_WORKSPACES','DESIGN_STUDIO_WORKSPACES'])process.env[key]+=','+w.id
      samples.push({token:createToken(u,w.id),business:b.id,tier})
    }
    await request(api).post('/api/presence/manage/'+business.id+'/products').set('Authorization',auth).send({
      sku:'GIFTS',name:'Gift hamper',category:'Gifts',description:'Two glazed bowls and a serving platter',priceMinor:90000,stock:2,active:true}).expect(201)
    await request(api).post('/api/presence/manage/'+business.id+'/products').set('Authorization',auth).send({
      sku:'CUPS',name:'Stoneware cups',category:'Tableware',description:'Set of two',priceMinor:65000,stock:5,active:true}).expect(201)
    const pilot=spawn('python',['scripts/design-pilot.py'],{stdio:['pipe','inherit','inherit']})
    pilot.stdin.end(JSON.stringify({base:'http://127.0.0.1:'+server.address().port,token,business:business.id,samples}))
    const [exit]=await once(pilot,'exit')
    assert.equal(exit,0)
    assert.deepEqual(calls.slice(3).sort(),[...providers].sort())
    const profile=(await request(api).get('/api/presence/manage/'+business.id).set('Authorization',auth).expect(200)).body
    assert.equal(profile.live,undefined)
    assert.equal(profile.draft.website.headline,'Handmade in Jaipur')
    assert.equal(profile.draft.website.visual.scene,'showroom')
    assert.equal(profile.draft.website.visual.motion,'drift')
    assert.equal(profile.draft.website.fulfillment,'pickup')
    assert.equal(profile.draft.website.pages.length,2)
    assert.equal(profile.draft.website.pages[0].category,'Tableware')
    assert.equal(profile.draft.website.pages[1].category,'Gifts')
    assert.equal(profile.draft.website.pages[0].title,'Everyday stoneware')
    assert.deepEqual(profile.draft.website.pages[0].blocks.map(b=>b.kind),['visit','catalogue','question'])
    assert.equal(profile.draft.about,'Small batches, fired with care.')
    assert.ok(!profile.draft.website.hiddenSections.includes('About'))
    assert.deepEqual(profile.draft.studioRhythm,{scale:4,space:3,curve:4})
    assert.equal(profile.draft.theme,'Ocean')
    assert.equal((await me()).credits.remaining,54)
    const spend=mongoose.model('AiSpendEntry')
    assert.equal(await spend.countDocuments({workspace:id,action:'storeDesign',state:'settled'}),6)
    assert.equal(await spend.countDocuments({workspace:id,action:'storeDesign',state:'held'}),1)
    await checkPages({api,server,profile,auth,other:samples[0].token,id,business,activate})
    await activate('starter')
    await post({...input,providers}).expect(409)
    assert.equal(calls.length,7)
    console.log('PASS: local 1/2/4 design advice, opt-in pricing, partial failure, plan changes, preview and private owner choice')
  }finally{
    globalThis.fetch=original
    for(const key of Object.keys(process.env))if(!Object.hasOwn(originalEnv,key))delete process.env[key]
    Object.assign(process.env,originalEnv)
  }
}
