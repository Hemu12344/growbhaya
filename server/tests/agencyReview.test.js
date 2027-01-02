import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewRange,shareProof,grant,shareCommand} from '../src/services/agencyReview.js'

test('agency windows have consecutive full UTC days across a leap year boundary',()=>{
  const at=Date.parse('2024-03-01T23:59:59.999Z')
  const {previous,current,end}=reviewRange(28,at)
  assert.equal(previous.toISOString(),'2024-01-05T00:00:00.000Z')
  assert.equal(current.toISOString(),'2024-02-02T00:00:00.000Z')
  assert.equal(end.toISOString(),'2024-03-01T00:00:00.000Z')
  assert.throws(()=>reviewRange(30,at))
})
test('share grants bind a random fragment to the selected verified address and require explicit approval',()=>{
  const email='test@example.invalid'
  const {key,proof}=grant(email)
  assert.equal(proof,shareProof(key,email.toUpperCase()))
  assert.notEqual(proof,shareProof(key,'other@example.invalid'))
  assert.notEqual(proof,grant(email).proof)
  const body={action:'share',email,approved:true,revision:1,digest:'a'.repeat(64)}
  assert.ok(shareCommand.safeParse(body).success)
  assert.ok(!shareCommand.safeParse({...body,approved:false}).success)
  assert.ok(!shareCommand.safeParse({...body,expires:10000}).success)
})
