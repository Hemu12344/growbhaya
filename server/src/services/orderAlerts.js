import {createHash} from 'node:crypto'
import mongoose from 'mongoose'
import {z} from 'zod'
import webpush from 'web-push'
import {pilotConfig,forBusiness,sendOrderTemplate} from './whatsappPilot.js'
import {websiteTier} from './premiumWebsite.js'
import Workspace from '../models/workspace.js'
import StoreOrder from '../models/StoreOrder.js'
import Business from '../models/Business.js'
const oid=mongoose.Schema.Types.ObjectId
const Device=mongoose.model('OrderDevice',new mongoose.Schema({_id:String,workspaceId:oid,businessId:oid,owner:oid,subscription:mongoose.Schema.Types.Mixed,expires:{type:Date,expires:0}}))
const Attempt=mongoose.model('OrderAlertAttempt',new mongoose.Schema({_id:String,workspaceId:oid,businessId:oid,state:String,created:{type:Date,expires:60*86400}}))
const hash=s=>createHash('sha256').update(s).digest('hex')
const permitted=(s,env,key)=>String(s.workspaceId)===env[key+'_WORKSPACE_ID']&&String(s.businessId)===env[key+'_BUSINESS_ID']&&
 env.GROWBHAYA_PILOT_STAGING!=='true'&&env[key+'_ACTIVATION']==='approved'
