import assert from 'node:assert/strict'
import test from 'node:test'
import {auditFor,evidenceFor,reportText,pageAction} from '../src/visibility.mjs'
const b={name:'Clay',website:'https://clay.example/'}
const row={prompt:'Where can I get clay?',provider:'gemini',model:'example',names:['Other'],domains:['source.example'],hit:false,cited:false,date:'2026-11-01'}
const data={deep:true,rows:[row,{...row,provider:'openai',names:['Other','Different'],prompt:'where can I get CLAY? '},
 {...row,provider:'openai',hit:true,cited:true,names:[]},{...row,prompt:'Any local studios?',names:['Different']}]}
test('same question across two models is prioritised once, with explicit comparison denominators',()=>{
 const report=evidenceFor(data)
 assert.equal(report.rows.length,4)
 assert.equal(report.groups.length,2)
 assert.equal(report.opportunities[0].diversity,2)
 assert.equal(report.opportunities[0].answers.length,3)
 assert.equal(report.mentions,1)
 assert.equal(report.citations,1)
 assert.equal(evidenceFor(data,'gemini','Other').baseline.length,1)
 assert.equal(evidenceFor(data,'openai','Different').opportunities.length,1)
 assert.equal(evidenceFor({...data,deep:false}),null)
 assert.equal(evidenceFor({...data,rows:[]}).opportunities.length,0)
})
test('a combined report never substitutes an unrelated page audit',()=>{
 const good={requestedUrl:'https://clay.example',auditedAt:'2026-06-06',checks:[{key:'title',status:'passed'},{key:'h1',title:'Heading',status:'review',action:'Add a heading.'}]}
 const other={...good,requestedUrl:'https://clay.example/other',auditedAt:'2026-11-02',checks:[{key:'index',title:'Wrong page'}]}
 assert.equal(auditFor(b,[other]),null)
 const audit=auditFor(b,[good,other])
 assert.equal(audit.issues.length,1)
 const exportText=reportText(b,evidenceFor(data,'gemini','Other'),audit)
 assert.match(exportText,/Add a heading/)
 assert.match(exportText,/source.example/)
 assert.doesNotMatch(exportText,/Wrong page|openai|Any local studios/)
})
test('improvements match the question rather than a fabricated competitor claim',()=>{
 const text=reportText(b,evidenceFor({deep:true,rows:[{...row,prompt:'Fees kitni hain?'}]}),null)
 assert.match(text,/what the price includes/)
 assert.doesNotMatch(text,/\d+%/)
 assert.equal(evidenceFor(data,'openai','Absent').baseline.length,0)
})
test('source attribution stays with the model and older checks are identified',()=>{
 const report=evidenceFor({deep:true,rows:[{...row,domains:['a.example','a.example']},{...row,provider:'openai',domains:[]}]})
 const audit=date=>auditFor(b,[{url:b.website,auditedAt:date,checks:[]}])
 const text=reportText(b,report,audit('2026-10-01'))
 assert.match(text,/gemini · example .*Sources · a\.example\n/)
 assert.match(text,/openai · example .*No source domains recorded/)
 assert.match(text,/older than the latest answer/)
 assert.doesNotMatch(reportText(b,report,audit('2026-11-01')),/older than/)
 assert.match(reportText(b,report,false),/could not be loaded/)
})

test('local and timing questions across industries do not trigger a pricing brief on partial words',()=>{
 for(const prompt of ['Where can I buy coffee near me?', 'Local corporate events', 'Pune mein yoga kahaan milega?', 'कोचिंग कहाँ है?']){
  assert.match(pageAction(prompt),/service area/)
 }
 for(const prompt of ['Baking classes ki timing kya hai?', 'Delivery mein kitni der lagegi?']){
  assert.match(pageAction(prompt),/verified hours/)
 }
 assert.match(pageAction('What are typical corporate catering rates?'),/price includes/)
 assert.match(pageAction('Ek session kitne ka hai?'),/price includes/)
})
