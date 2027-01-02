import test from 'node:test'
import assert from 'node:assert/strict'
import {visualSchema,visualAccess,artDirection,businessStudioError,fulfillmentMethods} from '../src/services/businessStudio.js'
import {combine,suggest} from '../src/services/designStudio.js'

const id='a'.repeat(24)
const w={_id:id,status:'active',plan:'growth',billingMode:'manual',guidedStart:'local',paidEndsAt:new Date(Date.now()+3600000)}
const env={NODE_ENV:'production',SIMPLE_SETUP_WORKSPACES:id,STORE_EDITOR_WORKSPACES:id,STORE_PAGES_WORKSPACES:id,BUSINESS_STUDIO_WORKSPACES:id}
const visual={scene:'spread',tone:'lake',font:'clean',frame:'arch',motion:'still',focus:'center'}
const website={enabled:true,visual}
test('only the enrolled local workspace with a paid subscription can change a design',()=>{
 for(const key of Object.keys(env).filter(k=>k.endsWith('WORKSPACES'))){
  assert.equal(visualAccess(w,{...env,[key]:'b'.repeat(24)}),null)
 }
 for(const workspace of [null,{...w,plan:'trial'},{...w,guidedStart:'web'},{...w,paidEndsAt:new Date(0)}]){
  assert.equal(visualAccess(workspace,env),null)
 }
 assert.equal(visualAccess(w,{...env,LOCAL_STUDIO_ENABLED:'false'}),null)
 assert.ok(businessStudioError(website,w,{}))
 assert.equal(businessStudioError({enabled:true},w,{}),null)
})
test('visual schema and current entitlement reject arbitrary input and over-tier changes',()=>{
 const allowed=(plan,edit)=>businessStudioError({...website,visual:{...visual,...edit}},{...w,plan},env)===null
 assert.ok(allowed('starter',{}))
 for(const bad of [{scene:'<script>'},{font:'url(file:)'},{frame:'<svg>'},{href:'https://example.test'},{photo:-1},{photo:5},{photo:1.1},{photo:'1'}]){
  assert.equal(visualSchema.safeParse({...visual,...bad}).success,false)
 }
 for(const edit of [{motion:'rise'},{focus:'top'},{frame:'round'},{scene:'showroom'},{font:'display'}]){
  assert.ok(allowed('growth',edit))
  assert.ok(!allowed('starter',edit))
 }
 for(const edit of [{motion:'curtain'},{motion:'drift'},{frame:'cut'}]){
  assert.ok(!allowed('growth',edit))
  assert.ok(allowed('agency',edit)&&allowed('enterprise',edit))
 }
})
test('order options need a store and remain independent of delivery fees and payment',()=>{
 assert.deepEqual(fulfillmentMethods({}),['arrange','pickup','delivery'])
 assert.deepEqual(fulfillmentMethods({fulfillment:'both'}),['pickup','delivery'])
 assert.deepEqual(fulfillmentMethods({fulfillment:'invalid'}),[])
 for(const fulfillment of ['pickup','arrange','delivery']){
  const shop={...website,fulfillment,commerce:{mode:'manual'}}
  assert.deepEqual(fulfillmentMethods(shop),[fulfillment])
  assert.equal(businessStudioError(shop,w,env),null)
  assert.ok(businessStudioError(shop,{...w,plan:'starter'},env))
  assert.ok(businessStudioError({...shop,commerce:{mode:'enquiry'}},w,env))
 }
})
test('provider directions are closed, never include merchant data and cannot select commerce or media',async()=>{
 const art=artDirection(visualAccess(w,env))
 assert.deepEqual(Object.keys(art).sort(),['font','frame','motion','scene'])
 const proposal={scene:'showroom',font:'book',frame:'round',motion:'rise'}
 const run=changes=>suggest({provider:'gemini',key:'fixture',model:'fixture'},
  {kind:'beauty',booking:true,goal:'enquiry',styles:[0,1,2],art,name:'PRIVATE_SHOP',photos:['PRIVATE_SHOP']},async(_,opts)=>{
   assert.ok(!opts.body.includes('PRIVATE_SHOP'))
   assert.match(opts.body,/appointment/)
   const text=JSON.stringify({picks:[0,2,1],scale:2,space:3,curve:4,visual:{...proposal,...changes}})
   return {ok:true,json:async()=>({candidates:[{content:{parts:[{text}]}}]})}
  })
 const vote=await run()
 for(const edit of [{frame:'cut'},{motion:'curtain'},{photo:1},{fulfillment:'both'},{html:'<script>'},{font:'url(example)'}]){
  await assert.rejects(run(edit))
 }
 const next=await run({scene:'poster',font:'clean'})
 assert.deepEqual(combine([vote,next]).visual,proposal)
 assert.deepEqual(combine([vote,next,next]).visual,next.visual)
})