const endpoint=z.string().max(2000).regex(/^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[A-Za-z0-9_:/?=.%&-]+$/)
export const subscription=z.object({endpoint,expirationTime:z.number().nullable().optional(),keys:z.object({
 auth:z.string().regex(/^[a-zA-Z0-9_-]{22}$/),p256dh:z.string().regex(/^[a-zA-Z0-9_-]{87}$/)
}).strict()}).strict()
function vapid(s,e=process.env){
 if(!permitted(s,e,'ORDER_PUSH')||!/^mailto:\S+@\S+$/.test(e.VAPID_SUBJECT)||!/^[\w-]{87}$/.test(e.VAPID_PUBLIC_KEY)||!/^[\w-]{43}$/.test(e.VAPID_PRIVATE_KEY))return null
 return {subject:e.VAPID_SUBJECT,publicKey:e.VAPID_PUBLIC_KEY,privateKey:e.VAPID_PRIVATE_KEY}
}
function settings(s,e=process.env){
 const config=pilotConfig(e)
 const connection=forBusiness(config,s.workspaceId,s.businessId)
 if(!permitted(s,e,'ORDER_WA')||!connection||!config.sending||connection.phoneNumberId!==e.ORDER_WA_PHONE_ID||
    !/^[1-9]\d{6,14}$/.test(e.ORDER_WA_NUMBER||'')||!/^([a-z]{2})(_[A-Z]{2})?$/.test(e.ORDER_WA_LANGUAGE||'')||
    !/^[a-z0-9_]{2,100}$/.test(e.ORDER_WA_TEMPLATE||''))return null
 return {config,connection,number:e.ORDER_WA_NUMBER,name:e.ORDER_WA_TEMPLATE,language:e.ORDER_WA_LANGUAGE}
}
export const alertStatus=scope=>({whatsapp:!!settings(scope),push:!!vapid(scope)})
export function registerAlerts(router){
 router.get('/:business/alerts',async(req,res)=>{
  if(!req.isOwner)return res.sendStatus(403)
  const attempts=await Attempt.find(req.ops).sort({created:-1}).limit(10).select('state created -_id').lean()
  res.json({publicKey:vapid(req.ops)?.publicKey,whatsapp:!!settings(req.ops),attempts})
 })
 router.put('/:business/device',async(req,res)=>{
  if(!req.isOwner)return res.sendStatus(403)
  const p=subscription.safeParse(req.body)
  if(!p.success||!vapid(req.ops))return res.sendStatus(400)
  const filter={...req.ops,owner:req.user._id},_id=hash(p.data.endpoint)
  if(await Device.countDocuments(filter)>=5&&!await Device.exists({_id,...filter}))return res.sendStatus(409)
  try{
   await Device.updateOne({_id,...filter},{$set:{subscription:p.data,expires:new Date(Date.now()+30*86400000)}},{upsert:true})
   return res.sendStatus(200)
  }catch(e){if(e.code===11000)return res.sendStatus(409);throw e}
 })
 router.delete('/:business/device',async(req,res)=>{
  if(!req.isOwner||!endpoint.safeParse(req.body?.endpoint).success)return res.sendStatus(403)
  await Device.deleteOne({...req.ops,owner:req.user._id,_id:hash(req.body.endpoint)})
  res.sendStatus(200)
 })
}
export async function notifyOwner(o,send=webpush.sendNotification){
 const {workspaceId,businessId}=o
 const scope={workspaceId,businessId}
 const vapidDetails=vapid(scope)
 if(!vapidDetails||o.testOrder||o.paymentMode==='test')return
 const w=await Workspace.findOne({_id:workspaceId,status:'active'}).lean()
 if(websiteTier(w)!=='advanced')return
 const devices=await Device.find({...scope,owner:w.owner,expires:{$gt:new Date()}}).limit(5).lean()
 for(const d of devices){
  if(!subscription.safeParse(d.subscription).success)continue
  try{await send(d.subscription,'new-order',{TTL:300,timeout:6000,vapidDetails})}
  catch(e){if([404,410].includes(e.statusCode))await Device.deleteOne({_id:d._id,...scope})}
 }
}
export function optIn(o){
 const a=settings(o)
 return a&&!o.testOrder&&o.paymentMode!=='test'&&o.alertCode&&['pending','confirmed'].includes(o.status)?
  {updatesUrl:'https://wa.me/'+a.number+'?text=START%20'+o.alertCode}:{}
}
// Called only for authenticated inbound WhatsApp events. Consent belongs to one sender and order.
export async function alertConsent(c,peer,text,at){
 const match=/^START ([a-f0-9]{24})$/i.exec(text.trim())
 const stop=/^STOP$/i.test(text.trim())
 if(!stop&&!match)return false
 if(stop&&!await StoreOrder.exists({workspaceId:c.workspaceId,businessId:c.businessId,customerPhone:'+'+peer,alertCode:{$exists:true}}))return false
 const {workspaceId,businessId}=c
 const scope={workspaceId,businessId,customerPhone:'+'+peer,testOrder:{$ne:true},paymentMode:{$ne:'test'}}
 const a=settings(c)
 if(!stop&&(!a||c.binding!==a.connection.binding))return false
 const recent=stop?{$lte:at}:{$lt:at}
 const filter={...scope,$or:[{alertAt:{$exists:false}},{alertAt:recent}],createdAt:{$lte:new Date(+at+1000)}}
 if(stop)await StoreOrder.updateMany(filter,{$set:{alertAt:at},$unset:{alertBinding:1}},{timestamps:false})
 else await StoreOrder.updateOne({...filter,alertCode:match[1].toLowerCase(),status:{$in:['pending','confirmed']}},
  {$set:{alertAt:at,alertBinding:c.binding}},{timestamps:false})
 return true
}
export function eventFor(o,now=Date.now()){
 if(o.testOrder||o.paymentMode==='test'||!o.alertBinding||now-Number(o.createdAt)>30*86400000)return
 if(o.refundedMinor||o.paymentStatus==='refunded')return 'refund updated'
 if(o.status==='cancelled'||o.status==='fulfilled')return o.status
 if(o.paymentMode==='live'&&o.paymentStatus!=='paid')return
 if(o.status!=='confirmed')return
 if(o.deliveryProgress==='ready'&&o.fulfillmentMethod==='pickup'&&now-Number(o.updatedAt)>86400000)return 'pickup reminder'
 return ({outForDelivery:'out for delivery',dispatched:'dispatched',ready:'ready for pickup'})[o.deliveryProgress]||'confirmed'
}
export async function flushOrderAlerts(http=fetch){
 const {ORDER_WA_WORKSPACE_ID:workspaceId,ORDER_WA_BUSINESS_ID:businessId}=process.env
 const scope={workspaceId,businessId}
 const a=settings(scope)
 if(!a||websiteTier(await Workspace.findOne({_id:workspaceId,status:'active'}).lean())!=='advanced'||
   !await Business.exists({_id:businessId,workspaceId,isActive:true}))return
 const enabled={...scope,alertBinding:a.connection.binding,createdAt:{$gt:new Date(Date.now()-30*86400000)}}
 const cursor=StoreOrder.find(enabled).select('+alertBinding').lean().cursor()
 for await(const o of cursor){
  const event=eventFor(o)
  if(!event)continue
  const _id=hash(o._id+':'+event)
  const claim=await Attempt.updateOne({_id},{$setOnInsert:{...scope,state:'pending',created:new Date()}},{upsert:true})
  if(!claim.upsertedCount)continue
  const current=await StoreOrder.findOne({...enabled,_id:o._id}).select('+alertBinding').lean()
  let state='skipped'
  if(current&&event===eventFor(current)){
   try{
    await sendOrderTemplate(a,current.customerPhone.slice(1),event,http)
    state='accepted'
   }catch{state='unknown'}
  }
  // No blind retries after an ambiguous provider response.
  await Attempt.updateOne({_id},{$set:{state}})
 }
}
