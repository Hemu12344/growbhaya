// CI only. Use the built SPA and real Express CORS + health routes. All network
// calls, including those for synthetic origin headers, terminate on loopback.
import assert from 'node:assert/strict'
import {checkRelease} from './check-release.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import express from 'express'
import mongoose from 'mongoose'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'

assert.equal(process.env.NODE_ENV,'test')
const sha=process.env.GITHUB_SHA
assert.match(sha,/^[a-f0-9]{40}$/)
const origins=['https://www.growbhaya.com','https://growbhaya.com','https://pr-1--fixture.amplify.app']
process.env.CLIENT_URL=[origins[0],origins[2]].join(',')
const {default:api}=await import('../src/app.js')
const staticDir=fileURLToPath(new URL('../../client/dist/',import.meta.url))
const app=express()
app.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
app.use(express.static(staticDir))
app.get('/*path',(_,res)=>res.sendFile(staticDir+'index.html'))
await mongoose.connect('mongodb://127.0.0.1:27017/verify_'+randomUUID()+'?replicaSet=rs0')
const server=app.listen(0,'127.0.0.1')
try {
  await once(server,'listening')
  // All synthetic owners, stores and buyers share one loopback IP. On a fast
  // runner several journeys can otherwise consume the same 60s API window.
  // Wait only between independent actors, never retry writes or relax limits.
  async function reserveWindow(journey,minimum=120){
    const read=async()=>{
      const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/site')
      await r.arrayBuffer()
      const h=r.headers.get('ratelimit')||''
      const left=Number(/remaining=(\d+)/.exec(h)?.[1])
      const reset=Number(/reset=(\d+)/.exec(h)?.[1])
      assert.ok(Number.isInteger(left)&&reset>=0&&reset<=60,'Expected API rate limit headers')
      return {left,reset}
    }
    const {left,reset}=await read()
    console.log('API requests remaining before',journey,left)
    if(left>=minimum)return
    await wait((reset+1)*1000)
    assert.ok((await read()).left>=minimum,'Insufficient API window before '+journey)
  }
  const request=(value,options)=>{
    const {pathname}=new URL(value)
    assert.ok(['GET','OPTIONS'].includes(options.method||'GET'))
    return fetch('http://127.0.0.1:'+server.address().port+pathname,options)
  }
  for(const origin of origins) await checkRelease(origin,'https://api.invalid',sha,sha,request)
  await assert.rejects(checkRelease('https://other.invalid','https://api.invalid',sha,sha,request),/Origin unavailable/)
  console.log('PASS: built routes, API revision, www, apex, configured preview and denied origin on loopback')
  const {default:Workspace}=await import('../src/models/workspace.js')
  const {default:User}=await import('../src/models/user.js')
  const {default:Business}=await import('../src/models/Business.js')
  const {default:Audit}=await import('../src/models/PlatformAudit.js')
  const {createToken}=await import('../src/controllers/auth.controller.js')
  const ids={},sessions={}
  for (const intent of ['web','team']) {
    const workspace=await Workspace.create({name:'Pilot '+intent})
    const user=await User.create({name:'Pilot owner',email:intent+'@example.invalid',
      emailVerified:true,password:randomUUID(),memberships:[{workspace:workspace.id,role:'owner',status:'active'}]})
    ids[intent]=workspace.id
    sessions[intent]=createToken(user,workspace.id)
  }
  process.env.SIMPLE_SETUP_WORKSPACES=process.env.ADAPTIVE_ENTRY_WORKSPACES=Object.values(ids).join(',')
  const browser=spawn('python',['scripts/entry-pilot.py'],{stdio:['pipe','inherit','inherit']})
  browser.stdin.end(JSON.stringify({base:'http://127.0.0.1:'+server.address().port,sessions}))
  const [exit]=await once(browser,'exit')
  assert.equal(exit,0)
  for (const [intent,workspaceId] of Object.entries(ids)) {
    const businesses=await Business.find({workspaceId})
    assert.equal(businesses.length,1)
    assert.equal(businesses[0].website,intent==='web'?'https://ceramics.example.com/':'')
    assert.equal((await Workspace.findById(workspaceId)).plan,'trial')
    assert.equal(await Audit.countDocuments({workspace:workspaceId,action:'confirm_first_'+intent}),1)
  }
  assert.equal(await mongoose.model('SetupBudget').countDocuments({}),0)
  const businesses={}
  for(const [intent,workspaceId] of Object.entries(ids)){
    const business=await Business.findOne({workspaceId})
    businesses[intent]=business.id
    await Workspace.updateOne({_id:workspaceId},{$set:{
      plan:intent==='team'?'agency':'growth',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}})
    if(intent==='web'){
      const page={workspaceId,businessId:business.id,requestedUrl:business.website,url:business.website,httpStatus:200,elapsedMs:120}
      const checks=[
        {key:'title',title:'Page title',action:'Use a descriptive title on your homepage.',observation:'Missing title'},
        {key:'description',title:'Meta description',action:'Write a short page summary.',observation:'No description found'},
        {key:'https',title:'Secure connection',observation:'HTTPS available'},
        {key:'canonical',title:'Canonical URL',observation:'One canonical URL'}
      ]
      for(const before of [true,false])await mongoose.model('WebsiteAudit').create({...page,
        auditedAt:new Date(Date.now()-(before?172800000:10000)),
        checks:checks.map((c,i)=>({...c,status:(before?[1,3]:[0,1]).includes(i)?'needs_attention':'passed',
          ...(before&&i===0?{observation:'Title present'}:before&&i===3?{observation:'Missing canonical'}:{})}))})
      process.env.AUDIT_MOVEMENT_WORKSPACES=ids.web
    }
    else for(const city of ['Agra','Delhi'])await Business.create({workspaceId,name:'Other client '+city,category:'Gallery',city})
  }
  const {Presence}=await import('../src/routes/presence.js')
  const page=await Presence.create({workspaceId:ids.web,businessId:businesses.web,slug:'1234567890abcdef12345678',
    handle:'studio-jaipur',revision:2,draft:{name:'UNPUBLISHED'},live:{
      name:'Ceramics & Clay',industry:'retail',theme:'Ocean',about:'</script><img src=x onerror=alert(1)> $&',
      location:'Jaipur',catalogue:['Tea cups'],hours:'Open daily',whatsapp:''}})
  const publicPage=suffix=>fetch('http://127.0.0.1:'+server.address().port+'/api/presence/public/'+page.slug+'/'+suffix)
  assert.equal((await publicPage('document')).status,404)
  process.env.SHOP_HTML_WORKSPACES=ids.web
  const response=await publicPage('document')
  assert.equal(response.status,200)
  assert.equal(response.headers.get('x-robots-tag'),'noindex, nofollow')
  const html=await response.text()
  assert.ok(html.includes('<h1>Ceramics &amp; Clay</h1>')&&html.includes('Tea cups')&&html.includes(sha))
  assert.ok(!html.includes('UNPUBLISHED')&&!html.includes('<img')&&!html.includes(ids.web))
  assert.equal(JSON.parse(html.split('application/ld+json">')[1].split('</script>')[0]).url,'https://www.growbhaya.com/p/studio-jaipur')
  const sitemap=await (await publicPage('sitemap.xml')).text()
  assert.ok(sitemap.includes('<loc>https://www.growbhaya.com/p/studio-jaipur</loc>')&&!sitemap.includes(page.slug))
  await Presence.updateOne({_id:page._id},{$set:{live:null}})
  for(const suffix of ['document','sitemap.xml'])assert.equal((await publicPage(suffix)).status,404)
  console.log('PASS: initial HTML, canonical, JSON-LD, sitemap, escape, revision, private draft and removal')
  const staff=await Workspace.create({name:'Operations'})
  const operator=await User.create({name:'Operator',email:'team-owner@example.invalid',emailVerified:true,
    platformRole:'super_admin',password:randomUUID(),memberships:[{workspace:staff.id,role:'owner',status:'active'}]})
  sessions.owner=createToken(operator,staff.id)
  const {testObservations}=await import('./pilot-observations.mjs')
  await testObservations(api,sessions,operator,staff)
  const {testDesigns}=await import('./design-pilot.mjs')
  await reserveWindow('merchant and shopper',150)
  await testDesigns(api,server)
  process.env.OUTCOME_DESK_WORKSPACES=process.env.AI_SPEND_WORKSPACES=Object.values(ids).join(',')
  process.env.AI_SPEND_POLICY=JSON.stringify({version:'sample',planTokens:{agency:10000,growth:5000},providerTokens:{gemini:20000},plans:{agency:200,growth:100},providers:{gemini:500},rates:{}})
  process.env.AGENCY_REVIEW_WORKSPACES=ids.team
  process.env.AGENCY_STUDIO_WORKSPACES=ids.team
  const branches=await Business.find({workspaceId:ids.team}).sort({_id:1})
  const at=n=>new Date(Date.now()-86400000*n)
  const web={workspaceId:ids.web,businessId:businesses.web}
  const craft='craftjournal.example.com',site='ceramics.example.com'
  await mongoose.model('Competitor').create({...web,name:'Blue Clay',normalizedName:'blue clay',status:'approved'})
  for(const before of [true,false]){
    const prompts=['Where can I find handmade cups in Jaipur?','Which local stores sell stoneware?','Who makes custom pottery?']
    const results=prompts.map((prompt,n)=>{
      const domain=(before?n===1:n===0)?site:craft
      const provider=n===1?'gemini':'openai'
      return {prompt,provider,status:'completed',model:'sample',evidenceType:'search_grounded',
        rawResponse:'Private fixture answer',geoAnalysis:{mentionStatus:n===0?'mentioned':'not_mentioned'},
        competitorDetails:n===1?[{name:'Blue Clay',verified:true}]:[],
        sources:[{url:'https://'+domain+'/articles?secret=hidden',sourceType:provider==='gemini'?'provider_grounding':'provider_citation'}]}
    })
    await mongoose.model('Scan').create({...web,status:'completed',createdAt:at(before?10:3),completedAt:at(before?9:2),results})
  }
  const desk=session=>fetch('http://127.0.0.1:'+server.address().port+'/api/tools/outcomes/'+businesses.web,
    {headers:{Authorization:'Bearer '+session}})
  process.env.CITATION_MOVEMENT_WORKSPACES=''
  assert.equal((await (await desk(sessions.web)).json()).citations,undefined)
  process.env.CITATION_MOVEMENT_WORKSPACES=ids.web
  assert.equal((await desk(sessions.team)).status,404)
  const insights=await desk(sessions.web)
  assert.equal(insights.status,200)
  assert.equal(insights.headers.get('cache-control'),'no-store')
  const payload=await insights.json()
  assert.equal(payload.audit.movement.matched,4)
  assert.equal(payload.citations.grounded,3)
  assert.doesNotMatch(JSON.stringify(payload),/Private fixture answer|secret=hidden/)
  await Workspace.updateOne({_id:ids.web},{$set:{plan:'starter'}})
  const lower=await (await desk(sessions.web)).json()
  assert.equal(lower.citations.compare,false)
  assert.ok(lower.citations.rows.every(row=>row.change===null))
  await Workspace.updateOne({_id:ids.web},{$set:{plan:'growth'}})
  console.log('PASS: workspace and subscription boundaries, source minimisation and audit comparisons')
  for(const [i,b] of branches.entries()){
    const scope={workspaceId:b.workspaceId,businessId:b.id}
    const leads=Array.from({length:[14,9,11][i]},(_,n)=>({...scope,source:'Website',name:'Private contact',
      stage:n%4?'New':'Won',createdAt:at(n<[10,2,5][i]?1:10)}))
    await mongoose.model('Lead').create(leads)
    if(i===0){
      await mongoose.model('Competitor').create({...scope,name:'Indigo Works',normalizedName:'indigo works',status:'approved'})
      await mongoose.model('Recommendation').create({...scope,category:'content',status:'completed',title:'Private note',
        fingerprint:'pilot',description:'Private memo',completedAt:at(1)})
      await mongoose.model('Scan').create({...scope,status:'completed',completedAt:at(10),createdAt:at(11),
        results:leads.slice(0,6).map((_,n)=>({provider:['gemini','openai','claude'][n%3],status:'completed',model:'fixture',
          prompt:'Private question '+n,evidenceType:n%2?'ai_generated':'search_grounded',rawResponse:'Private answer',
          geoAnalysis:{mentionStatus:n<2?'mentioned':'not_mentioned'}}))})
    }
    if(i!==2)await mongoose.model('Scan').create({...scope,status:'completed',completedAt:at(2),
      results:leads.slice(0,6).map((_,n)=>({provider:['gemini','openai','claude'][n%3],status:'completed',model:'fixture',
        prompt:'Private question '+n,evidenceType:n%2?'ai_generated':'search_grounded',rawResponse:n>2?'Indigo Works':'Private answer',
        geoAnalysis:{mentionStatus:n<4-i?'mentioned':'not_mentioned'}}))})
  }
  await reserveWindow('dashboard and agency')
  const pilot=spawn('python',['scripts/desk-pilot.py'],{stdio:['pipe','inherit','inherit']})
  pilot.stdin.end(JSON.stringify({base:'http://127.0.0.1:'+server.address().port,sessions,businesses}))
  const [result]=await once(pilot,'exit')
  assert.equal(result,0)
} finally {
  server.close()
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}

// Boot the staging-only middleware in its own process. Use a second Vite
// output directory to leave the subsequent signup and order tests intact.
const staging=spawn(process.execPath,['scripts/staging-rehearsal.mjs'],{stdio:'inherit'})
assert.equal((await once(staging,'exit'))[0],0)
