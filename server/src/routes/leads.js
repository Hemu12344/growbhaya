import {createHash} from 'node:crypto'
import {Router} from 'express'
import mongoose from 'mongoose'
import {z} from 'zod'
import {requireActivePlan} from '../middleware/requireEntitlement.js'
const schema=new mongoose.Schema({
 workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
 name:String,phone:String,source:String,stage:String,nextDate:String,notes:String,
 campaign:String,label:String,revision:{type:Number,default:0}
},{timestamps:true})
schema.index({workspaceId:1,businessId:1,updatedAt:-1})
export const Lead=mongoose.model('Lead',schema)
const fields=z.object({
 name:z.string().trim().min(1).max(100),
 phone:z.string().trim().regex(/^(?:\+[1-9]\d{6,14})?$/),
 source:z.enum(['WhatsApp','Instagram','Google Business Profile','Offline','Website','Referral','Other']),
 stage:z.enum(['New','Contacted','Qualified','Won','Lost']),
 nextDate:z.string().refine(x=>!x||(/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x)),
 notes:z.string().trim().max(600),campaign:z.string().regex(/^(?:[a-f0-9]{24})?$/)
}).strict()
// Suppress by business and number across duplicate enquiries and subsequent lead removal.
const Suppression=mongoose.model('EnquirySuppression',new mongoose.Schema({
 _id:String,actor:mongoose.Schema.Types.ObjectId,at:Date
}))
const digest=(req,value)=>createHash('sha256').update([String(req.workspaceId),String(req.params.business).toLowerCase(),value].join('/')).digest('hex')
const scope=req=>({workspaceId:req.workspaceId,businessId:req.params.business})
export default function leads(Campaign){
 const router=Router({mergeParams:true})
 router.get('/',async(req,res)=>{
  const items=await Lead.find(scope(req)).sort({updatedAt:-1}).limit(501).lean()
  const rows=items.slice(0,500)
  const keys=rows.filter(x=>x.phone).map(x=>digest(req,x.phone))
  const blocked=new Set(keys.length?(await Suppression.find({_id:{$in:keys}}).select('_id').lean()).map(x=>x._id):[])
  res.json({items:rows.map(x=>({...x,blocked:!!x.phone&&blocked.has(digest(req,x.phone))})),limited:items.length>500})
 })
 router.post('/:id/contact',async(req,res)=>{
  if(!mongoose.isObjectIdOrHexString(req.params.id))return res.sendStatus(404)
  const parsed=z.object({action:z.enum(['stop','check']),revision:z.number().int().nonnegative()}).strict().safeParse(req.body)
  if(!parsed.success)return res.sendStatus(400)
  const item=await Lead.findOne({...scope(req),_id:req.params.id,revision:parsed.data.revision}).select('phone').lean()
  if(!item?.phone)return res.sendStatus(409)
  const _id=digest(req,item.phone)
  if(parsed.data.action==='stop'){
   await Suppression.updateOne({_id},{$setOnInsert:{actor:req.user._id,at:new Date()}},{upsert:true})
   return res.json({blocked:true})
  }
  res.set('Cache-Control','no-store').json({blocked:!!await Suppression.exists({_id})})
 })
 async function save(req,res){
  const id=req.params.id
  const validation=id?fields.extend({revision:z.number().int().nonnegative()}):fields.extend({requestKey:z.string().uuid().optional()})
  const parsed=validation.safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'Check your name, international phone number and date.'})
  const {revision,requestKey,...values}=parsed.data
  if(id&&!mongoose.isObjectIdOrHexString(id))return res.sendStatus(404)
  if(['Won','Lost'].includes(values.stage))values.nextDate=''
  values.label=''
  if(values.campaign){
   const parent=await Campaign.findOne({...scope(req),_id:values.campaign})
   if(!parent)return res.status(400).json({message:'Campaign unavailable. Choose another campaign or unlink it.'})
   values.label=parent.headline
   values.source=parent.source
  }
  async function view(row){
   return {...(row.toObject?.()||row),blocked:!!values.phone&&!!await Suppression.exists({_id:digest(req,values.phone)})}
  }
  if(!id){
   const _id=requestKey?digest(req,'lead/'+requestKey).slice(0,24):undefined
   try{
    const created=await Lead.create({...scope(req),...values,...(_id?{_id}:{})})
    return res.status(201).json(await view(created))
   }catch(error){
    if(!_id||error.code!==11000)throw error
    const previous=await Lead.findOne({...scope(req),_id}).lean()
    if(!previous||Object.keys(values).some(k=>values[k]!==previous[k]))return res.status(409).json({message:'This lead has changed. Reload to review it.'})
    return res.json(await view(previous))
   }
  }
  const updated=await Lead.findOneAndUpdate({...scope(req),_id:id,revision},{$set:values,$inc:{revision:1}},{returnDocument:'after'})
  if(!updated)return res.status(409).json({message:'Lead changed or removed. Reload before editing.'})
  res.json(await view(updated))
 }
 router.post('/',requireActivePlan,save)
 router.patch('/:id',requireActivePlan,save)
 router.delete('/:id',async(req,res)=>{
  if(!mongoose.isObjectIdOrHexString(req.params.id)||!/^\d+$/.test(req.query.revision||''))return res.sendStatus(400)
  const result=await Lead.deleteOne({...scope(req),_id:req.params.id,revision:Number(req.query.revision)})
  res.sendStatus(result.deletedCount?204:409)
 })
 return router
}
