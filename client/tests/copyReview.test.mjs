import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applySuggestions,disclosedFacts,safeInstruction,suggestions} from '../src/simple/copyReview.mjs'

const facts={name:'Salon',category:'Hair',localOffer:'Trim, Cut',city:'Pune'}
const p={name:'Salon',about:'First',catalogue:['Trim','Cut'],prices:['₹99','₹100'],website:{headline:'My salon',cta:'Ask',
 services:[{name:'Trim',description:'Neat'}],faq:[{question:'When?',answer:'Ask us'}],commerce:{mode:'manual'}}}
const d={headline:'Local salon',tagline:'Try a new style',cta:'Ask',about:'A new story',theme:'Plum',
 services:[{name:'Trim',description:'Fresh'},{name:'Cut',description:'Short cuts'},{name:'Unknown',description:'Fake'}],
 faq:[{question:'When?',answer:'Please enquire'},{question:'Where?',answer:'Pune'}]}
test('only disclosed business details and short plain style notes',()=>{
 assert.deepEqual(disclosedFacts({...facts,phone:'private',photos:['private']}),facts)
 assert.ok(safeInstruction(''))
 assert.ok(safeInstruction('आसान शब्दों में'))
 for(const v of ['<img>','hello@example.invalid','१२३४ + ५६७८','www.invalid','a'.repeat(181)]){
  assert.equal(disclosedFacts({...facts,localOffer:v}),null)
  assert.equal(safeInstruction(v),false)
 }
})
test('explicit selections update only reviewed text, preserving existing questions, prices and descriptions',()=>{
 const snapshot=structuredClone(p)
 const list=suggestions(p,d,true)
 assert.equal(list.length,7)
 assert.equal(list[1].before,p.about)
 const approved=list.filter(x=>x.field==='headline'||x.name==='Cut'||x.name==='Where?')
 const next=applySuggestions(p,[...approved,{field:'commerce',after:'online'}],true)
 assert.deepEqual(next,{...p,website:{...p.website,headline:d.headline,services:[...p.website.services,d.services[1]],faq:[...p.website.faq,d.faq[1]]}})
 assert.deepEqual(p,snapshot)
 assert.deepEqual(applySuggestions(p,[],true),p)
 assert.deepEqual(applySuggestions(p,list,false).website.faq,p.website.faq)
 assert.equal(suggestions(p,d,false).length,2)
})
test('invalid or duplicate text and full sections never displace saved content',()=>{
 const faq=Array.from({length:6},(_,i)=>({question:'Q'+i,answer:'A'}))
 const full={...p,website:{...p.website,faq}}
 assert.deepEqual(suggestions(full,{headline:'<div>',cta:'₹500',tagline:'www.invalid',faq:d.faq},true),[])
 assert.deepEqual(suggestions(p,{faq:[...d.faq,...d.faq]},true).map(r=>r.name),['When?','Where?'])
})
