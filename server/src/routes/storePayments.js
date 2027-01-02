import {buyerOrderFilter} from '../services/storeBuyer.js'
import mongoose from 'mongoose'
import {z} from 'zod'
import {createHmac,timingSafeEqual,randomBytes} from 'node:crypto'
import StoreOrder from '../models/StoreOrder.js'
import StorePaymentConnection from '../models/StorePaymentConnection.js'
import {sealMerchantSecret,openMerchantSecret} from '../services/storePaymentCrypto.js'
import {createMerchantOrder,verifyMerchantPayment,reconcileMerchantOrder,refundOrderId} from '../services/storeRazorpay.js'
import {publicOrder,testCheckoutEnabled} from '../services/storeOrders.js'
import {storeMode,onlineMethodAllowed,liveCheckoutEnabled} from '../services/storeCommerce.js'

const reference=z.string().regex(/^[a-f0-9]{32}$/)
const gatewayOrder=z.string().regex(/^order_[A-Za-z0-9]{1,100}$/)
const gatewayPayment=z.string().regex(/^pay_[A-Za-z0-9]{1,100}$/)
const connectionFor=(scope,mode)=>StorePaymentConnection.findOne({...scope,mode}).select('+encryptedSecret').lean()
const orderFor=(scope,query)=>StoreOrder.findOne({...scope,...query,$or:[{testOrder:true,paymentMode:'test'},{testOrder:false,paymentMode:'live'}]}).select('+merchantKeyId +pendingRefundIds +paymentRevision').lean()
function checkoutView(order,connection){
 if(order.gatewayOrderId&&order.paymentAttempt==='ready'&&order.paymentStatus==='unpaid'&&order.merchantKeyId===connection?.keyId)
  return {keyId:connection.keyId,gatewayOrderId:order.gatewayOrderId,amount:order.totalMinor,currency:order.currency}
 return null
}
async function persistPayment(scope,order,state){
 if(!state)return order
 // Monotonic provider-verified settlement; duplicate and out-of-order events cannot erase a refund.
 const filter={...scope,_id:order._id,testOrder:order.testOrder===true,paymentMode:order.paymentMode,gatewayOrderId:order.gatewayOrderId,merchantKeyId:order.merchantKeyId,
  $and:[{$or:[{gatewayPaymentId:{$exists:false}},{gatewayPaymentId:state.paymentId}]},{$or:[{refundedMinor:{$exists:false}},{refundedMinor:{$lte:state.refundedMinor}}]}]}
 if(state.status!=='refunded')filter.paymentStatus={$ne:'refunded'}
 // Don't let an older check clear a newly observed pending refund.
 filter.paymentRevision=order.paymentRevision??{$exists:false}
 const values={refundPending:!!state.pendingIds?.length,pendingRefundIds:state.pendingIds||[],gatewayPaymentId:state.paymentId,paymentStatus:state.status,refundedMinor:state.refundedMinor,paidAt:order.paidAt||new Date(),...(state.status==='refunded'?{refundedAt:order.refundedAt||new Date()}:{})}
 const changed=await StoreOrder.findOneAndUpdate(filter,{$set:values,$inc:{paymentRevision:1}},{returnDocument:'after'}).lean()
 if(changed)return changed
 const latest=await orderFor(scope,{_id:order._id})
 if(!latest||latest.gatewayPaymentId!==state.paymentId||latest.refundedMinor<state.refundedMinor||
    (latest.refundedMinor===state.refundedMinor&&Boolean(latest.refundPending)!==Boolean(values.refundPending)))
  throw Error('Settlement changed. Check again.')
 return latest
}
const webhookScope=scope=>({workspaceId:scope.workspaceId,businessId:String(scope.businessId)+':webhook'})
export function validWebhookSignature(body,signature,secret){
 if(!Buffer.isBuffer(body)||!(/^[a-f0-9]{64}$/i.test(signature||'')))return false
 return timingSafeEqual(createHmac('sha256',secret).update(body).digest(),Buffer.from(signature,'hex'))
}
export async function receiveStoreWebhook(req,res){
 if(!reference.safeParse(req.params.hook).success)return res.sendStatus(404)
 const connection=await StorePaymentConnection.findOne({webhookId:req.params.hook}).select('+webhookSecret +encryptedSecret').lean()
 if(!connection?.webhookSecret)return res.sendStatus(404)
 const scope={workspaceId:connection.workspaceId,businessId:connection.businessId}
 let payload
 try{
  const secret=openMerchantSecret(connection.webhookSecret,webhookScope(scope))
  if(!validWebhookSignature(req.body,req.get('X-Razorpay-Signature'),secret))return res.sendStatus(401)
  payload=JSON.parse(req.body.toString('utf8'))
 }catch{return res.sendStatus(400)}
 if(!['payment.captured','order.paid','refund.processed','refund.created','refund.failed'].includes(payload.event))return res.sendStatus(204)
 const gid=payload.payload?.payment?.entity?.order_id||payload.payload?.order?.entity?.id
 const refundEvent=payload.event.startsWith('refund.')
 const refund=refundEvent?payload.payload?.refund?.entity:null
 const pid=refund?.payment_id
 if(refundEvent&&(!gatewayPayment.safeParse(pid).success||
    typeof refund?.id!=='string'||!/^rfnd_[A-Za-z0-9]{1,100}$/.test(refund.id)))return res.sendStatus(400)
 const query=gatewayOrder.safeParse(gid).success?{gatewayOrderId:gid}:refund?{gatewayPaymentId:pid}:null
 if(!query)return res.sendStatus(204)
 try{
  let order=await orderFor(scope,query)
  if(!order&&refund&&!gid)order=await orderFor(scope,{gatewayOrderId:await refundOrderId(connection,scope,pid)})
  if(!order||order.paymentMode!==connection.mode||order.merchantKeyId!==connection.keyId)return res.sendStatus(204)
  const state=await reconcileMerchantOrder(connection,scope,order,refund?.id,payload.event)
  if(!state)return res.sendStatus(503)
  if(refund&&state.paymentId!==pid)return res.sendStatus(409)
  const updated=await persistPayment(scope,order,state)
  if(refund&&payload.event!=='refund.created'&&state.pendingIds?.includes(refund.id))return res.sendStatus(503)
  if(updated&&['paid','refunded'].includes(updated.paymentStatus))await StorePaymentConnection.updateOne({_id:connection._id,mode:connection.mode,keyId:connection.keyId,webhookId:connection.webhookId},{$set:{webhookVerifiedAt:new Date()}})
  return res.sendStatus(204)
 }catch{return res.sendStatus(502)}
}
export function registerStorePaymentRoutes(router,{visible,publicStore,storeAllowed,roles,rateLimit}){
 const limit=rateLimit({windowMs:60000,limit:12,standardHeaders:'draft-7',legacyHeaders:false})
 const parseRef=z.object({reference}).strict()
 router.post('/public/:slug/payment/start',limit,visible,publicStore,async(req,res)=>{
  const parsed=parseRef.safeParse(req.body)
  if(!parsed.success)return res.sendStatus(400)
  const scope=req.storeScope
  const order=await orderFor(scope,{...parsed.data,...await buyerOrderFilter(req,res)})
  if(!order)return res.sendStatus(404)
  const connection=await connectionFor(scope,order.paymentMode)
  if(!connection)return res.sendStatus(404)
  if(order.status==='cancelled')return res.status(409).json({message:'This order was cancelled.'})
  if(order.paymentMode==='test'&&(!testCheckoutEnabled()||storeMode(req.listing.live.website)==='enquiry'))return res.status(503).json({message:'Test checkout is disabled.'})
  if(order.paymentMode==='live'&&!onlineMethodAllowed({website:req.listing.live.website,connection}))return res.status(503).json({message:'Online checkout is disabled. Contact the business about your order.'})
  if(order.paymentStatus!=='unpaid')return res.json({data:publicOrder(order)})
  const cached=checkoutView(order,connection)
  if(cached)return res.json({data:publicOrder(order),checkout:cached})
  // Lock before contacting the provider. Never blindly create a second gateway order after an ambiguous response.
  const claimed=await StoreOrder.findOneAndUpdate({...scope,_id:order._id,testOrder:order.testOrder===true,paymentMode:order.paymentMode,status:{$ne:'cancelled'},paymentStatus:'unpaid',paymentAttempt:{$exists:false},gatewayOrderId:{$exists:false}},{$set:{paymentAttempt:'creating',merchantKeyId:connection.keyId}},{returnDocument:'after'}).lean()
  if(!claimed)return res.status(409).json({message:'Payment setup already started. Check payment status or ask the merchant to review this reference.'})
  try{
   const checkout=await createMerchantOrder(connection,scope,claimed)
   const ready=await StoreOrder.findOneAndUpdate({...scope,_id:order._id,paymentAttempt:'creating',merchantKeyId:connection.keyId},{$set:{paymentAttempt:'ready',gatewayOrderId:checkout.gatewayOrderId}},{returnDocument:'after'}).lean()
   if(!ready)throw Error('Payment setup changed')
   return res.json({data:publicOrder(ready),checkout})
  }catch{
   await StoreOrder.updateOne({...scope,_id:order._id,paymentAttempt:'creating'},{$set:{paymentAttempt:'review'}})
   return res.status(502).json({message:'Payment setup could not be confirmed. Do not create another payment for this reference; contact the merchant.'})
  }
 })
 router.post('/public/:slug/payment/verify',limit,visible,publicStore,async(req,res)=>{
  const parsed=z.object({reference,gatewayOrderId:gatewayOrder,paymentId:gatewayPayment,signature:z.string().regex(/^[a-f0-9]{64}$/i)}).strict().safeParse(req.body)
  if(!parsed.success)return res.sendStatus(400)
  const scope=req.storeScope
  const order=await orderFor(scope,{reference:parsed.data.reference,...await buyerOrderFilter(req,res)})
  if(!order)return res.sendStatus(404)
  try{
   const state=await verifyMerchantPayment(await connectionFor(scope,order.paymentMode),scope,order,parsed.data)
   if(!state)return res.sendStatus(409)
   const updated=await persistPayment(scope,order,state)
   return res.json({data:publicOrder(updated)})
  }catch{return res.status(422).json({message:'Payment not confirmed yet. Check status before attempting another payment.'})}
 })
 router.post('/public/:slug/payment/status',limit,visible,publicStore,async(req,res)=>{
  const parsed=parseRef.safeParse(req.body)
  if(!parsed.success)return res.sendStatus(400)
  const scope=req.storeScope
  const order=await orderFor(scope,{...parsed.data,...await buyerOrderFilter(req,res)})
  if(!order)return res.sendStatus(404)
  if(!order.gatewayOrderId)return res.json({data:publicOrder(order)})
  try{
   const state=await reconcileMerchantOrder(await connectionFor(scope,order.paymentMode),scope,order)
   return res.json({data:publicOrder(await persistPayment(scope,order,state))})
  }catch{return res.status(502).json({message:'Unable to check payment. Try again later.'})}
 })
 router.post('/manage/:id/orders/:orderId/reconcile',roles('owner'),limit,async(req,res)=>{
  if(!mongoose.isObjectIdOrHexString(req.params.orderId))return res.sendStatus(404)
  const order=await orderFor(req.pageScope,{_id:req.params.orderId})
  if(!order?.gatewayOrderId)return res.status(409).json({message:'No confirmed gateway order ID. Review this reference in your own Razorpay dashboard.'})
  try{
   const state=await reconcileMerchantOrder(await connectionFor(req.pageScope,order.paymentMode),req.pageScope,order)
   return res.json({data:publicOrder(await persistPayment(req.pageScope,order,state))})
  }catch{return res.status(502).json({message:'Merchant reconciliation failed.'})}
 })
 router.post('/manage/:id/payment-webhook',roles('owner'),storeAllowed,limit,async(req,res)=>{
  const parsed=z.object({mode:z.enum(['test','live']),secret:z.string().min(24).max(200)}).strict().safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'Use a webhook secret of at least 24 characters.'})
  const scope=req.pageScope
  if(parsed.data.mode==='live'&&!liveCheckoutEnabled())return res.status(503).json({message:'Live merchant setup is disabled.'})
  let encrypted
  try{encrypted=sealMerchantSecret(parsed.data.secret,webhookScope(scope))}catch{return res.status(503).json({message:'Merchant encryption is not configured.'})}
  const updated=await StorePaymentConnection.findOneAndUpdate({...scope,mode:parsed.data.mode,webhookId:{$exists:false}},{$set:{webhookId:randomBytes(16).toString('hex'),webhookSecret:encrypted}},{returnDocument:'after'}).select('webhookId').lean()
  if(!updated)return res.status(409).json({message:'Connect a merchant for this mode first, or use the existing webhook. Secret rotation is not available yet.'})
  res.json({data:{webhookId:updated.webhookId}})
 })
}
