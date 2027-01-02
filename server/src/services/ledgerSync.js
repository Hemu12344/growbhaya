// Optional HTTPS connector. One immutable posting per order event. Export no personal data.
import {createHmac} from 'node:crypto'
import mongoose from 'mongoose'
import Business from '../models/Business.js'
import Workspace from '../models/workspace.js'
import StoreOrder from '../models/StoreOrder.js'
import {websiteTier} from './premiumWebsite.js'
import {settlement} from './orderBooks.js'

const oid=mongoose.Schema.Types.ObjectId
const schema=new mongoose.Schema({
 _id:String,workspaceId:oid,businessId:oid,order:oid,amount:Number,state:String,eventDate:Date,attempt:Number
},{timestamps:true})
schema.index({workspaceId:1,businessId:1,state:1,updatedAt:1})
export const Posting=mongoose.model('LedgerPosting',schema)
export const unresolved=()=>({$or:[{state:'review'},{state:'pending',updatedAt:{$lt:new Date(Date.now()-600000)}}]})
export function configured(scope,e=process.env){
 const endpoint=URL.parse(e.LEDGER_ENDPOINT||'')
 return e.LEDGER_APPROVED==='true'&&e.GROWBHAYA_PILOT_STAGING!=='true'&&
  String(scope.workspaceId)===e.LEDGER_WORKSPACE_ID&&String(scope.businessId)===e.LEDGER_BUSINESS_ID&&
  !!endpoint&&endpoint.protocol==='https:'&&!endpoint.port&&!endpoint.username&&!endpoint.password&&!endpoint.search&&!endpoint.hash&&
  /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(endpoint.hostname)&&endpoint.hostname===e.LEDGER_APPROVED_HOST&&
  !!e.LEDGER_SECRET&&e.LEDGER_SECRET.length>=32&&e.LEDGER_SECRET!==e.JWT_SECRET&&
  /^\d{4}-\d{2}-\d{2}$/.test(e.LEDGER_FROM||'')&&Number.isFinite(Date.parse(e.LEDGER_FROM))
}
export async function postEntry(body,http=fetch,e=process.env){
 if(!configured(body,e))throw Error('Accounting connector unavailable')
 const payload=JSON.stringify(body)
 const timestamp=String(Date.now())
 const signature=createHmac('sha256',e.LEDGER_SECRET).update(timestamp+'.'+payload).digest('hex')
 const result=await http(e.LEDGER_ENDPOINT,{method:'POST',body:payload,redirect:'error',signal:AbortSignal.timeout(6000),
  headers:{'Content-Type':'application/json','Idempotency-Key':body.key,'X-Posting-Time':timestamp,'X-Posting-Signature':signature}})
 if(!result.ok||(await result.json()).accepted!==body.key)throw Error('Posting not acknowledged')
}
export async function syncLedger(http=fetch,e=process.env){
 const {LEDGER_WORKSPACE_ID:workspaceId,LEDGER_BUSINESS_ID:businessId}=e
 const scope={workspaceId,businessId}
 if(!configured(scope,e)||!await Business.exists({_id:businessId,workspaceId,isActive:true})||
    websiteTier(await Workspace.findOne({_id:workspaceId,status:'active'}).lean())!=='advanced')return
 const cursor=StoreOrder.find({...scope,fulfilledAt:{$gte:new Date(e.LEDGER_FROM)},testOrder:{$ne:true},status:'fulfilled',
  paymentStatus:{$in:['paid','refunded']}}).select('testOrder fulfilledAt refundedAt refundedMinor cash paymentStatus paymentMode totalMinor status').lean().cursor()
 for await(const order of cursor){
  const entry=settlement(order)
  if(!entry)continue
  // Claim the sale first, then immutable deltas for each observed cumulative refund.
  // Concurrent workers use the same sequence key even when snapshots differ.
  const prefix='gb-'+entry.id+'-'
  const send=async(key,kind,amount,date)=>{
   const match={...scope,_id:key,order:order._id}
   let record=await Posting.findOne(match).lean()
   if(record){
    if(record.amount>amount||kind==='sale'&&record.amount!==amount)return 0
    if(record.state==='posted')return record.amount
    if(record.state!=='retry'||!record.eventDate)return 0
    record=await Posting.findOneAndUpdate({...match,state:'retry',updatedAt:record.updatedAt},
     {$set:{state:'pending'},$inc:{attempt:1}},{returnDocument:'after'}).lean()
    if(!record)return 0
   }else{
    if(!date)return 0
    try{
     record=await Posting.create({...match,amount,state:'pending',eventDate:date,attempt:1})
    }catch(e){if(e.code===11000)return 0;throw e}
   }
   const claim={...match,state:'pending',attempt:record.attempt}
   const delta=record.amount
   const journal=kind==='sale'?entry.journal.slice(0,2):entry.journal.slice(2).map(([account,d,c])=>[account,d?delta:0,c?delta:0])
   try{
    await postEntry({...scope,key,kind,date:record.eventDate,currency:'INR',unit:'paise',journal},http,e)
   }catch{
    await Posting.updateOne(claim,{$set:{state:'review'}})
    return 0
   }
   const ack=await Posting.updateOne(claim,{$set:{state:'posted'}})
   return ack.modifiedCount?delta:0
  }
  if(!await send(prefix+'sale','sale',entry.total,order.fulfilledAt))continue
  let remaining=entry.refund
  for(let i=1;remaining>0;i++){
   const key=prefix+'refund'+(i===1?'':'-'+i)
   const delta=await send(key,'refund',remaining,order.refundedAt)
   if(!delta)break
   remaining-=delta
  }
 }
}
