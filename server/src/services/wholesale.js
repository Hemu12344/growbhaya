import mongoose from 'mongoose'
import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import StoreProduct from '../models/StoreProduct.js'

export const wholesaleEnabled=id=>enrolled(id,process.env.WHOLESALE_QUOTE_WORKSPACES)
const count=z.number().int().min(1).max(1000000)
const terms=z.object({
 key:z.string().uuid(),buyer:z.string().trim().min(1).max(64).regex(/^[\p{L}\p{M}\d .&-]+$/u),
 productId:z.string().regex(/^[a-f\d]{24}$/),units:count,minimum:count,packs:count,
 packMinor:z.number().int().min(1).max(100000000)
}).strict().refine(x=>x.packs>=x.minimum&&x.units*x.packs<=1000000&&x.packs*x.packMinor<=10000000000)
const schema=new mongoose.Schema({
 workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
 author:mongoose.Schema.Types.ObjectId,key:String,product:String,sku:String,productId:String,
 buyer:String,units:Number,minimum:Number,packs:Number,packMinor:Number,totalMinor:Number,quantity:Number
},{timestamps:true})
schema.index({workspaceId:1,businessId:1,key:1},{unique:true})
const Quote=mongoose.model('WholesaleQuote',schema)
const fields='buyer product sku productId units minimum packs packMinor totalMinor quantity createdAt'
export function registerWholesale(router,storeAllowed){
 const url='/manage/:id/wholesale'
 const gate=(req,res,next)=>wholesaleEnabled(req.workspaceId)?next():res.sendStatus(404)
 router.get(url,storeAllowed,gate,async(req,res)=>{
  res.json({quotes:await Quote.find(req.pageScope).select(fields).sort({_id:-1}).limit(30).lean()})
 })
 router.post(url,storeAllowed,gate,async(req,res)=>{
  const parsed=terms.safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'Check minimum packs, quantity and price.'})
  const x=parsed.data
  const product=await StoreProduct.findOne({...req.pageScope,_id:x.productId}).select('sku name').lean()
  if(!product)return res.sendStatus(404)
  const filter={...req.pageScope,key:x.key}
  const snapshot={...x,author:req.user._id,product:product.name,sku:product.sku,quantity:x.packs*x.units,totalMinor:x.packMinor*x.packs}
  try{await Quote.updateOne(filter,{$setOnInsert:snapshot},{upsert:true})}
  catch(e){if(e.code!==11000)throw e}
  const row=await Quote.findOne(filter).select(fields).lean()
  if(!row||Object.keys(x).some(k=>k!=='key'&&row[k]!==x[k]))return res.sendStatus(409)
  res.json({quote:row})
 })
}
