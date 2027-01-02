import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app from '../src/app.js'
import User from '../src/models/user.js'
import Workspace from '../src/models/workspace.js'
import Business from '../src/models/Business.js'
process.env.JWT_SECRET='test-only-secret-for-unit-tests-at-least-32'
process.env.RANKAI_BILLING_MODE='test'
const userId='507f1f77bcf86cd799439011',workspaceId='507f1f77bcf86cd799439012',otherId='507f1f77bcf86cd799439013'
const token=(id=workspaceId)=>jwt.sign({userId,workspaceId:id,tokenVersion:0},process.env.JWT_SECRET,{expiresIn:'15m'})
const auth=()=>({Authorization:'Bearer '+token()})
function mockSession(t,role='owner',plan='trial',expired=false){
 const expires=new Date(Date.now()+(expired?-1:1)*86400000)
 const workspace={_id:workspaceId,status:'active',name:'Test',plan,trialEndsAt:expires,paidEndsAt:expires,billingMode:'test'}
 const user={_id:userId,emailVerified:true,email:'test@example.test',status:'active',platformRole:'user',memberships:[{workspace:workspaceId,role,status:'active'}],tokenVersion:0}
 t.mock.method(User,'findOne',async()=>user)
 t.mock.method(Workspace,'findOne',async()=>workspace)
 return workspace
}
import {Campaign,ActionPlan} from '../src/routes/campaigns.js'
const path='/api/campaigns/'+otherId
const draft={headline:'Offer',caption:'Call us',contact:'',style:'Forest',language:'English',source:'Offline',enquiries:5,sales:2}
test('unauthenticated campaign history denied',async()=>request(app).get(path).expect(401))
test('viewer cannot see marketing data',async t=>{
 mockSession(t,'client_viewer')
 await request(app).get(path).set(auth()).expect(403)
})
test('foreign or inactive business denied',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async query=>{assert.equal(String(query.workspaceId),workspaceId);assert.equal(query.isActive,true);return null})
 await request(app).get(path).set(auth()).expect(404)
})
test('trial owner saves under authenticated workspace',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 t.mock.method(Campaign,'create',async d=>d)
 const r=await request(app).post(path).set(auth()).send(draft).expect(201)
 assert.equal(r.body.workspaceId,workspaceId);assert.equal(r.body.businessId,otherId)
})
test('invalid totals and forged scope rejected',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 for(const data of [{sales:6},{workspaceId:otherId},{sales:-1},{enquiries:3.4}])await request(app).post(path).set(auth()).send({...draft,...data}).expect(400)
})
test('expired trial cannot create',async t=>{
 mockSession(t,'owner','trial',true)
 t.mock.method(Business,'exists',async()=>true)
 await request(app).post(path).set(auth()).send(draft).expect(402)
})
test('concurrent campaign update conflict',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 t.mock.method(Campaign,'findOneAndUpdate',async q=>{assert.equal(q.revision,0);assert.equal(q.workspaceId,workspaceId);return null})
 await request(app).patch(path+'/'+userId).set(auth()).send({...draft,revision:0}).expect(409)
})
test('plan is scoped and completion uses a set',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 t.mock.method(ActionPlan,'findOneAndUpdate',async(q,op)=>{
 assert.equal(q.businessId,otherId);assert.equal(q.workspaceId,workspaceId)
 assert.deepEqual(op,{$addToSet:{done:2}});return {done:[2]}
 })
 await request(app).patch(path+'/plan/current').set(auth()).send({day:2,complete:true}).expect(200)
})
test('plan rejects unknown fields and invalid days',async t=>{
 mockSession(t);t.mock.method(Business,'exists',async()=>true)
 for(const v of [{day:8,complete:true},{review:'a',workspaceId:otherId}])await request(app).patch(path+'/plan/current').set(auth()).send(v).expect(400)
})
test('member cannot see manager plan',async t=>{
 mockSession(t,'member')
 await request(app).get(path+'/plan/current').set(auth()).expect(403)
})
import {Lead} from '../src/routes/leads.js'
const crm=path+'/leads'
const lead={name:'A',phone:'',notes:'',campaign:'',source:'Offline',stage:'New',nextDate:'2027-01-01'}
function ready(t){mockSession(t);t.mock.method(Business,'exists',async()=>true)}
test('trial lead saved in authenticated business',async t=>{
 ready(t);t.mock.method(Lead,'create',async d=>d)
 const r=await request(app).post(crm).set(auth()).send(lead).expect(201)
 assert.equal(r.body.businessId,otherId);assert.equal(r.body.workspaceId,workspaceId)
})
test('lead rejects invalid dates, phone, stage and forged workspace',async t=>{
 ready(t)
 for(const patch of [{nextDate:'2027-02-30'},{phone:'123'},{stage:'Fake'},{workspaceId:otherId}])await request(app).post(crm).set(auth()).send({...lead,...patch}).expect(400)
})
test('CRM denies member',async t=>{
 mockSession(t,'member');await request(app).get(crm).set(auth()).expect(403)
})
test('foreign campaign rejected',async t=>{
 ready(t);t.mock.method(Campaign,'findOne',async q=>{assert.equal(q.workspaceId,workspaceId);assert.equal(q.businessId,otherId);return null})
 await request(app).post(crm).set(auth()).send({...lead,campaign:userId}).expect(400)
})
test('closed lead clears followup',async t=>{
 ready(t);t.mock.method(Lead,'findOneAndUpdate',async(q,op)=>{assert.equal(q.workspaceId,workspaceId);assert.equal(q.revision,0);return op.$set})
 const r=await request(app).patch(crm+'/'+userId).set(auth()).send({...lead,stage:'Won',revision:0}).expect(200)
 assert.equal(r.body.nextDate,'')
})
test('stale lead delete fails',async t=>{
 ready(t);t.mock.method(Lead,'deleteOne',async q=>{assert.equal(q.businessId,otherId);assert.equal(q.revision,2);return {deletedCount:0}})
 await request(app).delete(crm+'/'+userId+'?revision=2').set(auth()).expect(409)
})

