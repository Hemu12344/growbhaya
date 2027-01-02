import test from 'node:test'
import assert from 'node:assert/strict'
import {sourceCollector} from '../src/services/citationMovement.js'
import {geoBoard} from '../src/services/geoBoard.js'
const now=Date.UTC(2026,9,30),day=86400000
const source=url=>({url,sourceType:'provider_citation'})
const ref=source('https://shop.nova.test/offer?private-token=foo')
const other=source('https://elsewhere.test/')
const rival={name:'Clay Studio',verified:true}
const answer=(prompt,sources=[ref],extra={})=>({prompt,provider:'openai',model:'m1',status:'completed',
  rawResponse:'private content',geoAnalysis:{mentionStatus:'mentioned'},competitorDetails:[rival],
  evidenceType:'search_grounded',sources,...extra})
function run(current,old=[],compare=true,website='https://nova.test/'){
 const collector=sourceCollector(website,{now,compare})
 const scans=[{completedAt:new Date(now-day),results:current},{completedAt:new Date(now-day*9),results:old}]
 geoBoard(scans,{website,name:'Nova'},[rival],true,collector)
 return collector.result()
}
test('counts provider evidence once per answer, separates mentions from citations, and strips paths and private replies',()=>{
 const data=run([answer('A',[ref,ref]),answer('B',[other]),answer('C',[ref],{evidenceType:'ai_generated'}),
  answer('Nova brand'),answer('E',[ref],{provider:'mock'}),answer('F',[ref],{status:'failed'})])
 assert.equal(data.eligible,3)
 assert.equal(data.grounded,2)
 assert.deepEqual(data.rows[0].domains,['shop.nova.test'])
 assert.deepEqual(data.rows[1].names,[rival.name])
 assert.equal(data.rows[1].mentioned,true)
 assert.equal(data.rows[1].cited,false)
 assert.doesNotMatch(JSON.stringify(data),/private|token|offer/)
})
test('unique same-prompt, model and provider pairs only, comparison respects plan',()=>{
 const old=[answer('A',[other]),answer('B'),answer('C'),answer('D'),answer('D'),answer('E'),answer('G')]
 const data=[answer('A'),answer('B',[other]),answer('C',[ref],{model:'m2'}),answer('D'),answer('E'),answer('E'),answer('G',[ref],{provider:'gemini'})]
 assert.deepEqual(run(data,old).rows.map(r=>r.change),['gained','lost',null,null,null,null,null])
 assert.ok(run(data,old,false).rows.every(r=>r.change===null))
})
test('malformed sources and unresolved redirects cannot establish loss, shared domains require the same merchant',()=>{
 const invalid=['mailto:a@example.com','https://127.0.0.1','https://demo.internal','https://example@nova.test','https://vertexaisearch.cloud.google.com/redirect']
 const a=answer('A',[other,...invalid.map(source),{...ref,sourceType:'ai_generated'}])
 const row=run([a],[answer('A')]).rows[0]
 assert.deepEqual(row.domains,['elsewhere.test'])
 assert.equal(row.change,null)
 assert.equal(row.cited,null)
 const shop=slug=>answer(slug,[source('https://growbhaya.com/p/'+slug)])
 assert.deepEqual(run([shop('sun'),shop('sun-west')],[],true,'https://growbhaya.com/p/sun').rows.map(r=>r.cited),[true,false])
 assert.equal(run([answer('X')],[],true,'').rows[0].cited,null)
})
test('caps answer details, keeps totals, and omits expired and future data',()=>{
 const c=sourceCollector('https://nova.test',{now})
 for(const offset of [-15,-14,-7,0,1])c.collect({completedAt:new Date(now+day*offset)},answer('A'),{...answer('A'),names:[]})
 assert.equal(c.result().eligible,2)
 const data=run(Array.from({length:104},(_,i)=>answer('q'+i)))
 assert.equal(data.grounded,104)
 assert.equal(data.rows.length,100)
})
