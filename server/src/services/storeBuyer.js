import {walletFor} from './storeWallet.js'
import {StorePricing,completedOrders,rewardsFor} from './storePricing.js'
import mongoose from 'mongoose'
import {createHash, createHmac, randomBytes, randomInt} from 'node:crypto'
import {z} from 'zod'
import {getTransporter} from '../utils/emailService.js'
import StoreOrder from '../models/StoreOrder.js'

const schema = new mongoose.Schema({
  workspaceId: {type:mongoose.Schema.Types.ObjectId,required:true},
  businessId: {type:mongoose.Schema.Types.ObjectId,required:true},
  walletRevision:Number,
  email: {type:String,required:true},
  address: {type:String,default:''},
  sessionHash: String, sessionExpires: Date,
  codeHash: String, challenge: String, attempts: Number, sentAt: Date, expiresAt: Date,
  verifiedAt: Date, purgeAt: {type:Date,expires:0}
})
schema.index({workspaceId:1,businessId:1,email:1},{unique:true})
export const Buyer=mongoose.model('StoreBuyer',schema)
const email=z.email().max(254).transform(value=>value.toLowerCase())
const hash=value=>createHash('sha256').update(value).digest('hex')
const digest=(challenge,code)=>createHmac('sha256',process.env.JWT_SECRET).update('buyer:'+challenge+':'+code).digest('hex')

export async function currentBuyer(req){
  const token=req.get('X-Store-Session')
  if(!token||!/^[a-f0-9]{64}$/.test(token))return null
  return Buyer.findOne({...req.storeScope,sessionHash:hash(token),sessionExpires:{$gt:new Date()}}).select('email address').lean()
}

// Apply this to the order query (never the payment connection or the webhook).
// Guest orders keep the original random reference and tracking checks. A
// linked order also requires the matching unexpired session in this store.
export async function buyerOrderFilter(req,res){
  res.set('Cache-Control','private, no-store')
  const buyer=await currentBuyer(req)
  return {buyerId:buyer?{$in:[null,buyer._id]}:null}
}

export function registerBuyerRoutes(router,{visible,publicStore,rateLimit}){
  const base='/public/:slug/buyer'
  router.use(base,(_req,res,next)=>{res.set('Cache-Control','private, no-store');next()})
  const sendLimit=rateLimit({windowMs:900000,limit:6})
  const verifyLimit=rateLimit({windowMs:900000,limit:20})
  router.post(base+'/code',sendLimit,visible,publicStore,async(req,res)=>{
    const input=z.object({email,consent:z.literal(true)}).strict().safeParse(req.body)
    if(!input.success)return res.status(400).json({message:'Enter your email and agree to save your order history.'})
    const key={...req.storeScope,email:input.data.email}
    const now=Date.now(),challenge=randomBytes(20).toString('hex')
    const code=String(randomInt(1000000)).padStart(6,'0')
    try{
      await Buyer.findOneAndUpdate({...key,$or:[{sentAt:{$exists:false}},{sentAt:{$lt:new Date(now-60000)}}]},
        {$set:{challenge,codeHash:digest(challenge,code),sentAt:new Date(now),attempts:0,expiresAt:new Date(now+600000)},
          $setOnInsert:{purgeAt:new Date(now+86400000)}},{upsert:true})
    }catch(error){
      if(error.code===11000)return res.status(429).json({message:'Wait one minute before requesting another code.'})
      throw error
    }
    try{
      await getTransporter().sendMail({from:process.env.MAIL_FROM,to:{address:key.email,name:''},
        subject:'Your store sign-in code',text:'Your sign-in code for '+req.listing.live.name+' is '+code+'. It expires in 10 minutes. Do not share it.'})
    }catch{
      await Buyer.updateOne({...key,challenge},{$unset:{codeHash:1}})
      return res.status(503).json({message:'Email unavailable. Try again later or continue as a guest.'})
    }
    res.json({challenge})
  })
  router.post(base+'/verify',verifyLimit,visible,publicStore,async(req,res)=>{
    const input=z.object({email,challenge:z.string().regex(/^[a-f0-9]{40}$/),code:z.string().regex(/^\d{6}$/)}).strict().safeParse(req.body)
    if(!input.success)return res.sendStatus(400)
    const {email:address,challenge,code}=input.data
    const key={...req.storeScope,email:address,challenge,expiresAt:{$gt:new Date()},attempts:{$lt:5}}
    const token=randomBytes(32).toString('hex')
    const buyer=await Buyer.findOneAndUpdate({...key,codeHash:digest(challenge,code)},
      {$set:{sessionHash:hash(token),sessionExpires:new Date(Date.now()+86400000),verifiedAt:new Date()},
       $unset:{codeHash:1,challenge:1,purgeAt:1}})
    if(!buyer){
      await Buyer.updateOne(key,{$inc:{attempts:1}})
      return res.status(400).json({message:'Invalid or expired code. Check your email or request another code.'})
    }
    res.json({token})
  })
  router.use(base,visible,publicStore,async(req,res,next)=>{
    req.buyer=await currentBuyer(req)
    if(!req.buyer)return res.status(403).json({message:'Please sign in again.'})
    next()
  })
  router.get(base,async(req,res)=>{
    const orders=await StoreOrder.find({...req.storeScope,buyerId:req.buyer._id,testOrder:{$ne:true}})
      .sort({createdAt:-1}).limit(50).select('reference status totalMinor createdAt items.productId items.quantity items.name items.variantLabel').lean()
    const pricing=await StorePricing.findOne(req.storeScope).select('coupons').lean()
    const coupons=pricing?.coupons||[]
    const completed=coupons.some(c=>c.minOrders&&c.active)?await completedOrders(req.storeScope,req.buyer):0
    res.json({wallet:await walletFor(req.storeScope,req.buyer),rewards:rewardsFor(coupons,completed),email:req.buyer.email,address:req.buyer.address||'',orders})
  })
  router.put(base+'/address',async(req,res)=>{
    const parsed=z.string().trim().max(500).safeParse(req.body?.address)
    if(!parsed.success)return res.sendStatus(400)
    await Buyer.updateOne({_id:req.buyer._id,...req.storeScope},{$set:{address:parsed.data}})
    res.json({address:parsed.data})
  })
  router.post(base+'/logout',async(req,res)=>{
    await Buyer.updateOne({_id:req.buyer._id,...req.storeScope,sessionHash:hash(req.get('X-Store-Session'))},{$unset:{sessionHash:1,sessionExpires:1}})
    res.sendStatus(204)
  })
}