import {ContentDay} from '../src/routes/campaigns.js'
const dayPath=path+'/content/2026-12-27'
const post={headline:'Design',caption:'संपर्क करें',source:'Google Business Profile',language:'Hindi',subject:'Design',stage:'Draft',revision:0,topic:0}
test('member cannot access content calendar',async t=>{
 mockSession(t,'member')
 await request(app).get(path+'/content/calendar?start=2026-12-27').set(auth()).expect(403)
})
test('content calendar scoped to 30 dates in active business',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 t.mock.method(ContentDay,'find',q=>{
  assert.equal(String(q.workspaceId),workspaceId);assert.equal(q.businessId,otherId)
  assert.deepEqual(q.day,{$gte:'2026-12-27',$lte:'2027-01-25'})
  return {sort(){return this},limit(){return this},lean:async()=>[]}
 })
 await request(app).get(path+'/content/calendar?start=2026-12-27').set(auth()).expect(200)
})
test('bad date, extra workspace and stale revision fail',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 t.mock.method(ContentDay,'findOneAndUpdate',async()=>null)
 await request(app).put(path+'/content/2026-02-29').set(auth()).send(post).expect(400)
 await request(app).put(dayPath).set(auth()).send({...post,workspaceId:otherId}).expect(400)
 await request(app).put(dayPath).set(auth()).send({...post,revision:1}).expect(409)
})
test('trial can save Hindi Google post and campaign',async t=>{
 mockSession(t)
 t.mock.method(Business,'exists',async()=>true)
 t.mock.method(ContentDay,'create',async item=>item)
 t.mock.method(Campaign,'create',async item=>item)
 const r=await request(app).put(dayPath).set(auth()).send(post).expect(201)
 assert.equal(r.body.revision,1)
 assert.equal(String(r.body.workspaceId),workspaceId)
 await request(app).post(path).set(auth()).send({...draft,source:post.source,language:'Hindi'}).expect(201)
})
test('expired plan cannot save posts',async t=>{
 mockSession(t,'owner','trial',true)
 t.mock.method(Business,'exists',async()=>true)
 await request(app).put(dayPath).set(auth()).send(post).expect(402)
})

