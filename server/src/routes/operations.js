import {Router} from 'express'
import {rateLimit} from 'express-rate-limit'
import mongoose from 'mongoose'
import {z} from 'zod'
import auth from '../middleware/requireAuth.js'
import Business from '../models/Business.js'
import User from '../models/user.js'
import StoreOrder from '../models/StoreOrder.js'
import Audit from '../models/PlatformAudit.js'
import {websiteTier} from '../services/premiumWebsite.js'
import {deliveryUpdatesEnabled} from '../config/merchantPilot.js'
import {inTransit,removeCourierArea,shareCourierArea,updateInput} from '../services/deliveryUpdate.js'
import {nextDeliveryProgress} from '../services/storeOrders.js'
import {connected,carrierStatus} from '../services/carrierStatus.js'
import {Posting,configured,unresolved} from '../services/ledgerSync.js'
import {settlement,csv,invoice,tally} from '../services/orderBooks.js'
import {modelChoices} from '../services/modelRouting.js'
import {shopBalance} from '../services/shopCredits.js'
import {canvasLimit,sectionLimit} from '../services/coverSchema.js'
import {testEvidence,onlineMethodAllowed} from '../services/storeCommerce.js'
import StorePaymentConnection from '../models/StorePaymentConnection.js'
import {domainStatus} from '../services/domainDesk.js'
import {alertStatus,registerAlerts} from '../services/orderAlerts.js'
import {domainLookup,registerDomains} from '../services/domainDesk.js'

const router=Router()
const id=z.string().regex(/^[a-f0-9]{24}$/)
const oid=mongoose.Schema.Types.ObjectId
const Access=mongoose.model('StorePermission',new mongoose.Schema({
 _id:String,workspaceId:oid,businessId:oid,member:oid,role:String,expires:Date,sequence:Number
}))
const key=(scope,member)=>scope.workspaceId+'-'+scope.businessId+'-'+member
const members=workspace=>({status:'active',memberships:{$elemMatch:{workspace,role:'member',status:'active'}}})
const scopes=req=>({workspaceId:req.workspaceId,businessId:req.params.business})
const eligible={testOrder:{$ne:true},paymentMode:{$ne:'test'}}
const active={...eligible,fulfillmentMethod:'delivery',status:'confirmed'}
const auditing=(req,action,after,session)=>Audit.create([{actor:req.user._id,workspace:req.workspaceId,
 action,reason:'Store operations',after:{business:req.ops.businessId,...after}}],{session})
