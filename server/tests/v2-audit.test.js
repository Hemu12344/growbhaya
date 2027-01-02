import test from 'node:test'
import assert from 'node:assert/strict'
import {trialAudit} from '../src/services/customerAccess.js'
import {hasTool} from '../src/config/entitlements.js'

test('Owner audit in a verified trial never grants recurring monitoring',()=>{
 const workspace={_id:'A',owner:'1',status:'active',plan:'trial',guidedStart:'web',trialVersion:'verified-v2',trialStartsAt:new Date(1),trialEndsAt:new Date(7)}
 const req={workspace,workspaceId:'A',user:{_id:'1',emailVerified:true},workspaceRole:'owner'}
 const now=new Date(5)
 assert.equal(trialAudit(req,now),true)
 assert.equal(trialAudit(req,new Date(7)),false)
 assert.equal(hasTool(workspace,'website_audit',now),false)
 for(const change of [{workspaceId:'B'},{workspaceRole:'member'},{user:{_id:'1'}},{workspace:{...workspace,guidedStart:'local'}},
  {workspace:{...workspace,trialVersion:null}},{workspace:{...workspace,trialStartsAt:null}}]){
  assert(!trialAudit({...req,...change},now))
 }
})