import {Presence} from '../src/routes/presence.js'
const manage='/api/presence/manage/'+otherId
const slug='abcdef123456abcdef123456'
const listing='/api/presence/public/'+slug
const profile={name:'Studio',location:'Noida',catalogue:['Design'],theme:'Ocean',about:'Public details',hours:'',whatsapp:''}
const inquiry={name:'Guest',phone:'+919876543210',message:'Design',consent:true}
const page={workspaceId,businessId:otherId,slug,draft:{...profile,name:'Private'},live:profile,revision:2}
function visitor(t,live=profile,allowed=true){
 t.mock.method(Presence,'findOne',q=>({lean:async()=>q.slug===slug?{...page,live}:null}))
 t.mock.method(Workspace,'findOne',()=>({lean:async()=>({status:'active',plan:'trial',trialEndsAt:new Date(Date.now()+(allowed?60000:-60000))})}))
 t.mock.method(Business,'exists',async q=>q.isActive&&q.workspaceId===workspaceId&&q._id===otherId)
}
test('public profile excludes draft and private ids',async t=>{
 visitor(t)
 const r=await request(app).get(listing).expect(200)
 assert.deepEqual(r.body,profile)
})
test('hidden page unavailable including submissions',async t=>{
 visitor(t,null)
 await request(app).get(listing).expect(404)
 await request(app).post(listing+'/enquiries').send(inquiry).expect(404)
})
test('expired trial hides listing',async t=>{
 visitor(t,profile,false)
 await request(app).get(listing).expect(404)
})
test('public enquiry needs consent and rejects forged routing',async t=>{
 visitor(t)
 for(const extra of [{consent:false},{workspaceId:userId},{phone:'123'}])
  await request(app).post(listing+'/enquiries').send({...inquiry,...extra}).expect(400)
})
test('public enquiry lands in listing CRM, returns no private data',async t=>{
 visitor(t)
 let saved
 t.mock.method(Lead,'create',async item=>{saved=item;return item})
 const r=await request(app).post(listing+'/enquiries').send(inquiry).expect(201)
 assert.deepEqual(r.body,{received:true})
 assert.equal(saved.workspaceId,workspaceId);assert.equal(saved.businessId,otherId)
 assert.equal(saved.stage,'New');assert.equal(saved.source,'Website')
 assert.match(saved.notes,/Design/)
})
function managedShop(t,shop={_id:otherId}){
 t.mock.method(Business,'findOne',query=>{
  assert.deepEqual(query,{_id:otherId,workspaceId,isActive:true})
  return {select:fields=>{
   assert.equal(fields,'entryChannel localOffer startWith')
   return {lean:async()=>shop}
  }}
 })
}
test('local sites reject a missing approval before any publish operation',async t=>{
 mockSession(t)
 managedShop(t,{localOffer:'Rice'})
 const result=await request(app).put(manage).set(auth()).send({action:'publish',revision:1,profile}).expect(409)
 assert.equal(result.body.code,'OWNER_REVIEW_REQUIRED')
})
test('inactive or foreign shops do not expose today or draft data',async t=>{
 mockSession(t)
 managedShop(t,null)
 for(const path of [manage,manage+'/today'])await request(app).get(path).set(auth()).expect(404)
})
test('agency manager cannot publish',async t=>{
 mockSession(t,'agency_manager')
 await request(app).put(manage).set(auth()).send({action:'publish',revision:0,profile}).expect(403)
})
test('trial owner can create a private draft',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(Presence,'create',async item=>item)
 const r=await request(app).put(manage).set(auth()).send({action:'draft',revision:0,profile}).expect(201)
 assert.deepEqual(r.body.draft,profile);assert.equal(r.body.live,undefined)
})
test('draft edits never replace live data and stale revisions fail',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(Presence,'findOneAndUpdate',async(q,op)=>{
  assert.equal(String(q.workspaceId),workspaceId);assert.equal(q.businessId,otherId)
  assert.equal(op.$set.live,undefined);return null
 })
 await request(app).put(manage).set(auth()).send({action:'draft',revision:1,profile}).expect(409)
})
test('publish is explicit, unpublish clears live version',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(Presence,'findOneAndUpdate',async(q,op)=>({...page,...op.$set}))
 const r=await request(app).put(manage).set(auth()).send({action:'publish',revision:2,profile}).expect(200)
 assert.deepEqual(r.body.live,profile)
 const hidden=await request(app).put(manage).set(auth()).send({action:'unpublish',revision:3}).expect(200)
 assert.equal(hidden.body.live,null)
})

