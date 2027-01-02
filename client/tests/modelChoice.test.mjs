import test from 'node:test'
import assert from 'node:assert/strict'
import {setupApproval,chosenModel} from '../src/v2/modelChoice.mjs'

const choice={provider:'claude',version:'a'.repeat(20)}
test('Onboarding shows the provider and approved fields in all three languages',()=>{
 for(const [lang,word] of [['hi','क्रेडिट'],['hinglish','bhejein'],['en','Share']]){
  const approved=setupApproval(choice,lang,['Studio','Jaipur'],text=>{
   for(const fragment of ['Anthropic Claude','Studio','Jaipur',word])assert.ok(text.includes(fragment))
   return true
  })
  assert.deepEqual(approved,{approval:{...choice,consent:true}})
 }
})
test('Cancellation, unknown providers and stale selections',()=>{
 assert.equal(setupApproval(choice,'hi',[],()=>false),null)
 assert.equal(setupApproval({...choice,provider:'test'},'en',[],()=>true),null)
 assert.equal(chosenModel([choice],'openai'),choice)
 assert.equal(chosenModel([],'claude'),undefined)
})
