import {alertConsent} from '../services/orderAlerts.js'
import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import { rateLimit } from 'express-rate-limit'
import auth from '../middleware/requireAuth.js'
import roles from '../middleware/requireWorkspaceRole.js'
import { requireActivePlan } from '../middleware/requireEntitlement.js'
import Business from '../models/Business.js'
import Workspace from '../models/workspace.js'
import {pilotConfig,forBusiness,safeEqual,verifySignature,incomingTexts,canReply,verifyNumber,sendText} from '../services/whatsappPilot.js'

import {signupConfig,metaId,signupDiagnostic} from '../services/whatsappSignup.js'
import {businessConnection,senderConnection,beginSignup,completeSignup} from '../services/whatsappConnections.js'
import {WhatsAppConnection} from '../models/WhatsAppConnection.js'

const schema=new mongoose.Schema({
  workspaceId:{type:mongoose.Schema.Types.ObjectId,required:true},
  businessId:{type:mongoose.Schema.Types.ObjectId,required:true},
  binding:{type:String,required:true},peer:{type:String,required:true},
  direction:{type:String,enum:['in','out'],required:true},
  text:{type:String,required:true,maxlength:4096},
  occurredAt:{type:Date,required:true},
  providerId:String,requestId:String,
  status:{type:String,enum:['received','pending','accepted','unknown'],required:true},
},{timestamps:true})
schema.index({binding:1,providerId:1},{unique:true,partialFilterExpression:{providerId:{$type:'string'}}})
schema.index({binding:1,requestId:1},{unique:true,partialFilterExpression:{requestId:{$type:'string'}}})
schema.index({workspaceId:1,businessId:1,binding:1,occurredAt:-1})
schema.index({workspaceId:1,businessId:1,binding:1,peer:1,direction:1,occurredAt:-1})
export const WhatsAppMessage=mongoose.model('WhatsAppMessage',schema)
const scope=c=>({workspaceId:c.workspaceId,businessId:c.businessId,binding:c.binding})
const view=m=>({id:String(m._id),peer:m.peer,direction:m.direction,text:m.text,occurredAt:m.occurredAt,status:m.status})

export function verifyWebhook(req,res) {
 const config=pilotConfig()
 if(!config)return res.sendStatus(503)
 if(req.query['hub.mode']!=='subscribe'||!safeEqual(req.query['hub.verify_token'],config.verifyToken)||typeof req.query['hub.challenge']!=='string')return res.sendStatus(403)
 res.type('text/plain').send(req.query['hub.challenge'])
}
export async function receiveWebhook(req,res) {
 const config=pilotConfig()
 if(!config)return res.sendStatus(503)
 if(!verifySignature(req.body,req.get('x-hub-signature-256'),config.secret))return res.sendStatus(403)
 let payload
 try{payload=JSON.parse(req.body.toString('utf8'))}catch{return res.sendStatus(400)}
 // Resolve only signed, syntactically valid sender metadata; do not load every tenant token.
 const connections=[]
 if(payload?.object==='whatsapp_business_account' && Array.isArray(payload.entry)){
  const seen=new Set()
  for(const entry of payload.entry)for(const change of Array.isArray(entry?.changes)?entry.changes:[]){
   const waba=entry?.id, phone=change?.value?.metadata?.phone_number_id
   if(change?.field!=='messages'||!metaId(waba)||!metaId(phone)||seen.has(waba+':'+phone))continue
   seen.add(waba+':'+phone);const c=await senderConnection(config,waba,phone);if(c)connections.push(c)
  }
 }
 for(const {connection:c,providerId,peer,text,occurredAt} of incomingTexts(payload,{...config,connections})){
   const [business,workspace]=await Promise.all([Business.exists({_id:c.businessId,workspaceId:c.workspaceId,isActive:true}),Workspace.exists({_id:c.workspaceId,status:'active'})])
   if(!business||!workspace)continue
   if(await alertConsent(c,peer,text,occurredAt))continue
   try{
    await WhatsAppMessage.updateOne({...scope(c),providerId},{$setOnInsert:{...scope(c),providerId,peer,text,occurredAt,direction:'in',status:'received'}},{upsert:true})
   }catch(e){if(e.code!==11000)throw Error('Unable to store WhatsApp event.')}
 }
 res.sendStatus(200)
}