import {SiteVisit} from '../src/routes/siteStats.js'
const v2={...profile,layout:'Restaurant',reviews:[{quote:'Test only',author:'Test'}],prices:['₹250'],map:'Noida'}
test('alias publication requires authenticated scope and preserves legacy slug',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(Presence,'findOneAndUpdate',async(q,op)=>{
  assert.equal(q.revision,2)
  assert.equal(q.$or[1].handle,'test-studio')
  assert.equal(op.$set.slug,undefined)
  return {...page,...op.$set}
 })
 const r=await request(app).put(manage).set(auth()).send({action:'publish',revision:2,profile:v2,handle:'test-studio'}).expect(200)
 assert.equal(r.body.handle,'test-studio');assert.equal(r.body.slug,slug)
})
test('reject alias collisions, script media and unfinished testimonials',async t=>{
 mockSession(t)
 managedShop(t)
 const input={action:'publish',revision:2,profile:v2}
 for(const extra of [{handle:slug},{handle:'x/y'},{profile:{...v2,logo:'javascript:foo'}},{profile:{...v2,reviews:[{quote:'x',author:''}]}}])
  await request(app).put(manage).set(auth()).send({...input,...extra}).expect(400)
 t.mock.method(Presence,'findOneAndUpdate',async()=>{throw Object.assign(Error(),{code:11000,keyPattern:{handle:1}})})
 await request(app).put(manage).set(auth()).send({...input,handle:'taken'}).expect(409)
})
test('alias resolves only published content',async t=>{
 t.mock.method(Presence,'findOne',q=>({lean:async()=>q.handle==='test-studio'?{...page,live:v2}:null}))
 t.mock.method(Workspace,'findOne',()=>({lean:async()=>({status:'active',plan:'trial',trialEndsAt:new Date(Date.now()+60000)})}))
 t.mock.method(Business,'exists',async()=>true)
 const r=await request(app).get('/api/presence/public/test-studio').expect(200)
 assert.deepEqual(r.body,v2)
})
test('analytics rejects forged counts and deduplicates through scoped upsert',async t=>{
 visitor(t)
 const visit='9'.repeat(32)
 const calls=[]
 t.mock.method(SiteVisit,'updateOne',async(q,op,options)=>{calls.push({q,op,options})})
 t.mock.method(Lead,'create',async x=>x)
 await request(app).post(listing+'/visit').send({visit,converted:true}).expect(400)
 await request(app).post(listing+'/visit').send({visit}).expect(204)
 await request(app).post(listing+'/enquiries').send({...inquiry,visit}).expect(201)
 assert.deepEqual(calls[0].q,{workspaceId,businessId:otherId,visit})
 assert.equal(calls[0].options.upsert,true)
 assert.deepEqual(calls[0].q,calls[1].q)
 assert.equal(calls[1].op.$set.converted,true)
})
test('stats are scoped and date window restricted',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(SiteVisit,'aggregate',async pipeline=>{
  assert.equal(String(pipeline[0].$match.workspaceId),workspaceId)
  assert.equal(String(pipeline[0].$match.businessId),otherId)
  return [{visits:6,converted:1}]
 })
 await request(app).get(manage+'/stats?days=5').set(auth()).expect(400)
 await request(app).get(manage+'/stats?days=30').set(auth()).expect(200,{visits:6,converted:1})
})
test('authenticated editor accepts compressed media over 20 KB and rejects oversized fields',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(Presence,'create',async item=>item)
 const fixture=n=>'data:image/jpeg;base64,'+Buffer.concat([Buffer.from('ffd8ff','hex'),Buffer.alloc(n),Buffer.from('ffd9','hex')]).toString('base64')
 const body=n=>({action:'draft',revision:0,profile:{...v2,photos:[{src:fixture(n),alt:'Upload boundary test'}]}})
 await request(app).put(manage).set(auth()).send(body(25000)).expect(201)
 await request(app).put(manage).set(auth()).send(body(180000)).expect(400)
})

