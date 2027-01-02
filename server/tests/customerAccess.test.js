import assert from 'node:assert/strict'
import test from 'node:test'
import {customerAccess} from '../src/services/customerAccess.js'
const workspace={_id:'b',guidedStart:'team',owner:'u',status:'active',plan:'trial',trialEndsAt:'2030-01-01'}
const user={_id:'u',emailVerified:true,memberships:[{workspace:'b',status:'active',role:'owner'}]}
const r={workspace,user,workspaceId:'b',workspaceRole:'owner'}
test('intent never grants portfolio or bypasses verification and membership',()=>{
 assert.equal(customerAccess(r,new Date('2027-01-01')).portfolio,false)
 assert.equal(customerAccess({...r,workspaceId:'d'}),null)
 assert.equal(customerAccess({...r,user:{...user,emailVerified:false}}),null)
 assert.equal(customerAccess({...r,workspaceRole:'admin'}),null)
 assert.equal(customerAccess(r,new Date('2030-01-01')).readOnly,true)
})