const router=Router()
router.use(auth,roles('owner','admin','agency_manager'))
router.use('/:business',async(req,res,next)=>{
 res.set('Cache-Control','no-store')
 const businessId=req.params.business
 if(!mongoose.isObjectIdOrHexString(businessId)||!await Business.exists({_id:businessId,workspaceId:req.workspaceId,isActive:true}))return res.sendStatus(404)
 req.waConfig=pilotConfig()
 req.waConnection=await businessConnection(req.waConfig,req.workspaceId,businessId)
 next()
})
router.get('/:business/status',async(req,res)=>{
 const c=req.waConnection
 const owner=['owner','admin'].includes(req.workspaceRole), signup=owner&&Boolean(req.waConfig&&signupConfig())
 const stored=owner&&await WhatsAppConnection.findOne({workspaceId:req.workspaceId,businessId:req.params.business}).select('status').lean()
 if(!c)return res.json({state:req.waConfig?(stored?'verification_failed':'not_connected'):'disabled',sending:false,signup:signup&&!stored,disconnect:stored?.status==='active'})
 try{
   const number=await verifyNumber(req.waConfig,c)
   res.json({state:'verified',...number,sending:req.waConfig.sending,disconnect:owner&&c.kind==='embedded'})
 }catch{res.json({state:'verification_failed',sending:false,disconnect:owner&&c.kind==='embedded'})}
})
const signupLimiter=rateLimit({windowMs:60000,limit:8})
const signupBody=z.object({state:z.string().regex(/^[a-f0-9]{64}$/),code:z.string().min(1).max(4096).regex(/^\S+$/),wabaId:z.string().regex(/^\d{5,30}$/),phoneNumberId:z.string().regex(/^\d{5,30}$/),pin:z.string().regex(/^\d{6}$/)}).strict()
router.post('/:business/signup/start',roles('owner','admin'),requireActivePlan,signupLimiter,async(req,res)=>{
 const config=signupConfig()
 if(!req.waConfig||!config)return res.status(503).json({message:'WhatsApp self-service onboarding is not enabled.'})
 if(req.waConnection||await WhatsAppConnection.exists({workspaceId:req.workspaceId,businessId:req.params.business}))return res.status(409).json({message:'Disconnect the existing connection first.'})
 const state=await beginSignup(req.workspaceId,req.params.business,req.user._id)
 res.json({state,appId:config.appId,configId:config.configId,version:config.version})
})
router.post('/:business/signup/complete',roles('owner','admin'),requireActivePlan,signupLimiter,async(req,res)=>{
 const config=signupConfig(), parsed=signupBody.safeParse(req.body)
 if(!req.waConfig||!config)return res.status(503).json({message:'WhatsApp self-service onboarding is not enabled.'})
 if(!parsed.success)return res.status(400).json({message:'Signup details were incomplete. Start again.'})
 try{const result=await completeSignup({pilot:req.waConfig,config,workspaceId:req.workspaceId,businessId:req.params.business,userId:req.user._id,...parsed.data});res.status(201).json(result)}
 catch(error){const diagnostic=signupDiagnostic(error);console.warn('[WhatsApp signup] stage='+diagnostic.stage+(diagnostic.providerCode?' providerCode='+diagnostic.providerCode:''));res.status(409).json(diagnostic)}
})
router.delete('/:business/connection',roles('owner','admin'),signupLimiter,async(req,res)=>{
 // Remove locally stored access only. WABA subscriptions can be shared by multiple numbers; never unsubscribe the whole WABA here.
 if(forBusiness(req.waConfig,req.workspaceId,req.params.business))return res.status(409).json({message:'The operator must remove this pilot connection.'})
 const deleted=await WhatsAppConnection.deleteOne({workspaceId:req.workspaceId,businessId:req.params.business,status:'active'})
 if(!deleted.deletedCount)return res.status(409).json({message:'No active connection was found. Contact support if setup is stuck.'})
 res.json({message:'Disconnected from Growbhaya. Remove app access in Meta Business Settings if you no longer want to authorise it. Existing message records are retained under the data-deletion process.'})
})
router.get('/:business/messages',async(req,res)=>{
 const c=req.waConnection
 if(!c)return res.json({items:[]})
 const messages=await WhatsAppMessage.find(scope(c)).sort({occurredAt:-1,_id:-1}).limit(200).lean()
 res.json({items:messages.map(view)})
})
const reply=z.object({inboundId:z.string().regex(/^[a-f0-9]{24}$/i),requestId:z.string().uuid(),text:z.string().trim().min(1).max(1000)}).strict()
router.post('/:business/reply',requireActivePlan,rateLimit({windowMs:60000,limit:12}),async(req,res)=>{
 const config=req.waConfig,c=req.waConnection
 if(!c||!config?.sending)return res.status(503).json({message:'WhatsApp pilot sending is not enabled.'})
 const parsed=reply.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Select an incoming message and enter a reply.'})
 const {inboundId,requestId,text}=parsed.data,key=scope(c)
 const existing=await WhatsAppMessage.findOne({...key,requestId}).lean()
 if(existing)return res.status(409).json({message:'This reply was already attempted. Refresh the inbox before sending again.',item:view(existing)})
 const inbound=await WhatsAppMessage.findOne({...key,_id:inboundId,direction:'in'}).lean()
 if(!inbound)return res.sendStatus(404)
 const latest=await WhatsAppMessage.findOne({...key,peer:inbound.peer,direction:'in'}).sort({occurredAt:-1}).lean()
 if(!latest||!canReply(latest.occurredAt))return res.status(409).json({message:'The 24-hour customer reply window has ended. An approved template would be required; templates are not supported in this pilot.'})
 try{const current=await businessConnection(config,req.workspaceId,req.params.business);if(!current||current.binding!==c.binding||current.connectionId!==c.connectionId)throw Error();await verifyNumber(config,current)}catch{return res.status(503).json({message:'Business number verification failed. Contact the operator.'})}
 if(!canReply(latest.occurredAt))return res.status(409).json({message:'Customer reply window has ended.'})
 let item
 try{item=await WhatsAppMessage.create({...key,peer:inbound.peer,text,requestId,direction:'out',occurredAt:new Date(),status:'pending'})}
 catch(e){if(e.code===11000)return res.status(409).json({message:'Reply already attempted. Refresh the inbox.'});throw e}
 try{
   const providerId=await sendText(config,c,inbound.peer,text)
   item.providerId=providerId;item.status='accepted';await item.save()
   res.status(201).json({item:view(item)})
 }catch{
   // A timeout can occur after Meta accepts a message. Never auto-retry.
   await WhatsAppMessage.updateOne({_id:item._id,...key},{$set:{status:'unknown'}})
   res.status(502).json({message:'Reply outcome unconfirmed. Check your business WhatsApp before attempting another reply.'})
 }
})
export default router