router.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
router.get('/resolve/:host',rateLimit({windowMs:60000,limit:120}),domainLookup)
router.use(auth,rateLimit({windowMs:60000,limit:90}))
router.use(async(req,res,next)=>{
 req.isOwner=req.workspaceRole==='owner'&&String(req.user._id)===String(req.workspace.owner)
 if(!req.isOwner&&req.workspaceRole!=='member')return res.sendStatus(403)
 if(websiteTier(req.workspace)!=='advanced')return res.sendStatus(402)
 next()
})
router.get('/',async(req,res)=>{
 const query={workspaceId:req.workspaceId,isActive:true}
 if(!req.isOwner)query._id={$in:await Access.distinct('businessId',{workspaceId:req.workspaceId,member:req.user._id,role:{$in:['courier','accounts']},expires:{$gt:new Date()}})}
 const businesses=await Business.find(query).select('name').sort({name:1}).limit(250).lean()
 res.json({businesses})
})
router.use('/:business',async(req,res,next)=>{
 if(!id.safeParse(req.params.business).success)return res.sendStatus(404)
 req.ops=scopes(req)
 const business=await Business.findOne({_id:req.ops.businessId,workspaceId:req.workspaceId,isActive:true}).select('entryChannel').lean()
 if(!business)return res.sendStatus(404)
 req.siteOnly=business.entryChannel==='website'
 if(!req.isOwner){
  req.permission=await Access.findOne({_id:key(req.ops,req.user._id),expires:{$gt:new Date()},role:{$in:['courier','accounts']}}).lean()
  if(!req.permission||req.siteOnly)return res.sendStatus(403)
 }
 req.opRole=req.isOwner?'owner':req.permission.role
 next()
})
registerDomains(router)
router.get('/:business/readiness',async(req,res)=>{
 if(!req.isOwner)return res.sendStatus(403)
 const page=await mongoose.model('Presence').findOne(req.ops).select('live.website.enabled live.website.commerce').lean()
 const studio=canvasLimit(req.workspace)
 const status={published:!!page?.live?.website?.enabled,domain:await domainStatus(req.ops),
  credits:await shopBalance(req.workspace),layers:studio,sections:sectionLimit(req.workspace),
  providers:studio?(modelChoices(req,'canvas')||[]).map(o=>o.provider):[]}
 if(req.siteOnly)return res.json(status)
 const connections=await StorePaymentConnection.find(req.ops).select('mode keyId verifiedAt webhookId webhookVerifiedAt enabledAt').lean()
 const live=connections.find(c=>c.mode==='live')
 const e=process.env
 const buyerEmail=(e.MAIL_PROVIDER||'').trim().toLowerCase()==='brevo'?
  !!(e.BREVO_API_KEY&&e.BREVO_SENDER_EMAIL):!!(e.SMTP_HOST&&e.SMTP_USER&&e.SMTP_PORT&&e.SMTP_PASS&&e.MAIL_FROM)
 res.json({...status,store:{...alertStatus(req.ops),buyerEmail,accounting:configured(req.ops),carrier:connected(req.ops),
  area:deliveryUpdatesEnabled(req.workspaceId),test:testEvidence(connections.find(c=>c.mode==='test')),
  checkout:onlineMethodAllowed({website:page?.live?.website,connection:live})}})
})
router.get('/:business',async(req,res)=>{
 if(req.siteOnly)return res.json({role:req.opRole,website:true})
 const view={role:req.opRole}
 if(req.isOwner){
  const team=await User.find(members(req.workspaceId)).select('name').limit(200).lean()
  const permissions=await Access.find(req.ops).lean()
  view.team=team.map(m=>{
   const p=permissions.find(a=>String(a.member)===String(m._id))
   return {member:m._id,name:m.name,version:p?.sequence||0,role:p?.expires>new Date()?p.role:'none',expires:p?.expires}
  })
 }
 if(req.opRole!=='accounts'){
  const filter={...req.ops,...active}
  if(!req.isOwner)Object.assign(filter,{deliveryAgent:req.user._id,grantVersion:req.permission.sequence})
  const orders=await StoreOrder.find(filter).select('+deliveryAgent +grantVersion +handoffReportedAt').sort({createdAt:-1}).limit(100).lean()
  view.orders=orders.filter(o=>inTransit(o)||req.isOwner&&nextDeliveryProgress(o,'dispatched')).map(o=>({
   ...(!req.isOwner&&o.buyerId&&!o.handoffReportedAt&&o.deliveryProgress==='outForDelivery'&&deliveryUpdatesEnabled(req.workspaceId)?
    {areaVersion:o.deliveryVersion||0,areaUntil:o.deliverySharedUntil}:{}),
   id:o._id,progress:o.deliveryProgress,handoff:o.handoffReportedAt,assigned:o.deliveryAgent,updated:o.updatedAt,tracking:!!(connected(req.ops)&&o.shipment?.awb),
   ...(inTransit(o)?{phone:o.customerPhone,address:o.deliveryAddress,due:o.cash&&o.paymentStatus==='unpaid'?o.totalMinor:0}:{})
  }))
 }
 res.json(view)
})
router.use('/:business',(req,res,next)=>req.siteOnly?res.sendStatus(403):next())
const grant=z.object({member:id,role:z.enum(['courier','accounts','none']),version:z.number().int().nonnegative(),days:z.number().int().min(1).max(90)}).strict()
router.put('/:business/team',async(req,res)=>{
 if(!req.isOwner)return res.sendStatus(403)
 const data=grant.safeParse(req.body)
 if(!data.success)return res.sendStatus(400)
 const {role,member,days,version}=data.data
 const expires=new Date(Date.now()+(role==='none'?0:days*86400000))
 try{
  const changed=await mongoose.connection.transaction(async session=>{
   if(!await User.exists({...members(req.workspaceId),_id:member}).session(session))return false
   const permission=await Access.findOneAndUpdate({_id:key(req.ops,member),sequence:version},
    {$set:{...req.ops,member,expires,role},$inc:{sequence:1}},{session,upsert:version===0,returnDocument:'after'})
   if(!permission)return false
   await removeCourierArea(req.ops,{courier:member},session)
   await StoreOrder.updateMany({...req.ops,deliveryAgent:member},{$unset:{deliveryAgent:1,grantVersion:1,handoffReportedAt:1}},{session})
   await auditing(req,'order_access',{role,member,expires},session)
   return true
  })
  res.sendStatus(changed?200:409)
 }catch(e){if(e.code===11000)return res.sendStatus(409);throw e}
})
const transition=z.discriminatedUnion('action',[
 z.object({action:z.literal('assign'),member:id.nullable(),updated:z.iso.datetime()}).strict(),
 z.object({action:z.enum(['dispatched','outForDelivery','handoff']),updated:z.iso.datetime()}).strict()
])
router.post('/:business/delivery/:order',async(req,res)=>{
 const input=transition.safeParse(req.body)
 if(!input.success||!id.safeParse(req.params.order).success)return res.sendStatus(400)
 if(!req.isOwner&&(req.opRole!=='courier'||!['outForDelivery','handoff'].includes(input.data.action)))return res.sendStatus(403)
 const {action,member,updated}=input.data
 const changed=await mongoose.connection.transaction(async session=>{
  const o=await StoreOrder.findOne({...req.ops,...active,_id:req.params.order,updatedAt:new Date(updated)}).select('+deliveryAgent +grantVersion +handoffReportedAt').session(session)
  if(!o||o.refundPending||o.refundedMinor||o.paymentStatus==='refunded'||(o.paymentMode==='live'&&o.paymentStatus!=='paid'))return false
  const actor=req.isOwner?member:req.user._id
  if(actor){
   const p=await Access.findOne({_id:key(req.ops,actor),role:'courier',expires:{$gt:new Date()}}).session(session)
   if(!p||!await User.exists({...members(req.workspaceId),_id:actor}).session(session))return false
   if(!req.isOwner&&(String(o.deliveryAgent)!==String(actor)||o.grantVersion!==p.sequence))return false
   if(req.isOwner){o.deliveryAgent=actor;o.grantVersion=p.sequence}
  }
  if(action==='assign'){
   await removeCourierArea(req.ops,{_id:o._id},session)
   o.handoffReportedAt=undefined
   if(!actor){o.deliveryAgent=undefined;o.grantVersion=undefined}
  }else if(action==='handoff'){
   if(req.isOwner||o.deliveryProgress!=='outForDelivery'||o.handoffReportedAt)return false
   await removeCourierArea(req.ops,{_id:o._id},session)
   o.handoffReportedAt=new Date()
  }else{
   if(o.deliveryProgress===action||!nextDeliveryProgress(o,action))return false
   o.deliveryProgress=action
  }
  await o.save({session})
  await auditing(req,'order_'+action,{order:o.id,member},session)
  return true
 })
 res.sendStatus(changed?200:409)
})
router.post('/:business/area/:order',rateLimit({windowMs:60000,limit:12}),async(req,res)=>{
 if(req.opRole!=='courier'||!deliveryUpdatesEnabled(req.workspaceId))return res.sendStatus(403)
 const input=updateInput.safeParse(req.body)
 if(!input.success||input.data.action==='share'||!id.safeParse(req.params.order).success)return res.sendStatus(400)
 const {version,area}=input.data
 const actor=req.user._id
 const changed=await mongoose.connection.transaction(async session=>{
  const order=await StoreOrder.findOne({...req.ops,...active,_id:req.params.order,deliveryAgent:actor,grantVersion:req.permission.sequence,
   deliveryProgress:'outForDelivery',handoffReportedAt:null}).session(session)
  if(!order?.buyerId||!inTransit(order)||(order.deliveryVersion||0)!==version||version>=(area?999:1000))return false
  const permit=await Access.findOne({_id:key(req.ops,actor),sequence:req.permission.sequence,role:'courier',expires:{$gt:new Date()}}).session(session)
  if(!permit||!await User.exists({...members(req.workspaceId),_id:actor}).session(session))return false
  if(!await shareCourierArea(req.ops,order,actor,area,permit.expires,session))return false
  await order.save({session})
  await auditing(req,area?'courier_area':'courier_withdraw',{order:order._id,version:order.deliveryVersion},session)
  return true
 })
 res.sendStatus(changed?200:409)
})
router.get('/:business/tracking/:order',rateLimit({windowMs:60000,limit:10}),async(req,res)=>{
 if(!id.safeParse(req.params.order).success||!connected(req.ops)||req.opRole==='accounts')return res.sendStatus(404)
 const filter=req.isOwner?{}:{deliveryAgent:req.user._id,grantVersion:req.permission.sequence}
 const o=await StoreOrder.findOne({...req.ops,...active,...filter,_id:req.params.order}).lean()
 if(!o?.shipment?.awb||!inTransit(o))return res.sendStatus(404)
 try{res.json({status:await carrierStatus(o.shipment.awb,process.env.SHIPROCKET_TOKEN)})}
 catch{res.sendStatus(502)}
})
const posted={...eligible,status:'fulfilled',paymentStatus:{$in:['paid','refunded']}}
router.get('/:business/books',async(req,res)=>{
 if(req.opRole==='courier')return res.sendStatus(403)
 if(req.query.before&&!id.safeParse(req.query.before).success)return res.sendStatus(400)
 const orders=await StoreOrder.find({...req.ops,...posted,...(req.query.before?{_id:{$lt:req.query.before}}:{})})
  .select('+invoiceDraft').sort({_id:-1}).limit(101).lean()
 const rows=orders.slice(0,100).map(settlement).filter(Boolean)
 if(req.query.format==='tally'){
  const xml=tally(rows)
  if(!xml)return res.status(409).json({message:'Verify settlement dates before exporting a Tally journal.'})
  return res.attachment('payment-register.xml').type('application/xml').send(xml)
 }
 if(req.query.format==='csv')return res.attachment('payment-register.csv').send(csv(rows))
 const issues=await Posting.countDocuments({...req.ops,...unresolved()})
 res.json({rows,issues,sync:configured(req.ops),next:orders.length===101?orders[99]._id:null})
})
router.get('/:business/books/:order',async(req,res)=>{
 if(req.opRole==='courier'||!id.safeParse(req.params.order).success)return res.sendStatus(403)
 const o=await StoreOrder.findOne({...req.ops,...posted,_id:req.params.order}).select('+seller +invoiceDraft').lean()
 const doc=o&&invoice(o,o.invoiceDraft?.destination||req.query.state)
 if(!doc)return res.sendStatus(404)
 res.json(doc)
})
router.get('/:business/reconciliation',async(req,res)=>{
 if(!req.isOwner)return res.sendStatus(403)
 const rows=await Posting.find({...req.ops,...unresolved()}).sort({updatedAt:1}).limit(50).lean()
 res.json({entries:rows.map(r=>({key:r._id,amount:r.amount,updated:r.updatedAt,retry:!!r.eventDate}))})
})
const decision=z.object({
 key:z.string().regex(/^gb-[a-f0-9]{24}-(sale|refund(-[1-9][0-9]*)?)$/).max(60),
 amount:z.number().int().positive(),updated:z.iso.datetime(),approved:z.literal(true),result:z.enum(['received','absent'])
}).strict()
router.post('/:business/reconciliation',async(req,res)=>{
 if(!req.isOwner)return res.sendStatus(403)
 const input=decision.safeParse(req.body)
 if(!input.success)return res.sendStatus(400)
 const {key,amount,updated,result}=input.data
 const resolved=await mongoose.connection.transaction(async session=>{
  const filter={...req.ops,...unresolved(),_id:key,order:key.split('-')[1],amount,updatedAt:new Date(updated)}
  const row=await Posting.findOne(filter).session(session).lean()
  if(!row||result==='absent'&&!row.eventDate)return false
  const order=await StoreOrder.findOne({...req.ops,...posted,_id:row.order}).session(session).lean()
  const entry=order&&settlement(order)
  if(!entry||(key.endsWith('-sale')?amount!==entry.total:amount>entry.refund))return false
  const state=result==='received'?'posted':'retry'
  const change=await Posting.updateOne(filter,{$set:{state}},{session})
  if(!change.modifiedCount)return false
  await auditing(req,'ledger_review',{key,amount,result,state},session)
  return true
 })
 res.sendStatus(resolved?200:409)
})
registerAlerts(router)
export default router
