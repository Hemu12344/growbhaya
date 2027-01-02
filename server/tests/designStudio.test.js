import {test} from 'node:test'
import assert from 'node:assert/strict'
import {suggest,combine,designLevel,rhythm} from '../src/services/designStudio.js'

test('one to four providers follow the existing subscriptions',()=>{
  assert.deepEqual(['trial','starter','growth','agency','enterprise'].map(plan=>designLevel(plan).limit),[1,1,2,4,4])
  assert.equal(designLevel('unknown').limit,1)
})
const config={provider:'gemini',key:'fixture',model:'fixture'}
const input={kind:'beauty',goal:'enquiry',preference:'Elegant',styles:[0,1,2,3,4],offer:'DO-NOT-SEND'}
const good={picks:[1,3,0,2],scale:2,space:3,curve:5}
const run=body=>suggest(config,input,async(_,opts)=>{
  assert.ok(!opts.body.includes(input.offer))
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify(body)}]}}]})}
})
test('design replies are bounded numbers and template indices only',async()=>{
  assert.deepEqual((await run(good)).tokens,{scale:2,space:3,curve:5})
  for(const bad of [{picks:[1,3,1,2]},{picks:[1,2,3,5]},{picks:[1,2,3]},{curve:0},{space:6},{scale:2.5},
    {style:'color:red'},{html:'<script>'},{url:'https://example.invalid'}]){
    await assert.rejects(run({...good,...bad}))
  }
  assert.equal(rhythm.safeParse({scale:3,space:1,curve:'2px'}).success,false)
})
test('a common second choice survives four independent first choices and no favourite is lost',()=>{
  const votes=[0,1,2,3].map((id,i)=>({provider:String(id),picks:[id,4,5,6],tokens:{scale:i+1,curve:i===3?5:1,space:3}}))
  const result=combine(votes)
  assert.equal(result.best,4)
  assert.deepEqual(result.picks,[4,0,1,2,3])
  assert.deepEqual(result.blend,{scale:3,curve:1,space:3})
  assert.deepEqual(combine(votes.slice().reverse()).picks,result.picks)
  assert.deepEqual(combine(votes.slice(0,1)).picks,[0,4,5])
  assert.throws(()=>combine([]))
})
