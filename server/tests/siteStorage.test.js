import test from 'node:test'
import assert from 'node:assert/strict'
import {draftLimit,packDraft} from '../src/services/siteStorage.js'
import {shopIndustry} from '../src/services/businessStudio.js'

const id='a'.repeat(24)
const w={_id:id,status:'active',billingMode:'manual',paidEndsAt:new Date(Date.now()+3600000),trialEndsAt:new Date(Date.now()+3600000)}
const env={NODE_ENV:'production',SIMPLE_SETUP_WORKSPACES:id,SHOP_HISTORY_WORKSPACES:id,SITE_STORAGE_WORKSPACES:id}
test('draft storage needs all exact opt-ins and an active subscription or trial',()=>{
 const plans=['trial','starter','growth','agency','enterprise']
 assert.deepEqual(plans.map(plan=>draftLimit({...w,plan},env)),[3,5,10,20,30])
 const active={...w,plan:'growth'}
 for(const key of Object.keys(env).filter(k=>k.endsWith('WORKSPACES'))){
  for(const wrong of [undefined,'*','b'.repeat(24)])assert.equal(draftLimit(active,{...env,[key]:wrong}),0)
 }
 for(const bad of [{plan:'trial',trialEndsAt:new Date(0)},{status:'inactive'},{plan:'other'},{paidEndsAt:new Date(0)}])
  assert.equal(draftLimit({...active,...bad},env),0)
})
test('private copies reuse identical media within a site and leave owner input intact',()=>{
 const profile={logo:'same',photos:[{alt:'Logo',src:'same'},{alt:'Product',src:'different'}]}
 const copy=packDraft(profile)
 assert.equal(copy.assets.size,2)
 assert.equal(copy.profile.photos[0].src,copy.profile.logo)
 assert.equal(copy.profile.photos[1].alt,'Product')
 assert.equal(copy.assets.get(copy.profile.photos[1].src),'different')
 assert.equal(profile.photos[0].src,'same')
 assert.equal(packDraft({name:'Sample'}).assets.size,0)
})
test('site profile and AI eligibility accept a closed list of trades',()=>{
 for(const trade of ['stay','property','supplier','events','portfolio','software','community','travel','vehicle','professional']){
  assert.equal(shopIndustry.parse(trade),trade)
 }
 assert.equal(shopIndustry.safeParse('custom payload').success,false)
})