test('extended metadata is opt-in and only reveals a boolean capability',async t=>{
 visitor(t)
 const response=await request(app).get(listing+'?include=store').expect(200)
 assert.deepEqual(response.body,{...profile,storeEnabled:false})
})
test('detailed analytics exposes scoped aggregates without raw visitor identifiers',async t=>{
 mockSession(t)
 managedShop(t)
 t.mock.method(SiteVisit,'aggregate',async pipeline=>{
  assert.equal(String(pipeline[0].$match.workspaceId),workspaceId)
  assert.equal(String(pipeline[0].$match.businessId),otherId)
  assert.ok(pipeline[1].$facet)
  return [{counts:[{visits:6,converted:1,ordered:2}],daily:[{_id:'2026-12-29',visits:6,enquiries:1,orders:2}],sources:[{_id:'Search',visits:6}],sections:[{_id:'home',visits:6}]}]
 })
 const r=await request(app).get(manage+'/stats?days=30&detail=1').set(auth()).expect(200)
 assert.deepEqual(r.body,{visits:6,converted:1,ordered:2,daily:[{_id:'2026-12-29',visits:6,enquiries:1,orders:2}],sources:[{_id:'Search',visits:6}],sections:[{_id:'home',visits:6}]})
})
test('attribution accepts only broad source and known section, not identifiers or raw URLs',async t=>{
 visitor(t)
 const visit='8'.repeat(32)
 let saved
 t.mock.method(SiteVisit,'updateOne',async(filter,op)=>{saved={filter,op}})
 await request(app).post(listing+'/visit').send({visit,source:'https://example.org/?private=x',section:'home'}).expect(400)
 await request(app).post(listing+'/visit').send({visit,source:'Search',section:'contact'}).expect(204)
 assert.equal(saved.op.$setOnInsert.source,'Search')
 assert.deepEqual(saved.op.$addToSet,{sections:'contact'})
 assert.deepEqual(saved.filter,{workspaceId,businessId:otherId,visit})
})

const paidProfile={...profile,website:{enabled:true,design:'Elegant',headline:'Demo',tagline:'Sample',cta:'Enquire',aboutTitle:'About',gallery:false,booking:false,services:[],faq:[]}}
test('paid website validation identifies the actual field, not optional WhatsApp',async t=>{
 mockSession(t,'owner','growth')
 managedShop(t)
 const publish=p=>request(app).put(manage).set(auth()).send({action:'publish',revision:2,profile:p})
 const overlong=await publish({...paidProfile,website:{...paidProfile.website,tagline:'a'.repeat(241)}}).expect(400)
 assert.match(overlong.body.message,/Short introduction.*240/)
 assert.doesNotMatch(overlong.body.message,/WhatsApp/)
 const phone=await publish({...paidProfile,whatsapp:'123'}).expect(400)
 assert.match(phone.body.message,/Public WhatsApp/)
 const faq=await publish({...paidProfile,website:{...paidProfile.website,faq:[{question:'',answer:''}]}}).expect(400)
 assert.match(faq.body.message,/FAQ 1/)
})
test('paid draft may save incomplete FAQs; publication requires complete data and optional WhatsApp remains blank',async t=>{
 mockSession(t,'owner','growth')
 managedShop(t)
 t.mock.method(Presence,'findOneAndUpdate',async(q,op)=>({...page,...op.$set}))
 const incomplete={...paidProfile,website:{...paidProfile.website,faq:[{question:'Draft question',answer:''}]}}
 const d=await request(app).put(manage).set(auth()).send({action:'draft',revision:2,profile:incomplete}).expect(200)
 assert.deepEqual(d.body.draft.website.faq,incomplete.website.faq)
 assert.equal(d.body.draft.whatsapp,'')
 const result=await request(app).put(manage).set(auth()).send({action:'publish',revision:2,profile:paidProfile}).expect(200)
 assert.equal(result.body.live.whatsapp,'')
})

