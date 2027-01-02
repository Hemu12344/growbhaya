import test from 'node:test'
import assert from 'node:assert/strict'
import {quoteTerms} from '../src/services/managedQuote.js'
import {consistentEstimate} from '../../client/src/v2/quote.mjs'
test('Annual and monthly simulations reconcile to displayed line items for this site revision',()=>{
 for(const address of ['sample.test','sample.local'])for(const period of ['monthly','annual']){
  const q={...quoteTerms({revision:3,draft:{website:{}}},address,'growth',period).customer,expiresAt:new Date().toISOString()}
  assert(consistentEstimate(q,3))
  assert(!consistentEstimate(q,2))
  assert(!consistentEstimate({...q,autoRenew:true},3))
  assert(!consistentEstimate({...q,sandbox:false},3))
  q.renewal.lines.management++
  assert(!consistentEstimate(q,3))
 }
})
