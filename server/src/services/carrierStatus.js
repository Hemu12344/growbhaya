import mongoose from 'mongoose'
import {rateLimit} from 'express-rate-limit'
import StoreOrder from '../models/StoreOrder.js'

export function connected(scope,env=process.env){
 return !!env.SHIPROCKET_TOKEN&&String(scope.workspaceId)===env.SHIPROCKET_WORKSPACE_ID&&String(scope.businessId)===env.SHIPROCKET_BUSINESS_ID
}
export async function carrierStatus(awb,token,request=fetch){
 if(typeof awb!=='string'||!/^[a-zA-Z0-9_-]{3,80}$/.test(awb)||typeof token!=='string'||!/^\S+$/.test(token))throw Error('Invalid tracking request')
 const result=await request('https://apiv2.shiprocket.in/v1/external/courier/track/awb/'+awb,{
  headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(6000)
 })
 if(!result.ok)throw Error('Carrier unavailable')
 const data=(await result.json()).tracking_data
 if(!Array.isArray(data?.shipment_track)||data.error||
   (data.track_status!==undefined&&![1,'1'].includes(data.track_status)))throw Error('Tracking unavailable')
 const rows=data.shipment_track.filter(entry=>entry?.awb_code!=null&&String(entry.awb_code)===awb)
 const [row]=rows
 if(rows.length!==1||typeof row.current_status!=='string'||!row.current_status.trim())throw Error('No unique matching shipment')
 return row.current_status.trim().slice(0,100)
}
export function registerCarrier(router,allowed){
 router.post('/manage/:id/orders/:orderId/carrier-status',allowed,rateLimit({windowMs:60000,limit:15}),async(req,res)=>{
  if(!connected(req.pageScope)||!mongoose.isObjectIdOrHexString(req.params.orderId))return res.sendStatus(404)
  const order=await StoreOrder.findOne({...req.pageScope,_id:req.params.orderId,testOrder:{$ne:true}}).select('shipment').lean()
  if(!order?.shipment?.awb)return res.sendStatus(404)
  try{
   const status=await carrierStatus(order.shipment.awb,process.env.SHIPROCKET_TOKEN)
   res.json({status})
  }catch{res.status(502).json({message:'Unable to match this AWB. Check the courier portal.'})}
 })
}
