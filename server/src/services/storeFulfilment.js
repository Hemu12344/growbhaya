import {createHash} from 'node:crypto'
import mongoose from 'mongoose'
import {z} from 'zod'
import StoreOrder from '../models/StoreOrder.js'
import StoreProduct from '../models/StoreProduct.js'
import {recordStock} from './inventoryLedger.js'

export const paymentTotals = {
 paidMinor: {$sum:{$cond:[{$eq:['$paymentStatus','paid']},{$subtract:['$totalMinor',{$ifNull:['$refundedMinor',0]}]},0]}},
 unpaidMinor: {$sum:{$cond:[{$and:[{$eq:['$paymentStatus','unpaid']},{$ne:['$status','cancelled']}]},'$totalMinor',0]}},
 refundedMinor: {$sum:{$ifNull:['$refundedMinor',0]}},
 courierDueMinor: {$sum:{$cond:[{$in:['$remittance',['pending','discrepancy']]},'$totalMinor',0]}}
}

export const options = {joinRewards:z.boolean().optional(),pointsUsed:z.number().int().min(0).max(1000000).optional(),cash:z.boolean().optional(),slot:z.string().trim().max(60).optional()}
export function validateChoice({cash,slot,fulfillmentMethod:method,onlinePayment,testOrder},pricing,total) {
 if(cash && (!['pickup','delivery'].includes(method)||!pricing?.cash?.[method]||
  (method==='delivery'&&!pricing.delivery?.enabled)||onlinePayment||testOrder||!total))throw Error('STORE_METHOD')
 if(slot&&(method!=='delivery'||!pricing?.slots?.includes(slot)))throw Error('STORE_METHOD')
}

const amount=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
const line=z.string().trim().min(1).max(100)
const key=z.uuid()
export const trackingURL=z.string().trim().max(500).refine(value=>{
 const link=URL.parse(value)
 return link?.protocol==='https:'&&!link.username&&!link.password
})
const actionInput=z.discriminatedUnion('action',[
 z.object({key,action:z.literal('courier'),carrier:line,awb:line,url:trackingURL}).strict(),
 z.object({key,action:z.literal('assign'),assignedTo:line}).strict(),
 z.object({key,action:z.literal('collect'),amountMinor:amount}).strict(),
 z.object({key,action:z.literal('settle'),amountMinor:amount,feeMinor:amount,reference:line}).strict(),
 z.object({key,action:z.literal('refund'),amountMinor:amount.positive(),reference:line,reason:line}).strict(),
 z.object({key,action:z.literal('rto'),reason:line,restock:z.boolean()}).strict()
])

const fingerprint=input=>createHash('sha256').update(JSON.stringify(input)).digest('hex')
export function applyAction(order, input, actor, now=new Date()){
 const {action,key,amountMinor,feeMinor,reference,reason}=input
 const check=ok=>{if(!ok)throw Error('INVALID_ACTION')}
 check(!order.testOrder&&order.paymentMode!=='test')
 const delivery=order.fulfillmentMethod==='delivery'
 const pickup=order.fulfillmentMethod==='pickup'
 const confirmed=order.status==='confirmed'
 const courier=!!order.shipment?.awb
 if(action==='courier'||action==='assign'){
  check(!order.refundPending&&confirmed&&delivery&&order.deliveryProgress==='preparing'&&!order.shipment)
  check(order.paymentMode!=='live'||(order.paymentStatus==='paid'&&!order.refundedMinor))
  order.shipment=action==='courier'?{carrier:input.carrier,awb:input.awb,url:input.url}:{assignedTo:input.assignedTo}
 }else if(action==='collect'){
  check(confirmed&&order.cash&&!order.paymentMode&&order.paymentStatus==='unpaid'&&amountMinor===order.totalMinor)
  check((delivery&&order.deliveryProgress==='outForDelivery')||(pickup&&order.deliveryProgress==='ready'))
  order.status='fulfilled'
  order.fulfilledAt=now
  order.paymentStatus='paid'
  order.paidAt=now
  if(courier)order.remittance='pending'
 }else if(action==='settle'){
  check(order.cash&&courier&&['pending','discrepancy'].includes(order.remittance))
  order.remittance=amountMinor+feeMinor===order.totalMinor?'settled':'discrepancy'
 }else if(action==='refund'){
  check(order.cash&&order.status==='fulfilled'&&order.paymentStatus==='paid'&&order.returnRequest?.status==='received')
  check(!order.returnRequest.exchange&&!order.refundedMinor&&amountMinor===(order.returnRequest.refundMinor??order.totalMinor))
  order.refundedMinor=amountMinor
  order.paymentStatus=amountMinor===order.totalMinor?'refunded':'paid'
  order.refundedAt=now
 }else if(action==='rto'){
  check(order.cash&&confirmed&&delivery&&order.paymentStatus==='unpaid'&&['dispatched','outForDelivery'].includes(order.deliveryProgress))
  order.status='cancelled'
 }
 order.operations??=[]
 order.operations.push({key,action,actor,at:now,amountMinor,feeMinor,reference,reason,restock:input.restock,fingerprint:fingerprint(input)})
}

export function registerFulfilment(router, storeAllowed,roles){
 router.post('/manage/:id/orders/:orderId/operations',storeAllowed,async(req,res,next)=>{
  const result=actionInput.safeParse(req.body)
  if(!result.success||!mongoose.isObjectIdOrHexString(req.params.orderId))return res.status(400).json({message:'Check the reference, amounts and HTTPS tracking link.'})
  req.operation=result.data
  if(['settle','refund'].includes(result.data.action))return roles('owner')(req,res,next)
  next()
 },async(req,res)=>{
  const input=req.operation
  try{
   const data=await mongoose.connection.transaction(async session=>{
    const order=await StoreOrder.findOne({...req.pageScope,_id:req.params.orderId}).session(session)
    if(!order)return null
    const replay=order.operations?.find(x=>x.key===input.key)
    if(replay){
     if(replay.fingerprint!==fingerprint(input))throw Error('INVALID_ACTION')
     return order
    }
    applyAction(order,input,req.user._id)
    if(input.action==='rto'&&input.restock){
     for(const item of order.items){
      const product=await StoreProduct.findOneAndUpdate({...req.pageScope,_id:item.productId,stock:{$lte:1000000-item.quantity}},{$inc:{stock:item.quantity}},{session,returnDocument:'after'})
      if(!product)throw Error('INVALID_ACTION')
      await recordStock(product,'Return',item.quantity,session,req.user._id)
     }
    }
    return order.save({session})
   })
   if(!data)return res.sendStatus(404)
   res.json({data})
  }catch(e){
   if(e.message==='INVALID_ACTION')return res.status(409).json({message:'Check order progress, amount and payment status. Refresh before retrying.'})
   throw e
  }
 })
}
