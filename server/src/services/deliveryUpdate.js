import mongoose from 'mongoose'
import {z} from 'zod'
import {rateLimit} from 'express-rate-limit'
import StoreOrder from '../models/StoreOrder.js'
import PlatformAudit from '../models/PlatformAudit.js'
import {deliveryUpdatesEnabled} from '../config/merchantPilot.js'

// Separate, short-lived record. Never attach coordinates to durable order history.
const schema=new mongoose.Schema({
  _id:mongoose.Schema.Types.ObjectId,
  workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
  courier:mongoose.Schema.Types.ObjectId,version:Number,refreshing:Boolean,area:{lat:Number,lng:Number},sharedAt:Date,arrivesAt:Date,expiresAt:Date,
},{versionKey:false})
schema.index({expiresAt:1},{expireAfterSeconds:0})
const Update=mongoose.model('DeliveryUpdate',schema)
const version=z.number().int().min(0).max(1000)
const coordinates=z.object({lat:z.number().min(-85).max(85),lng:z.number().min(-179.95).max(179.95)}).strict()
export const updateInput=z.discriminatedUnion('action',[
  z.object({action:z.literal('share'),version,approved:z.literal(true),minutes:z.number().int().min(5).max(180),
    area:coordinates.optional()}).strict(),
  z.object({action:z.literal('refresh'),version,approved:z.literal(true),area:coordinates}).strict(),
  z.object({action:z.literal('remove'),version,approved:z.literal(true)}).strict()
])
export function inTransit(o) {
  return o?.status==='confirmed' && !o.testOrder && o.paymentMode!=='test' &&
    o.fulfillmentMethod==='delivery' && ['dispatched','outForDelivery'].includes(o.deliveryProgress) &&
    !o.refundPending && !o.refundedMinor && o.paymentStatus!=='refunded' && (o.paymentMode!=='live'||o.paymentStatus==='paid')
}
export function checkpoint(input,now) {
  const round=n=>Math.round(n*100)/100
  const area=input.area?{lat:round(input.area.lat),lng:round(input.area.lng)}:undefined
  if(input.action==='refresh')return {area,sharedAt:now,refreshing:true,expiresAt:new Date(+now+90000)}
  return {sharedAt:now,arrivesAt:new Date(+now+input.minutes*60000),
    expiresAt:new Date(+now+Math.min(input.minutes+15,180)*60000),...(area?{area}:{})}
}
export async function buyerUpdate(order,scope) {
  if(!order.deliveryVersion||!deliveryUpdatesEnabled(scope.workspaceId)||!inTransit(order))return
  const row=await Update.findOne({...scope,_id:order._id,version:order.deliveryVersion,expiresAt:{$gt:new Date()}}).lean()
  if(!row||(row.refreshing&&!order.buyerId))return
  return {...(row.refreshing?{refreshing:true}:{}),sharedAt:row.sharedAt,arrivesAt:row.arrivesAt,expiresAt:row.expiresAt,area:row.area}
}
// Courier locations are single, rounded, short-lived updates. No coordinates in the audit log.
export async function removeCourierArea(scope,filter,session){
 const match={...scope,courier:{$exists:true},...filter}
 const ids=await Update.distinct('_id',match).session(session)
 if(!ids.length)return
 await Update.deleteMany(match,{session})
 await StoreOrder.updateMany({...scope,_id:{$in:ids}},{$unset:{deliverySharedUntil:1}},{session})
}
export async function shareCourierArea(scope,order,courier,area,expires,session){
 const filter={...scope,_id:order._id}
 if(!area){
  const result=await Update.deleteOne({...filter,courier},{session})
  if(!result.deletedCount)return false
  order.deliverySharedUntil=null
 }else{
  const now=new Date()
  const point=checkpoint({action:'refresh',area},now)
  point.expiresAt=new Date(Math.min(+point.expiresAt,+expires))
  if(point.expiresAt<=now)return false
  const current=await Update.findOne(filter).session(session).lean()
  if(current&&current.expiresAt>now&&!current.courier)return false
  await Update.replaceOne(filter,{...filter,...point,courier,version:(order.deliveryVersion||0)+1},{session,upsert:true})
  order.deliverySharedUntil=point.expiresAt
 }
 order.deliveryVersion=(order.deliveryVersion||0)+1
 return true
}
export function registerDeliveryUpdates(router,storeAllowed,roles) {
  router.post('/manage/:id/orders/:orderId/delivery-update',roles('owner'),storeAllowed,
    rateLimit({windowMs:60000,limit:30}),async(req,res)=>{
      const scope=req.pageScope
      if(!deliveryUpdatesEnabled(scope.workspaceId))return res.sendStatus(404)
      const parsed=updateInput.safeParse(req.body)
      if(!parsed.success||!mongoose.isObjectIdOrHexString(req.params.orderId))return res.sendStatus(400)
      const input=parsed.data
      const filter={...scope,_id:req.params.orderId}
      const recording=input.action!=='remove'
      const result=await mongoose.connection.transaction(async session=>{
        const order=await StoreOrder.findOne(filter).session(session).lean()
        if(!order)return 404
        if(input.action==='refresh'&&!order.buyerId)return 409
        if((order.deliveryVersion||0)!==input.version||!inTransit(order)||
           (recording&&input.version>=999))return 409
        // This write conflicts with a concurrent collection, cancellation or checkpoint.
        const update=recording?checkpoint(input,new Date()):null
        if(recording){
          await Update.replaceOne(filter,{...filter,version:input.version+1,...update},
            {upsert:true,session})
        }else{
          const removed=await Update.deleteOne(filter,{session})
          if(!removed.deletedCount)return 409
        }
        await StoreOrder.updateOne(filter,{$inc:{deliveryVersion:1},$set:{deliverySharedUntil:update?.expiresAt||null}},{session})
        await PlatformAudit.create([{actor:req.user._id,workspace:scope.workspaceId,
          action:recording?'delivery_update':'delivery_withdraw',reason:'Merchant delivery decision',
          after:{businessId:scope.businessId,orderId:order._id,version:input.version+1,includesArea:!!input.area}
        }],{session})
        return 200
      })
      if(result===409)return res.status(409).json({message:'Delivery changed. Refresh the order before trying again.'})
      if(result!==200)return res.sendStatus(result)
      res.json({data:{version:input.version+1}})
    })
}
