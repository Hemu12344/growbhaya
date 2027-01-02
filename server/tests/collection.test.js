import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collectionAccess,designAccess,premiumError} from '../src/services/premiumWebsite.js'
const id='b'.repeat(24)
const w={_id:id,status:'active',plan:'agency',guidedStart:'local',billingMode:'manual',paidEndsAt:new Date(Date.now()+60000)}
const flags={NODE_ENV:'production',SIMPLE_SETUP_WORKSPACES:id,STORE_EDITOR_WORKSPACES:id,STORE_PAGES_WORKSPACES:id,STORE_COLLECTION_WORKSPACES:id}
test('collection store requires a funded local owner plan and each explicit opt in',()=>{
 for(const plan of ['trial','starter','growth','agency','enterprise']){
  assert.equal(collectionAccess({...w,plan},flags),['agency','enterprise'].includes(plan))
 }
 assert.equal(designAccess(w,new Date(),flags).collection,true)
 for(const key of Object.keys(flags).slice(1)){
  assert.equal(collectionAccess(w,{...flags,[key]:'*'}),false)
 }
 for(const change of [{_id:'c'.repeat(24)},{guidedStart:'web'},{paidEndsAt:new Date(0)},{status:'suspended'}])
  assert.equal(collectionAccess({...w,...change},flags),false)
})
test('an enquiry site cannot opt into transactional display and legacy store remains readable',()=>{
 const before={...process.env}
 try{
  Object.assign(process.env,flags)
  const site={enabled:true,collection:'editorial',commerce:{mode:'manual'}}
  assert.equal(premiumError(site,'advanced',w),null)
  assert.ok(premiumError({...site,commerce:{mode:'enquiry'}},'advanced',w))
  delete process.env.STORE_COLLECTION_WORKSPACES
  assert.ok(premiumError(site,'advanced',w))
  assert.equal(premiumError({...site,collection:undefined},'advanced',w),null)
 }finally{
  for(const key of Object.keys(flags))if(!(key in before))delete process.env[key]
  Object.assign(process.env,before)
 }
})
