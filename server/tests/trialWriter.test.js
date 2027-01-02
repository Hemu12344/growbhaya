import test from 'node:test'
import assert from 'node:assert/strict'
import {trialWriter} from '../src/services/trialWriter.js'
test('unconfigured cost policy and other owners cannot activate a trial writer',()=>{
 const req={user:{_id:'user',emailVerified:true},workspaceRole:'owner',workspaceId:'a'.repeat(24)}
 req.workspace={_id:req.workspaceId,status:'active',owner:'user',trialVersion:'verified-v2',plan:'trial',trialEndsAt:new Date(Date.now()+60000)}
 assert.equal(trialWriter({...req,workspaceId:'b'.repeat(24)}),null)
 assert.equal(trialWriter({...req,user:{_id:'another',emailVerified:true}}),null)
 assert.equal(trialWriter(req),null)
})
