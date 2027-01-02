import test from 'node:test'
import assert from 'node:assert/strict'
import {enquiryGuide} from '../src/simple/enquiryGuide.mjs'
import {trades} from '../src/simple/tradeDirections.mjs'

const catalogue=['Coffee','Tea']
test('twenty trades offer two short, localized questions with no booking or checkout promise',()=>{
 const kinds=['craft','retail','food','service','fashion','learn','fitness','care','beauty','other',...Object.keys(trades)]
 assert.equal(new Set(kinds).size,20)
 for(const industry of kinds){
  const samples=['hi','hinglish','en'].map(studioLanguage=>enquiryGuide({industry,catalogue,studioLanguage}))
  for(const t of samples){
   assert.equal(new Set(t.questions).size,2)
   assert.ok(t.questions.every(q=>q.trim().length>0&&q.length<=290))
   assert.ok(t.action&&t.title&&t.consent.includes('{name}'))
   assert.equal(t.target,industry==='food'?'services':'contact')
   assert.ok(Object.values(t).every(Boolean))
  }
  assert.equal(new Set(samples.map(x=>x.demo)).size,3)
 }
})
test('a café needs items before menu navigation, other kinds offer relevant requests',()=>{
 const sample=industry=>enquiryGuide({industry,catalogue,studioLanguage:'hi'})
 assert.equal(sample('food').action,'मेन्यू देखें')
 assert.equal(enquiryGuide({industry:'food',catalogue:[]}).target,'contact')
 assert.equal(sample('service').action,'दाम पूछें')
 assert.equal(sample('supplier').questions[1],'कम से कम कितना ऑर्डर करना होगा?')
 assert.equal(sample('software').action,'डेमो माँगें')
 assert.deepEqual(sample('constructor'),sample('other'))
})
test('private data, merchant-written button text and legacy purchase settings cannot alter demo actions',()=>{
 const plain={industry:'retail',studioLanguage:'hinglish',catalogue}
 assert.deepEqual(enquiryGuide({...plain,name:'private',phone:'example',website:{cta:'Buy',booking:true,commerce:{mode:'online'}}}),enquiryGuide(plain))
})