import StoreOrder from '../src/models/StoreOrder.js'
function storeVisitor(t){
 const site={...profile,website:{enabled:true,design:'Editorial',headline:'',tagline:'',cta:'',aboutTitle:'',gallery:false,services:[],faq:[]}}
 const workspace={status:'active',plan:'growth',paidEndsAt:new Date(Date.now()+60000),billingMode:'manual'}
 t.mock.method(Presence,'findOne',q=>({lean:async()=>q.slug===slug?{...page,live:site}:null}))
 t.mock.method(Workspace,'findOne',()=>({lean:async()=>workspace}))
 t.mock.method(Workspace,'findById',()=>({lean:async()=>workspace}))
 t.mock.method(Business,'exists',async q=>q.isActive&&q.workspaceId===workspaceId&&q._id===otherId)
}
test('order tracking requires the original mobile and returns only scoped non-identifying order data',async t=>{
 storeVisitor(t)
 const reference='b'.repeat(32),phone='+919876543210'
 t.mock.method(StoreOrder,'findOne',q=>({lean:async()=>{
  assert.equal(q.workspaceId,workspaceId);assert.equal(q.businessId,otherId);assert.equal(q.reference,reference)
  return q.customerPhone===phone?{reference,status:'fulfilled',customerName:'Private',customerPhone:phone,deliveryAddress:'Private',totalMinor:1500,currency:'INR',items:[{name:'Rice',quantity:2,unitPriceMinor:750}],paymentStatus:'unpaid'}:null
 }}))
 const r=await request(app).post(listing+'/orders/track').send({reference,phone}).expect(200)
 assert.equal(r.body.data.canLeaveFeedback,true);assert.equal(r.body.data.customerName,undefined);assert.equal(r.body.data.deliveryAddress,undefined)
 assert.deepEqual(r.body.data.items,[{name:'Rice',quantity:2,unitPriceMinor:750}])
 await request(app).post(listing+'/orders/track').send({reference,phone:'+919876543211'}).expect(404)
 await request(app).post(listing+'/orders/track').send({reference,phone,workspaceId:userId}).expect(400)
})
test('delivery feedback write is scoped, atomic, and only for real fulfilled orders',async t=>{
 storeVisitor(t)
 const reference='c'.repeat(32),phone='+919876543210'
 let writes=0
 t.mock.method(StoreOrder,'findOneAndUpdate',async(q,op)=>{
  assert.equal(q.workspaceId,workspaceId);assert.equal(q.businessId,otherId);assert.equal(q.reference,reference);assert.equal(q.customerPhone,phone)
  assert.equal(q.status,'fulfilled');assert.deepEqual(q.testOrder,{$ne:true});assert.deepEqual(q.feedback,{$exists:false})
  assert.equal(op.$set.feedback.rating,5);assert.equal(op.$set.feedback.comment,'Good')
  return ++writes===1?{reference}:null
 })
 const data={reference,phone,rating:5,comment:'Good'}
 await request(app).post(listing+'/orders/feedback').send(data).expect(200,{data:{submitted:true}})
 await request(app).post(listing+'/orders/feedback').send(data).expect(409)
 await request(app).post(listing+'/orders/feedback').send({...data,rating:6}).expect(400)
 assert.equal(writes,2)
})

function registrationTest(t){
 const previous={NODE_ENV:process.env.NODE_ENV,REGISTRATION_TEST_WORKSPACES:process.env.REGISTRATION_TEST_WORKSPACES}
 t.after(()=>{for(const [key,value] of Object.entries(previous))if(value===undefined)delete process.env[key];else process.env[key]=value})
 process.env.NODE_ENV='test'
 process.env.REGISTRATION_TEST_WORKSPACES=workspaceId
}

test('private drafts remain available while an opted-in test workspace requires a declaration to publish',async t=>{
 registrationTest(t)
 t.mock.method(Presence,'create',async item=>item)
 mockSession(t)
 managedShop(t)
 t.mock.method(Business,'exists',async query=>!query['registration.kind'])
 await request(app).put(manage).set(auth()).send({action:'draft',revision:0,profile}).expect(201)
 const publish=()=>request(app).put(manage).set(auth()).send({action:'publish',revision:0,profile})
 await publish().expect(409)
 process.env.REGISTRATION_TEST_WORKSPACES=otherId
 await publish().expect(201)
 process.env.NODE_ENV='production'
 process.env.REGISTRATION_TEST_WORKSPACES=workspaceId
 await publish().expect(201)
 await request(app).post('/api/businesses/'+otherId+'/registration').set(auth()).send({unregistered:true}).expect(404)
})

test('small merchant declaration is scoped and cannot set a verified status',async t=>{
 registrationTest(t)
 mockSession(t)
 t.mock.method(Business,'findOne',filter=>{
  assert.equal(filter.workspaceId,workspaceId)
  assert.equal(filter._id,otherId)
  return {select:()=>({lean:async()=>({name:'Local store'})})}
 })
 t.mock.method(Business,'updateOne',async(filter,update)=>{
  assert.equal(filter.workspaceId,workspaceId)
  assert.equal(filter.name,'Local store')
  assert.equal(update.$set.registration.kind,'declared')
  assert.equal(update.$set.registration.actor,userId)
  return {matchedCount:1}
 })
 const url='/api/businesses/'+otherId+'/registration'
 await request(app).post(url).set(auth()).send({kind:'gst'}).expect(400)
 await request(app).post(url).set(auth()).send({unregistered:true,kind:'gst'}).expect(400)
 await request(app).post(url).set(auth()).send({unregistered:true}).expect(200,{kind:'declared'})
})
