import {checkStudio} from './studio-checks.mjs'
import {checkAgency} from './agency-checks.mjs'
import {mock} from 'node:test'
import {runAIScan} from '../src/services/ai/aiScan.service.js'
import Business from '../src/models/Business.js'
import WebsiteAudit from '../src/models/WebsiteAudit.js'
import {Lead} from '../src/routes/leads.js'
// Only synthetic workspaces on a local replica set. No credentials or network providers.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import api from '../src/app.js'
import User from '../src/models/user.js'
import Workspace from '../src/models/workspace.js'
import PlatformAudit from '../src/models/PlatformAudit.js'
import {createToken} from '../src/controllers/auth.controller.js'
import {withSpendWorkspace,budgeted,spendStatus} from '../src/services/aiSpend.js'

assert.equal(process.env.NODE_ENV,'test')
const key=()=>randomBytes(32).toString('hex')
process.env.JWT_SECRET=key()
await mongoose.connect('mongodb://127.0.0.1:27017/commercial_'+key().slice(0,16)+'?replicaSet=rs0',{serverSelectionTimeoutMS:15000})
try{
  const [first,second]=await Workspace.create([{name:'First'},{name:'Second'}])
  const account=(workspace,role='owner',platformRole='user')=>User.create({
    name:'Sample',email:key()+'@example.invalid',password:key(),emailVerified:true,
    platformRole,memberships:[{workspace:workspace._id,role,status:'active'}],
  })
  const owner=createToken(await account(first),first.id)
  const operator=createToken(await account(second,'owner','super_admin'),second.id)
  const get=(path,token=owner)=>request(api).get('/api/'+path).set('Authorization','Bearer '+token)
  const post=(path,body,token=owner)=>request(api).post('/api/'+path).set('Authorization','Bearer '+token).send(body)
  const gate=(body,token=operator)=>request(api).patch('/api/platform/ai-spend').set('Authorization','Bearer '+token).send(body)
  const policy={version:'fixture-v1',planTokens:{trial:10000,agency:10000},providerTokens:{gemini:20000,openai:20000,claude:20000,perplexity:20000},plans:{trial:40},providers:{gemini:50,openai:50,claude:50,perplexity:50},
    rates:Object.fromEntries(['gemini','openai','claude','perplexity'].map(x=>[x+'/sample',{fixed:9,input:10,output:10}]))}
  process.env.AI_SPEND_WORKSPACES='*'
  process.env.AI_SPEND_POLICY=JSON.stringify(policy)
  let calls=0
  const run=async()=>{calls++;return {usageMetadata:{promptTokenCount:20,totalTokenCount:35}}}
  const invoke=(w,provider='gemini',work=run,extra={})=>withSpendWorkspace(w.id,()=>budgeted({
    provider,model:'sample',action:'test',prompt:'NEVER RETAIN',maxOutput:100,...extra
  },work))
  const batch=await Promise.allSettled(Array.from({length:20},()=>invoke(first)))
  assert.equal(batch.filter(x=>x.status==='fulfilled').length,4)
  assert.equal(calls,4)
  await assert.rejects(invoke(first,'openai'),{code:'AI_BUDGET'})
  const pause={provider:'gemini',paused:true,revision:0,reason:'Fixture pause'}
  await gate(pause,owner).expect(403)
  await gate(pause).expect(200)
  await gate(pause).expect(409)
  await assert.rejects(invoke(second),{code:'AI_BUDGET'})
  await gate({...pause,revision:1,paused:false}).expect(200)
  await invoke(second)
  await assert.rejects(invoke(second),{code:'AI_BUDGET'})
  await assert.rejects(invoke(second,'claude',run,{model:'unknown'}),{code:'AI_BUDGET'})
  await assert.rejects(invoke(second,'openai',run,{grounded:true}),{code:'AI_BUDGET'})
  await invoke(second,'claude',async()=>({usage:{input_tokens:2,output_tokens:12}}))
  await invoke(second,'perplexity',async()=>({}))
  await assert.rejects(invoke(second,'openai',async()=>{throw Error('timeout')}),/timeout/)
  const spend=(await spendStatus()).providers
  assert.deepEqual(spend.map(x=>[x.used,x.held]),[[50,0],[0,10],[10,0],[0,10]])
  assert.equal(calls,5)
  assert.equal(await PlatformAudit.countDocuments({action:'ai_provider_control'}),2)
  assert.equal((await get('platform/metrics',operator).expect(200)).body.aiSpend.providers.length,4)
  assert.ok(!JSON.stringify(await mongoose.model('AiSpendEntry').find().lean()).includes('NEVER RETAIN'))
  const entry=await mongoose.model('AiSpendEntry').findOne({provider:'openai'})
  const resolution={id:entry.id,used:4,reason:'Fixture invoice #1'}
  const review=()=>post('platform/ai-spend/review',resolution,operator)
  await review().expect(409)
  await mongoose.model('AiSpendEntry').collection.updateOne({_id:entry.id},{$set:{createdAt:new Date(Date.now()-360000)}})
  await post('platform/ai-spend/review',resolution).expect(403)
  await review().expect(200)
  await review().expect(409)
  assert.equal((await spendStatus()).providers[1].held,0)
  assert.equal((await spendStatus()).providers[1].used,4)
  console.log('PASS: 20 concurrent requests, four admitted, shared workspace and provider ceilings, pause audit, unknown costs held')
  const [shop,other,branch]=await Business.create(['Jaipur','Agra','Lucknow'].map(city=>({
    workspaceId:first._id,city,category:'Ceramics',name:'Studio '+city,website:'https://shop.example/'
  })))
  const endpoint='tools/outcomes/'+shop.id
  await get(endpoint).expect(404)
  process.env.OUTCOME_DESK_WORKSPACES='*'
  await get(endpoint,operator).expect(404)
  assert.equal((await get(endpoint).expect(200)).body.allowed,false)
  await Workspace.updateOne({_id:first._id},{$set:{plan:'growth',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}})
  const day=86400000
  const scope={businessId:shop._id,workspaceId:first._id}
  await Lead.create([{...scope,source:'Website',stage:'Won',name:'Private name',createdAt:new Date(Date.now()-day)},
    {...scope,source:'Website',stage:'Won',createdAt:new Date(Date.now()-10*day)},
    {...scope,workspaceId:second._id,source:'Website',stage:'New',createdAt:new Date(Date.now()-day)}])
  const audit=(status,at,url=shop.website)=>WebsiteAudit.create({...scope,requestedUrl:shop.website,url,
    auditedAt:new Date(at),elapsedMs:1,auditVersion:2,httpStatus:200,checks:[{key:'title',status,title:'Page title',action:'Add a page title'}]})
  const base=await audit('needs_attention',Date.now()-day)
  const track={action:'track',baseline:base.id,key:'title',revision:0,approved:true}
  const read=async()=> (await get(endpoint).expect(200)).body
  assert.deepEqual((await read()).leads,{current:1,previous:1,won:1})
  await post(endpoint,{...track,approved:false}).expect(400)
  await post('tools/outcomes/'+other.id,track).expect(409)
  const admin=createToken(await account(first,'admin'),first.id)
  await post(endpoint,track,admin).expect(403)
  await post(endpoint,track).expect(200)
  await post(endpoint,track).expect(409)
  assert.equal((await read()).review.status,'waiting')
  await audit('passed',Date.now(),'https://different.example/')
  assert.equal((await read()).review.status,'changed')
  await audit('needs_attention',Date.now())
  assert.equal((await read()).review.status,'open')
  await audit('passed',Date.now())
  assert.equal((await read()).review.status,'verified')
  await post(endpoint,{action:'close',approved:true,revision:1}).expect(200)
  assert.equal((await read()).review,null)
  console.log('PASS: scoped website baselines, changed target, verification after consent, CRM outcomes and close')
  const reportPath='tools/client-reports'
  await get(reportPath).expect(402)
  await Workspace.updateMany({},{$set:{plan:'agency',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}})
  await get(reportPath,createToken(await account(first,'member'),first.id)).expect(404)
  const list=async()=> (await get(reportPath).expect(200)).body.items
  const rows=await list()
  assert.equal(rows.length,3)
  assert.equal(rows.find(x=>x.id===branch.id).snapshot.leads.current,0)
  assert.equal((await get(reportPath,operator)).body.items.length,0)
  const selected=rows.find(x=>x.id===shop.id)
  const decide=(action,revision,token=owner,id=shop.id)=>post(reportPath+'/'+id,
    {action,revision,digest:selected.digest,approved:true},token)
  await decide('export',0).expect(409)
  await decide('approve',0,admin).expect(403)
  await decide('approve',0,owner,other.id).expect(409)
  const approvals=await Promise.all([decide('approve',0),decide('approve',0)])
  assert.deepEqual(approvals.map(r=>r.status).sort(),[200,409])
  await decide('export',1,operator).expect(409)
  const download=(await decide('export',1,admin).expect(200)).body
  assert.deepEqual(download.report,selected.snapshot)
  for(const hidden of [other.name,branch.name,'Private name',first.id,shop.id])assert.ok(!JSON.stringify(download).includes(hidden))
  await decide('withdraw',1).expect(200)
  await decide('export',1).expect(409)
  await decide('approve',2).expect(200)
  await Lead.create({...scope,source:'Website',stage:'New',createdAt:new Date(Date.now()-day)})
  assert.equal((await list()).find(x=>x.id===shop.id).ready,false)
  await decide('export',3).expect(409)
  assert.equal(await PlatformAudit.countDocuments({action:'client_report_export'}),1)
  console.log('PASS: three properties, paid-plan gate, sign-off race, private single-client output, stale approval and withdrawal')
  await checkAgency({first,second,account,shop,branch,other,post,get,admin})
  await checkStudio({first,second,account,branch,post,get,admin})
  const prompts=['Who makes ceramics in Jaipur?']
  const providers=['claude','perplexity']
  const command={businessId:shop.id,prompts,providers}
  await post('scans',command).expect(400)
  const callsMade=[]
  const transport=mock.method(globalThis,'fetch',async(url,options)=>{
    const body=JSON.parse(options.body)
    callsMade.push(url)
    assert.equal(options.redirect,'error')
    assert.equal(body.model,'sample')
    const usage={input_tokens:5,output_tokens:8}
    if(url==='https://api.anthropic.com/v1/messages'){
      assert.equal(body.messages[0].content,prompts[0])
      assert.equal(options.headers['x-api-key'],'synthetic')
      return Response.json({model:'sample',content:[{type:'text',text:'Studio Jaipur'}],usage})
    }
    assert.equal(url,'https://api.perplexity.ai/v1/agent')
    assert.equal(body.input,prompts[0])
    assert.deepEqual(body.tools,[])
    assert.equal(options.headers.Authorization,'Bearer synthetic')
    return Response.json({model:'sample',output:[{type:'message',content:[{type:'output_text',text:'Pottery studio'}]}],usage})
  })
  Object.assign(process.env,{AI_SCAN_EXTENSIONS_WORKSPACES:first.id,ANTHROPIC_API_KEY:'synthetic',PERPLEXITY_API_KEY:'synthetic',
    ANTHROPIC_MODEL:'sample',PERPLEXITY_MODEL:'sample',AI_SPEND_POLICY:JSON.stringify({...policy,plans:{agency:90}})})
  assert.deepEqual((await get('auth/me').expect(200)).body.data.workspace.extraScanProviders,providers)
  assert.deepEqual((await get('auth/me',operator).expect(200)).body.data.workspace.extraScanProviders,[])
  await post('scans',command).expect(201)
  await assert.rejects(withSpendWorkspace(second.id,()=>runAIScan(prompts,providers)),/Unsupported/)
  const answers=await withSpendWorkspace(first.id,()=>runAIScan(prompts,providers))
  transport.mock.restore()
  assert.equal(callsMade.length,2)
  assert.deepEqual(answers.map(a=>a.provider),providers)
  assert.deepEqual(answers.map(a=>a.rawResponse),['Studio Jaipur','Pottery studio'])
  assert.ok(answers.every(a=>a.evidenceType==='ai_generated'&&!a.sources.length&&a.usage.totalTokens===13))
  assert.equal((await spendStatus()).providers[0].tokens,175)
  const workspaces=await Workspace.create(Array.from({length:20},(_,i)=>({name:'Load '+i})))
  const tokenPolicy={...policy,plans:{trial:500},planTokens:{trial:700},
    providers:{openai:1000},providerTokens:{openai:14000}}
  process.env.AI_SPEND_POLICY=JSON.stringify(tokenPolicy)
  const replies=await Promise.all(workspaces.map((w,i)=>invoke(w,'openai',async()=>({
    answer:i,usage:{input_tokens:550,output_tokens:50}
  }))))
  assert.deepEqual(replies.map(r=>r.answer),workspaces.map((_,i)=>i))
  await assert.rejects(invoke(workspaces[0],'openai'),{code:'AI_BUDGET'})
  assert.equal((await spendStatus()).providers[1].tokens,20*600+Buffer.byteLength('NEVER RETAIN')+512+100)
  console.log('PASS: 20 independent workspaces and token ceiling below monetary ceiling')
  console.log('PASS: explicit Claude and Perplexity scan enrollment, execution-time scope, metered direct responses using fake transports')
}finally{
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
