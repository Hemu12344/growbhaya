import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sitePrefix,searchReport,reportData,pacificDay,shift,searchImpact,word} from '../src/services/searchInsights.js'
import {readScope,googleSearch,googleEnabled} from '../src/services/searchConsole.js'
import {geoBoard} from '../src/services/geoBoard.js'
import {rivalSignals} from '../src/services/rivalSignals.js'

const end='2026-04-09'
const dates=Array.from({length:56},(_,i)=>({date:shift(end,i-55),clicks:1,impressions:10,position:2}))
const data={days:28,end,dates,queries:[]}
test('Pacific dates are stable across DST and timezones',()=>{
 assert.equal(pacificDay(new Date('2026-03-09T06:05Z')),'2026-03-08')
 assert.equal(pacificDay(new Date('2026-03-09T07:01Z')),'2026-03-09')
 assert.equal(shift('2024-03-01',-1),'2024-02-29')
})
test('only precise URL prefix properties qualify',()=>{
 assert.equal(sitePrefix('https://WWW.Example.com/branch'),'https://www.example.com/branch/')
 for(const url of ['sc-domain:example.com','http://localhost/','https://127.0.0.1/','https://example.org/a?name=unknown','https://a:p@example.org/','https://example.org/test%2f']){
  assert.equal(sitePrefix(url),null)
 }
})
test('missing dates prevent deltas and measured zeros remain explicit',()=>{
 const report=searchReport({...data,dates:dates.slice(1)})
 assert.equal(report.previous.points[0],null)
 assert.equal(report.previous.totals,null)
 assert.equal(report.current.totals.clicks,28)
 assert.equal(report.change.clicks,null)
 const empty=searchReport({...data,dates:dates.map(r=>({...r,clicks:0,impressions:0,position:null}))})
 assert.equal(empty.change.clicks,0)
 assert.equal(empty.change.ctr,null)
 assert.equal(empty.current.totals.position,null)
})
test('CTR and position use impression weights, independent of sampled queries',()=>{
 const last={...dates.at(-1),impressions:70,position:10,clicks:7}
 const report=searchReport({days:7,end,dates:[...dates.slice(-14,-1),last],queries:[{term:'stationery',clicks:900,impressions:2000,position:1}]})
 assert.equal(report.current.totals.position,820/130)
 assert.equal(report.current.totals.ctr,10)
 assert.equal(report.change.clicks,6)
 assert.equal(report.keywords[0].ctr,45)
})
test('reject duplicate days and queries, extra fields, unsafe terms, impossible metrics and invalid ranges',()=>{
 const q={clicks:5,impressions:10,term:'art store',position:6}
 assert.ok(reportData.safeParse(data).success)
 for(const malformed of [{end:'not-a-date'},{end:''},{days:7},{dates:[dates[0],dates[0]]},{dates:[{...dates[0],clicks:11}]},
  {queries:[q,{...q,term:'Art   Store'}]},{dates:[{...dates[0],date:'2026-02-30'}]},{token:'x'}]){
  assert.equal(reportData.safeParse({...data,...malformed}).success,false)
 }
 for(const v of ['=sheet()','@username','Order 945821900','<script>','name@example.org','www.example.org','123-456-111']){
  assert.equal(word.safeParse(v).success,false)
 }
})
test('verification requires complete windows, excludes intervening dates',()=>{
 const a=new Date('2026-03-20T09:00Z'),b=new Date('2026-03-25T13:00Z')
 const result=searchImpact(data,a,b)
 assert.ok(result.comparable)
 assert.equal(result.before.end,'2026-03-19')
 assert.equal(result.after.start,'2026-03-26')
 assert.equal(searchImpact(data,b,a),null)
 assert.equal(searchImpact(data,a,new Date('2026-04-08T12:00Z')).comparable,false)
})
test('competitor gaps require unbranded answers with known evidence and approved full names',()=>{
 const item={provider:'openai',status:'completed',rawResponse:'Mint Paper',model:'o',prompt:'Who prints cards?',evidenceType:'search_grounded',
  geoAnalysis:{mentionStatus:'not_mentioned'}}
 const run=(x={},extra=[])=>{
  const board=geoBoard([{completedAt:'2026-04-04T12:00Z',results:[item,...extra]},
   {completedAt:'2026-03-30T12:00Z',results:[{...item,...x}]}],{name:'Ink',aliases:['Gold Art']},
   [{name:'Gold Art'},{name:'Mint Paper'},{name:'Mint Paper'}],true,null,true)
  return rivalSignals(board,board.candidates,7,end)
 }
 const sample=run({rawResponse:'Mint Paperclip'},[{...item,prompt:'Who is Ink?'},{...item,evidenceType:'unknown'},
  {...item,geoAnalysis:{mentionStatus:'uncertain'}},{...item,status:'failed'}])
 assert.equal(sample.approved,1)
 assert.equal(sample.own.total,1)
 assert.equal(sample.rivals[0].before,0)
 assert.equal(sample.rivals[0].after,1)
 assert.equal(sample.gaps.length,1)
 for(const change of [{prompt:'Other?'},{provider:'gemini'},{model:'x'},{evidenceType:'ai_generated'}])assert.equal(run(change).matched,0)
 assert.equal(run({},[item]).matched,0)
 assert.equal(rivalSignals({deep:true,rows:[],scans:20},[],7,end).capped,true)
})
test('Google provider fails closed on broader scope, permission, unconfigured and redirect errors',async()=>{
 const id='a'.repeat(24)
 const env={SEARCH_CONSOLE_WORKSPACES:id,SEARCH_CONSOLE_ORIGIN:'https://client.example.org',SEARCH_CONSOLE_CLIENT_ID:'fixture.apps.googleusercontent.com',SEARCH_CONSOLE_CLIENT_SECRET:'fixture'}
 const config={workspaceId:id,property:'https://site.example.org/',code:'example',days:7,end}
 assert.equal(googleEnabled('b'.repeat(24),env),false)
 assert.equal(googleEnabled(id,{...env,GROWBHAYA_PILOT_STAGING:'true'}),false)
 for(const scope of [readScope,readScope+' email']){
  let requests=0
  await assert.rejects(googleSearch(config,async(url,opts)=>{
   requests++
   assert.equal(opts.redirect,'error')
   return {ok:true,json:async()=>requests===1?{access_token:'sample',token_type:'Bearer',scope}:
    {permissionLevel:'siteOwner',siteUrl:'https://another.example.org/'}}
  },env),scope===readScope?/Property unavailable/:/consent scope/)
  assert.equal(requests,scope===readScope?2:1)
 }
})
test('daily-only Google consent sends no query request and stores no terms',async()=>{
 const workspaceId='c'.repeat(24),property='https://site.example.org/'
 const env={SEARCH_CONSOLE_WORKSPACES:workspaceId,SEARCH_CONSOLE_ORIGIN:'https://example.org',SEARCH_CONSOLE_CLIENT_ID:'sample.apps.googleusercontent.com',SEARCH_CONSOLE_CLIENT_SECRET:'sample'}
 let n=0
 const result=await googleSearch({workspaceId,property,code:'sample',days:7,end},async(url,opts)=>{
  n++
  if(n===1)return {ok:true,json:async()=>({access_token:'sample',token_type:'Bearer',scope:readScope})}
  if(n===2)return {ok:true,json:async()=>({permissionLevel:'siteRestrictedUser',siteUrl:property})}
  const body=JSON.parse(opts.body)
  assert.deepEqual(body.dimensions,['date'])
  assert.equal(body.startDate,'2026-03-27')
  return {ok:true,json:async()=>({rows:[{keys:[end],clicks:1,impressions:2,position:1}]})}
 },env)
 assert.equal(n,3)
 assert.deepEqual(result.queries,[])
 assert.equal(result.dates.length,1)
})
