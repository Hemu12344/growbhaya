// Test-only loopback replica set. Stub every outbound Google request.
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import express from 'express'
import mongoose from 'mongoose'
import request from 'supertest'
import api from '../src/app.js'
import Workspace from '../src/models/workspace.js'
import User from '../src/models/user.js'
import Business from '../src/models/Business.js'
import WebsiteAudit from '../src/models/WebsiteAudit.js'
import {createToken} from '../src/controllers/auth.controller.js'
import {shift,pacificDay} from '../src/services/searchInsights.js'
import {analyzeSEOContent} from '../src/services/seoContent.js'
import {inspectHTML} from '../src/services/websiteAudit.js'
import {verifyProposal} from '../src/services/outcomeDesk.js'
import {readScope} from '../src/services/searchConsole.js'

assert.equal(process.env.NODE_ENV,'test')
const fresh=()=>randomBytes(24).toString('hex')
const oid=()=>new mongoose.Types.ObjectId()
const previous=globalThis.fetch
process.env.JWT_SECRET=fresh()
const at=days=>new Date(Date.now()-days*86400000)
const end=shift(pacificDay(),-3)
const property='https://paper.example.com/'
await mongoose.connect('mongodb://127.0.0.1:27017/search_'+fresh().slice(0,16)+'?replicaSet=rs0',{serverSelectionTimeoutMS:12000})
try{
 const uid=oid()
 const w=await Workspace.create({owner:uid,name:'Paper Studio',guidedStart:'web',plan:'growth',billingMode:'manual',paidEndsAt:at(-1)})
 const b=await Business.create({workspaceId:w.id,name:'Paper Studio',website:property,city:'Jaipur',category:'Design'})
 const scope={workspaceId:w._id,businessId:b._id}
 const url='/api/tools/search-performance/'+b.id
 const review='/api/tools/outcomes/'+b.id
 const origin='https://client.example.org'
 Object.assign(process.env,{OUTCOME_DESK_WORKSPACES:w.id,SEARCH_CONSOLE_WORKSPACES:w.id,SEARCH_CONSOLE_ORIGIN:origin,
  SEARCH_CONSOLE_CLIENT_ID:'demo.apps.googleusercontent.com',SEARCH_CONSOLE_CLIENT_SECRET:fresh(),AI_PROVIDER_MODE:'hold'})
 async function actor(_id,role){
  const u=await User.create({_id,name:'Test',email:fresh()+'@example.invalid',password:fresh(),emailVerified:true,memberships:[{role,workspace:w.id,status:'active'}]})
  const session=createToken(u,w.id)
  const send=(method,path=url,body)=>request(api)[method](path).set('Origin',origin).set('Authorization','Bearer '+session).send(body)
  send.session=session
  return send
 }
 const owner=await actor(uid,'owner'),admin=await actor(oid(),'admin')
 await admin('get').expect(403)
 await admin('get',url+'/export').expect(403)
 await owner('get',url.replace(b.id,oid())).expect(404)
 assert.equal((await owner('get',review).expect(200)).body.search,true)
 const read=async()=>(await owner('get').expect('Cache-Control','no-store').expect(200)).body
 const post=(action,revision,extra={})=>owner('post',url,{property,approved:true,action,revision,...extra})
 assert.equal((await read()).report,null)
 const dates=Array.from({length:56},(_,i)=>({date:shift(end,i-55),clicks:8+i%5+Math.floor(i/7),impressions:200+i*3,position:12-i/10}))
 const data={days:28,dates,end,queries:[]}
 const audit=(days,title)=>{
  const html='<html><head><title>'+title+'</title><meta name="description" content="Paper &amp; ink"></head><body><h1>Handmade <em>stationery</em></h1></body></html>'
  const content=analyzeSEOContent(html)
  assert.equal(verifyProposal({content},'description','Paper & ink'),'verified')
  assert.equal(verifyProposal({content},'h1','Handmade   stationery'),'verified')
  assert.equal(verifyProposal({content},'h1','Other stationery'),'different')
  const checks=inspectHTML(html,{},property).filter(c=>['title','description','h1'].includes(c.key))
  return WebsiteAudit.create({...scope,url:property,requestedUrl:property,httpStatus:200,elapsedMs:10,
   auditVersion:2,auditedAt:at(days),content,checks})
 }
 const baseline=await audit(23,'')
 const proposal='Handmade stationery in Jaipur'
 await owner('post',review,{action:'track',revision:0,approved:true,baseline:baseline.id,key:'title',proposal}).expect(200)
 await mongoose.model('WebsiteCheckReview').updateOne(scope,{$set:{at:at(21)}})
 await audit(20,'Unrelated wording')
 assert.equal((await owner('get',review)).body.review.status,'different')
 await audit(17,proposal)
 assert.equal((await owner('get',review)).body.review.status,'verified')
 await owner('post',review,{action:'close',revision:1,approved:true}).expect(200)
 await audit(1,'')
 console.log('PASS owner isolation, different wording, exact recheck, close and persist evidence')
 await mongoose.model('Competitor').create({...scope,name:'Mint Paper',normalizedName:'mint paper',status:'approved'})
 for(const age of [35,4]){
  const results=['Where to order custom stationery?','Handmade notebooks in Jaipur','Who makes wedding invitations?'].map((prompt,i)=>({
   prompt,provider:'gemini',model:'fixture',status:'completed',evidenceType:'search_grounded',
   rawResponse:i===1||age===35?'Paper Studio, a private answer':'Mint Paper, a private answer',
   geoAnalysis:{mentionStatus:i===1||age===35?'mentioned':'not_mentioned'}
  }))
  await mongoose.model('Scan').create({...scope,status:'completed',createdAt:at(age+1),completedAt:at(age),results})
 }
 await post('import',0,{approved:false,data}).expect(400)
 await post('import',0,{data}).expect(200)
 await post('import',0,{data}).expect(409)
 await post('import',1,{data:{...data,end:'invalid'}}).expect(400)
 const before=await read()
 assert.equal(before.history[0].impact.comparable,true)
 assert.equal(before.rivals.matched,3)
 assert.equal(before.rivals.rivals[0].missed,2)
 assert.equal(before.rivals.rivals[0].before,0)
 assert.doesNotMatch(JSON.stringify(before),/private answer|Unrelated wording/)
 await Workspace.updateOne({_id:w.id},{$set:{plan:'starter'}})
 assert.equal((await read()).report,null)
 await post('import',1,{data}).expect(400)
 await Workspace.updateOne({_id:w.id},{$set:{plan:'growth'}})
 console.log('PASS data revision, approval, plan, matched AI samples, privacy and before/after windows')
 const token=fresh(),code=fresh()
 const calls=[]
 globalThis.fetch=async(target,options)=>{
  const u=new URL(target)
  calls.push(u.hostname)
  const ok=body=>({ok:true,json:async()=>body})
  if(u.hostname==='oauth2.googleapis.com'){
   assert.equal(options.body.get('code'),code)
   return ok({token_type:'Bearer',access_token:token,scope:readScope})
  }
  assert.equal(u.hostname,'www.googleapis.com')
  assert.equal(options.headers.Authorization,'Bearer '+token)
  assert.ok(u.pathname.includes(encodeURIComponent(property)))
  if(!options.body)return ok({siteUrl:property,permissionLevel:'siteFullUser'})
  const q=JSON.parse(options.body)
  assert.equal(q.dataState,'final')
  return ok({rows:q.dimensions[0]==='date'?dates.map(({date,...r})=>({keys:[date],...r})):
   ['Jaipur invitations','hidden@example.org'].map(term=>({keys:[term],impressions:100,clicks:12,position:2}))})
 }
 await post('prepare',1,{days:28,includeTerms:true}).set('Origin','https://other.example.org').expect(403)
 const {state}=(await post('prepare',1,{days:28,includeTerms:true}).expect(200)).body
 await post('google',1,{state,code}).expect(200)
 await post('google',2,{state,code}).expect(409)
 assert.equal(calls.length,4)
 const freshReport=await read()
 assert.equal(freshReport.report.source,'google')
 assert.equal(freshReport.report.keywords.length,1)
 assert.equal(freshReport.snapshots.length,2)
 const json=async()=>JSON.stringify((await owner('get',url+'/export').expect(200)).body)
 const output=await json()
 for(const secret of [token,code,state,'hidden@example.org',process.env.SEARCH_CONSOLE_CLIENT_SECRET])assert.ok(!output.includes(secret))
 await owner('get',url+'?snapshot='+before.report.id).expect(200)
 assert.equal(await mongoose.model('ConsoleRequest').countDocuments(scope),0)
 globalThis.fetch=previous
 console.log('PASS one-time Google grant, origin, current site scope, safe query export and prior report selection')
 if(process.argv.includes('--browser')){
  assert.ok(process.env.ENTRY_DIST)
  const app=express()
  app.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
  app.use(express.static(process.env.ENTRY_DIST))
  app.get('/*path',(_,res)=>res.sendFile(process.env.ENTRY_DIST+'/index.html'))
  const server=app.listen(0,'127.0.0.1')
  try{
   await once(server,'listening')
   const child=spawn('python3',['scripts/search-performance-browser.py'],{stdio:['pipe','inherit','inherit']})
   child.stdin.end(JSON.stringify({origin:'http://127.0.0.1:'+server.address().port,session:owner.session,business:b.id,dates}))
   assert.equal((await once(child,'exit'))[0],0)
  }finally{server.close()}
 }
 const last=(await read()).version
 await Business.updateOne({_id:b.id},{$set:{website:'https://other.example.org/'}})
 assert.equal((await read()).changed,true)
 await post('import',last,{property:'https://other.example.org/',data}).expect(409)
 await Workspace.updateOne({_id:w.id},{$set:{paidEndsAt:at(1)}})
 await owner('get').expect(402)
 assert.ok((await json()).includes('Jaipur invitations'))
 await post('clear',last,{property:'https://other.example.org/'}).expect(200)
 assert.equal((await owner('get',url+'/export')).body.rows.length,0)
 console.log('PASS property isolation, changed-site guard, export and erasure after subscription expiry')
}finally{
 globalThis.fetch=previous
 await mongoose.connection.dropDatabase()
 await mongoose.disconnect()
}
