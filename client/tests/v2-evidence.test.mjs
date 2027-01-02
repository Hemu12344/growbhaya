import {repeatedQuestions,evidenceFor} from '../src/visibility.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
test('Repeated questions exclude ties, conflicting runs, changed models and missing evidence',()=>{
 const a={scan:'1',date:'2026-01-10',prompt:'Repair near me?',provider:'gemini',model:'x',hit:false,domains:[],names:[],evidence:'grounded'}
 const b={...a,scan:'2',date:'2026-01-12',hit:true}
 assert.equal(repeatedQuestions([a,b])[0].change,'Mention gained')
 for(const patch of [{date:a.date},{model:'v2'},{provider:'openai'},{evidence:'other'},{prompt:'Repair now?'},{scan:'1'}]){
  assert.deepEqual(repeatedQuestions([a,{...b,...patch}]),[])
 }
 assert.deepEqual(repeatedQuestions([a,b,b]),[])
 assert.equal(evidenceFor({deep:true,rows:[a,b]}).checked,0)
})
