import {createHmac,randomInt,randomUUID} from 'node:crypto'
import {Router} from 'express'
import mongoose from 'mongoose'
import {z} from 'zod'
import {createToken} from '../controllers/auth.controller.js'
import Audit from '../models/PlatformAudit.js'
import User from '../models/user.js'
import {reserve} from '../services/deliveryBudget.js'
import {deliverPhone,phoneChannel} from '../services/phoneDelivery.js'
import {activeWorkspace,LoginMobile,loginMethods,mobileAccount,mobileKey} from '../services/loginIdentity.js'
import {issueMfaChallenge,versionFilter} from '../services/mfaSession.js'
import {verificationStep} from '../services/registrationChecks.js'
import {getTransporter} from '../utils/emailService.js'

// Login codes are never accepted by the verification or recovery endpoints.
// Nothing in a public request supplies the account, workspace or delivery result.
export const LoginCode=mongoose.model('LoginCode',new mongoose.Schema({
  _id:String,challenge:{type:String,index:true},user:mongoose.Schema.Types.ObjectId,
  version:Number,digest:String,channel:String,delivery:String,origin:String,sent:Date,expires:{type:Date,expires:0},
  tries:Number,delivered:Boolean,
}))
const mac=(...parts)=>createHmac('sha256',process.env.JWT_SECRET)
  .update(JSON.stringify(['login-v1',...parts])).digest('hex')
const phone=/^[6-9][0-9]{9}$/
const sendSchema=z.object({identifier:z.string().trim().max(254).toLowerCase().refine(
  id=>phone.test(id)||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(id)),
  delivery:z.enum(['sms','whatsapp']).optional(),language:z.enum(['hi','hinglish','en']),consent:z.literal(true)}).strict()
const verifySchema=z.object({challenge:z.uuid(),code:z.string().regex(/^\d{6}$/)}).strict()
const invalid=res=>res.status(400).json({code:'INVALID_LOGIN_CODE'})
const unavailable=res=>res.status(503).json({code:'LOGIN_UNAVAILABLE'})
const origin=req=>req.headers.origin||''
const eligible={status:'active',platformRole:'user',emailVerified:true,phoneVerifiedAt:null}

async function sendMail(email,code,language){
  const [subject,text]=language==='hi'?
    ['Growbhaya लॉग इन कोड','लॉग इन कोड '+code+' है। यह 5 मिनट तक मान्य है। इसे किसी को न बताएँ।']:
    language==='hinglish'?['Growbhaya login OTP','Aapka login OTP '+code+' hai. Ye 5 minute tak valid hai. Kisi ko na batayein.']:
    ['Your Growbhaya sign-in code','Your sign-in code is '+code+'. It expires in 5 minutes. Never share this code.']
  await getTransporter().sendMail({from:process.env.MAIL_FROM,to:{name:'',address:email},subject,text})
}

const loginCode=Router()
loginCode.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()})
loginCode.post('/send',async(req,res)=>{
  const input=sendSchema.safeParse(req.body)
  if(!input.success)return invalid(res)
  const {identifier,language}=input.data
  const mobile=phone.test(identifier),channel=mobile?'mobile':'emailCode'
  if(!mobile&&input.data.delivery)return invalid(res)
  const transport=mobile?phoneChannel(req,input.data.delivery):null
  if(!loginMethods(req)[channel]||(mobile&&!transport))return unavailable(res)
  const challenge=randomUUID()
  // Missing, ineligible and cooling-down accounts all receive the same response.
  const accepted=()=>res.json({challenge,wait:60})
  const match=mobile?await mobileAccount(identifier):{email:identifier}
  const user=match&&await User.findOne({...eligible,...match})
  if(!user||verificationStep(user)||!await activeWorkspace(user))return accepted()
  const now=Date.now(),day=Math.floor(now/86400000)
  const ref=mobile?mobileKey(identifier):mac('email',user.email)
  const code=String(randomInt(1000000)).padStart(6,'0')
  try{
    await mongoose.connection.transaction(async session=>{
      await LoginCode.updateOne({_id:ref,sent:{$lte:new Date(now-60000)}},{$set:{
        challenge,channel,delivery:transport?.channel,origin:origin(req),user:user._id,version:user.tokenVersion||0,
        sent:new Date(now),expires:new Date(now+300000),tries:0,delivered:false,
        digest:mac(challenge,channel,ref,code),
      }},{upsert:true,session})
      await reserve(ref,5,day,session)
      await reserve(mobile?(transport.channel==='whatsapp'?'otp-whatsapp':'total'):'login-email',transport?.limit||500,day,session)
    })
  }catch(error){
    if(error.code===11000||error.message==='MOBILE_LIMIT')return accepted()
    throw error
  }
  accepted()
  try{
    if(mobile)await deliverPhone(req,{destination:'+91'+identifier,language,code},transport.channel)
    else await sendMail(user.email,code,language)
    await LoginCode.updateOne({_id:ref,challenge},{$set:{delivered:true}})
  }catch{
    // Never record a provider response, a number, an address or the code.
    console.warn('Sign-in code delivery failed',channel)
  }
})

loginCode.post('/verify',async(req,res)=>{
  const input=verifySchema.safeParse(req.body)
  if(!input.success)return invalid(res)
  const {challenge,code}=input.data
  const methods=loginMethods(req)
  const result=await mongoose.connection.transaction(async session=>{
    const valid={challenge,origin:origin(req),delivered:true,expires:{$gt:new Date()}}
    const slot=await LoginCode.findOneAndUpdate({...valid,tries:{$lt:5}},{$inc:{tries:1}},
      {session,returnDocument:'after'})
    if(!slot||!methods[slot.channel]||slot.channel==='mobile'&&!phoneChannel(req,slot.delivery))return null
    const used=await LoginCode.updateOne({...valid,_id:slot._id,digest:mac(challenge,slot.channel,slot._id,code)},
      {$set:{delivered:false},$unset:{digest:1}},{session})
    if(!used.modifiedCount)return null
    const user=await User.findOne({...eligible,_id:slot.user,tokenVersion:versionFilter(slot.version)}).session(session)
    if(!user||verificationStep(user))return null
    if(slot.channel==='mobile'){
      const link=await LoginMobile.exists({_id:slot._id,user:user._id}).session(session)
      if(!link||!user.dualVerification||!user.signupMobileAt||!user.signupEmailAt)return null
    }else if(slot._id!==mac('email',user.email))return null
    const membership=await activeWorkspace(user,null,session)
    if(!membership)return null
    const workspace=membership.workspace
    await Audit.create([{actor:user._id,workspace,action:'login_code_verified',
      reason:slot.channel==='mobile'?(slot.delivery==='whatsapp'?'Verified WhatsApp sign-in code':'Verified mobile sign-in code'):'Verified inbox sign-in code'}],{session})
    if(user.mfaEnabled)return issueMfaChallenge(user,workspace,{session})
    await User.updateOne({_id:user._id},{$set:{lastLoginAt:new Date()}},{session})
    return {token:createToken(user,workspace)}
  })
  if(!result)return invalid(res)
  return res.json({data:result})
})
loginCode.use((_error,_req,res,_next)=>unavailable(res))
export default loginCode
