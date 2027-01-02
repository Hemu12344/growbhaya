import api from '../src/app.js'
import nodemailer from 'nodemailer'
import {mock} from 'node:test'
import PlatformAudit from '../src/models/PlatformAudit.js'
// Run with an isolated Mongo replica set and a client built with VITE_API_URL=/api.
import {Buyer} from '../src/services/storeBuyer.js'
import StoreProduct from '../src/models/StoreProduct.js'
import {createHash,randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import Workspace from '../src/models/workspace.js'
import Business from '../src/models/Business.js'
import Scan from '../src/models/Scan.js'
import Competitor from '../src/models/competitor.js'
import User from '../src/models/user.js'
import StoreOrder from '../src/models/StoreOrder.js'

assert.equal(process.env.NODE_ENV,'test')
process.env.JWT_SECRET=randomBytes(48).toString('hex')
Object.assign(process.env,{
 MAIL_PROVIDER:'smtp',SMTP_HOST:'fixture.invalid',SMTP_PORT:'2525',SMTP_USER:'fake',SMTP_PASS:'fake',
 STORE_LIVE_CHECKOUT:'false',STORE_TEST_CHECKOUT:'false',RANKAI_BILLING_MODE:'test',GOOGLE_CLIENT_ID:'',
 STORE_CASH_REWARDS_WORKSPACES:'',REGISTRATION_TEST_WORKSPACES:'',
 LOCAL_QUICK_ENQUIRY:'true',SIMPLE_SETUP_WORKSPACES:'*',SHOP_HISTORY_WORKSPACES:'*',SITE_STORAGE_WORKSPACES:'*',SETUP_AI_PROVIDER:'',STORE_DELIVERY_UPDATES_WORKSPACES:'*',MANAGED_QUOTE_WORKSPACES:'*',MANAGED_MONTHLY_QUOTE_WORKSPACES:'*',MANAGED_LAUNCH_WORKSPACES:'*'
})
const nonce=randomBytes(8).toString('hex')
await mongoose.connect('mongodb://127.0.0.1:27017/pilot_'+nonce+'?replicaSet=rs0')
const app=express()
// The synthetic signed-in buyer and the anonymous browser customer have
// independent IP budgets, just as in launch-fixture. Keep both limiters active.
api.set('trust proxy','loopback')
// Synthetic mailbox on the ephemeral loopback server only. Never contact SMTP.
let code
mock.method(nodemailer,'createTransport',()=>({sendMail:async message=>{
 assert.equal(message.to.address,'signup@example.invalid')
 code=message.text.match(/code is (\d{6})/)[1]
}}))
app.get('/fixture/inbox',(_,res)=>res.json({code}))
app.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
const dist=fileURLToPath(new URL('../../client/dist/',import.meta.url))
app.use(express.static(dist))
app.get('/*path',(_,res)=>res.sendFile(dist+'index.html'))
const server=app.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
const id = () => new mongoose.Types.ObjectId()
async function fixture(name) {
  const workspaceId = id(), businessId = id(), userId = id(), viewerId = id(), adminId=id()
  await Workspace.collection.insertOne({_id:workspaceId,name,plan:'growth',status:'active',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)})
  await Business.collection.insertOne({_id:businessId,workspaceId,name,isActive:true})
  for(const [uid,role] of [[userId,'owner'],[viewerId,'client_viewer'],[adminId,'admin']]) {
    await User.collection.insertOne({_id:uid,name:role,email:uid+'@example.invalid',status:'active',emailVerified:true,tokenVersion:0,memberships:[{workspace:workspaceId,role,status:'active'}]})
  }
  const token = uid => jwt.sign({userId:String(uid),workspaceId:String(workspaceId),tokenVersion:0},process.env.JWT_SECRET,{expiresIn:'10m'})
  return {workspaceId,businessId,owner:token(userId),admin:token(adminId),viewer:token(viewerId),manage:'/presence/manage/'+businessId,public:'/presence/public/'+name}
}
try{
 const a=await fixture('pilot-grocery'),b=await fixture('second-store')
 // Completed fixture evidence. No provider call, DNS lookup or charge.
 const shop={businessId:a.businessId,workspaceId:a.workspaceId}
 const rival={name:'Market Grocery',verified:true}
 await Competitor.collection.insertOne({...shop,name:rival.name,normalizedName:'market grocery',status:'approved'})
 const sample={prompt:'Where can I buy rice near the market?',status:'completed',evidenceType:'search_grounded'}
 await Scan.collection.insertOne({...shop,status:'completed',completedAt:new Date(),results:[
   {...sample,provider:'openai',rawResponse:'pilot-grocery',geoAnalysis:{mentionStatus:'mentioned'},
     sources:[{url:'https://www.growbhaya.com/p/pilot-grocery'}]},
   {...sample,provider:'gemini',rawResponse:rival.name,geoAnalysis:{mentionStatus:'not_mentioned'},
     sources:[{url:'https://www.growbhaya.com/p/second-store'}],competitorDetails:[rival]},
 ]})
 const policy={revision:0,cash:{delivery:false,pickup:true},delivery:{enabled:false,pins:[],feeMinor:0,freeAboveMinor:0},coupons:[]}
 const configure=async actor=>(await fetch(base+'/api'+a.manage+'/pricing',{method:'PUT',
  headers:{Authorization:'Bearer '+actor,'Content-Type':'application/json'},body:JSON.stringify(policy)})).status
 assert.equal(await configure(a.owner),403)
 process.env.STORE_CASH_REWARDS_WORKSPACES=String(a.workspaceId)
 assert.equal(await configure(a.admin),403)
 assert.equal(await configure(b.owner),404)
 assert.equal(await PlatformAudit.countDocuments({}),0)
 console.log('PASS: disabled rollout, admin and unrelated workspace rejected')
 const child=spawn('python',['scripts/cash-pilot.py'],{stdio:['pipe','inherit','inherit']})
 child.stdin.end(JSON.stringify({base,manage:a.manage,owner:a.owner,viewer:a.viewer,other:b.owner}))
 const [exit]=await once(child,'exit')
 assert.equal(exit,0)
 const decisions=await PlatformAudit.find({workspace:a.workspaceId,action:/^delivery_/}).sort({createdAt:1}).lean()
 assert.deepEqual(decisions.map(d=>d.action),['delivery_update','delivery_withdraw','delivery_update'])
 assert.ok(!JSON.stringify(decisions).includes('27.49'))
 assert.equal(await mongoose.model('DeliveryUpdate').countDocuments({workspaceId:a.workspaceId}),1)
 const events=await PlatformAudit.find({workspace:a.workspaceId,action:'store_cash_rewards'}).lean()
 assert.equal(events.length,1)
 assert.equal(events[0].after.earnPercent,5)
 assert.equal(events[0].after.delivery,true)
 assert.equal(events[0].before.delivery,false)
 const signup=await User.findOne({email:'signup@example.invalid'})
 assert.equal(signup.emailVerified,true)
 assert.equal(signup.memberships[0].advancedDashboard.status,'pending')
 const reach=actor=>fetch(base+'/api/tools/simple-reach/'+a.businessId,{headers:{Authorization:'Bearer '+actor}})
 assert.equal((await reach(b.owner)).status,404)
 const published=await reach(a.owner)
 assert.equal(published.status,200)
 assert.equal((await published.json()).data.website,'https://www.growbhaya.com/p/pilot-grocery')
 const workspace=await Workspace.findById(signup.memberships[0].workspace)
 assert.equal(workspace.name,"Demo Owner's Workspace")
 assert.equal(workspace.plan,'trial')
 const first=await Business.find({workspaceId:workspace._id})
 assert.equal(first.length,1)
 assert.equal(first[0].name,'Asha Kirana')
 assert.equal(first[0].category,'Kirana')
 assert.equal(await PlatformAudit.countDocuments({workspace:workspace._id,action:'confirm_first_shop'}),1)
 const savedShop=await mongoose.model('Presence').findOne({workspaceId:workspace._id}).lean()
 assert.ok(savedShop.draft&&!savedShop.live)
 assert.equal(await PlatformAudit.countDocuments({workspace:workspace._id,action:'local_website_draft'}),1)
 assert.equal(await PlatformAudit.countDocuments({workspace:workspace._id,action:'local_website_publish','after.ownerApproved':true,'after.approvedRevision':1}),1)
 assert.equal(await PlatformAudit.countDocuments({workspace:workspace._id,action:'local_website_unpublish'}),1)
 for(const action of ['local_history_restore','local_history_undo']){
   assert.equal(await PlatformAudit.countDocuments({workspace:workspace._id,actor:signup._id,action}),1)
 }
 const monthly=await PlatformAudit.findOne({workspace:workspace._id,action:'sandbox_launch_approve','after.billing':'monthly'}).lean()
 assert.equal(monthly.after.first.totalMinor,297714)
 const firstReceipt=await mongoose.model('TestLaunchReceipt').findById(monthly.after.id)
 assert.equal(firstReceipt.amountMinor,monthly.after.first.totalMinor)
 assert.equal(firstReceipt.state,'reversed')
 assert.equal(savedShop.draft.photos,undefined)
 assert.equal(await mongoose.model('LocalSetupCredits').countDocuments({}),0)
 assert.equal(savedShop.draft.theme,'Ocean')
 assert.equal(savedShop.draft.studioEnquiry,'quick')
 const incoming=await mongoose.model('Lead').find({name:'Fixture Visitor'}).lean()
 assert.equal(incoming.length,1)
 assert.equal(String(incoming[0].workspaceId),String(workspace._id))
 assert.equal(String(incoming[0].businessId),String(first[0]._id))
 assert.equal(incoming[0].stage,'New')
 assert.ok(incoming[0].notes.endsWith('Brown sugar · Iska kya daam hai?'))
 console.log('PASS: exactly one approved enquiry for the right shop, item and buyer question')
 assert.deepEqual(savedShop.draft.catalogue,['Doodh','bread','kirana','Brown sugar','Rice','Coffee','Butter'])
 assert.equal(await mongoose.model('Presence').countDocuments({workspaceId:workspace._id}),1)
 assert.equal(workspace.owner.toString(),signup.id)
 console.log('PASS: separate approval and unpublish logged, separate verified trial created')
 const order=await StoreOrder.findOne({cash:true,status:'fulfilled'})
 assert.equal(order.operations.length,5)
 assert.equal(order.paymentStatus,'refunded')
 // Synthetic partial gateway refund to check both real aggregation pipelines.
 await StoreOrder.collection.insertOne({workspaceId:a.workspaceId,businessId:a.businessId,reference:nonce,createdAt:new Date(),paymentMode:'live',paymentStatus:'paid',status:'fulfilled',totalMinor:100000,refundedMinor:20000})
 for(const endpoint of [a.manage+'/store-insights','/growth/'+a.businessId+'/pulse']){
  const response=await fetch(base+'/api'+endpoint,{headers:{Authorization:'Bearer '+a.owner}})
  const {data}=await response.json()
  assert.equal(data.orders.paidMinor,80000)
 }
 console.log('PASS: Net paid = INR 800 in store insights and growth pulse')
 const scope={businessId:a.businessId,workspaceId:a.workspaceId}
 const token=randomBytes(32).toString('hex')
 const buyer=await Buyer.create({...scope,email:'test@example.invalid',sessionHash:createHash('sha256').update(token).digest('hex'),sessionExpires:new Date(Date.now()+60000)})
 await StoreOrder.collection.insertOne({...scope,buyerId:buyer._id,reference:randomBytes(16).toString('hex'),status:'fulfilled',paymentStatus:'paid',pointsEarned:10})
 const products=await Promise.all(['a','b','c'].map(sku=>StoreProduct.create({...scope,name:sku,sku,priceMinor:10000,stock:1,active:true})))
 const place=async(product,pointsUsed)=>{
  const body={items:[{productId:String(product._id),quantity:1}],reference:randomBytes(16).toString('hex'),name:'Test',phone:'+919000000001',cash:true,fulfillmentMethod:'pickup',consent:true,joinRewards:true,pointsUsed,expectedTotalMinor:10000-pointsUsed*100}
  const result=await fetch(base+'/api'+a.public+'/orders',{method:'POST',headers:{'Content-Type':'application/json','X-Store-Session':token,'X-Forwarded-For':'192.0.2.15'},body:JSON.stringify(body)})
  return result.status
 }
 assert.deepEqual((await Promise.all([place(products[0],10),place(products[1],10)])).sort(),[201,400])
 assert.deepEqual((await Promise.all([place(products[2],0),place(products[2],0)])).sort(),[201,409])
 assert.equal((await StoreProduct.findById(products[2]._id)).stock,0)
 console.log('PASS: race for last item and simultaneous reward redemptions')
 process.env.STORE_CASH_REWARDS_WORKSPACES=''
 const catalogue=await (await fetch(base+'/api'+a.public+'/products')).json()
 assert.equal(catalogue.cash,undefined)
 assert.equal(catalogue.earnPercent,0)
 const remaining=await StoreProduct.findOne({...scope,stock:1,sku:{$in:['a','b']}})
 assert.equal(await place(remaining,0),400)
 assert.equal((await StoreProduct.findById(remaining._id)).stock,1)
 assert.equal((await StoreOrder.findById(order._id)).paymentStatus,'refunded')
 console.log('PASS: pausing new orders preserves stock and prior refund history')
 // Synthetic transport. Only the loopback API runs. No real keys or charge.
 const testStudio=await fixture('studio-fixture')
 const studioPath=base+'/api/growth/'+testStudio.businessId+'/studio-agent'
 const callStudio=(actor,input)=>fetch(studioPath,{headers:{Authorization:'Bearer '+actor,'Content-Type':'application/json'},
  ...(input?{method:'POST',body:JSON.stringify(input)}:{})})
 const payload={name:'Kiln',language:'hi',task:'product',context:'Handmade',provider:'gemini',consent:true,items:['Mugs'],instruction:'Describe the finish'}
 const transport=globalThis.fetch
 let attempts=0
 process.env.GEMINI_API_KEY='fixture'
 process.env.GEMINI_MODEL='fixture'
 process.env.OPENAI_API_KEY='fixture'
 process.env.OPENAI_MODEL='fixture'
 const simulated=mock.method(globalThis,'fetch',async(url,options)=>{
  if(url===studioPath)return transport(url,options)
  assert.match(url,/^https:\/\/generativelanguage\.googleapis\.com\//)
  attempts++
  const text=attempts===2?'invalid':JSON.stringify({description:'Handmade mugs'})
  return Response.json({candidates:[{content:{parts:[{text}]}}]})
 })
 try{
  const {owner,viewer,admin,workspaceId}=testStudio
  assert.equal((await callStudio(owner,{...payload,consent:false})).status,400)
  assert.equal((await callStudio(viewer,payload)).status,403)
  assert.equal((await callStudio(admin,payload)).status,403)
  assert.equal((await callStudio(b.owner,payload)).status,404)
  await Workspace.updateOne({_id:workspaceId},{$set:{plan:'starter'}})
  assert.equal((await callStudio(owner,payload)).status,403)
  await Workspace.updateOne({_id:workspaceId},{$set:{plan:'growth'}})
  assert.equal(attempts,0)
  const before=await (await callStudio(owner)).json()
  assert.ok(before.providers.includes('gemini')&&before.tasks.includes('product'))
  const pair=await Promise.all([callStudio(owner,payload),callStudio(owner,payload)])
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,429])
  assert.equal((await pair.find(r=>r.ok).json()).data.description,'Handmade mugs')
  assert.equal((await callStudio(owner,{...payload,instruction:'Change the tone'})).status,502)
  const after=await (await callStudio(owner)).json()
  assert.equal(attempts,2)
  assert.equal(after.daily.remaining,before.daily.remaining-2)
  assert.equal(after.monthly.remaining,before.monthly.remaining-1)
  assert.equal(await mongoose.model('Presence').countDocuments({workspaceId}),0)
  assert.equal(await StoreProduct.countDocuments({workspaceId}),0)
  console.log('PASS: studio scope, consent, plan, quota, concurrent duplicates and provider failure rollback')
 }finally{simulated.mock.restore()}
}finally{
 await new Promise(resolve=>server.close(resolve))
 await mongoose.connection.dropDatabase()
 await mongoose.disconnect()
}
