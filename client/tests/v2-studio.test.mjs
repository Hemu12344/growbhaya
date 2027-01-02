import assert from 'node:assert/strict'
import test from 'node:test'
import {reviewSite} from '../src/studio/briefReview.mjs'
import {plan,directions} from '../src/studio/planner.mjs'

test('Studio preserves selected sections and adapts sequence without changing business facts',()=>{
 for(const direction of directions){
  const s=plan('New business','Example','en',direction)
  const original=structuredClone(s)
  const result=reviewSite(s)
  assert.deepEqual(s,original)
  assert.deepEqual([...result.order].sort(),[...s.order].sort())
  assert(result.missing.includes('contact'))
  assert.equal(reviewSite({...s,order:result.order}).change,false)
 }
 const photo=plan('Family photographs','Light','en',directions.find(d=>d.id==='photo'))
 assert.equal(reviewSite(photo).order[0],'gallery')
 assert.equal(reviewSite({...photo,category:'food'}).order[0],'work')
})
