import {createHmac} from 'node:crypto'
import mongoose from 'mongoose'
import Workspace from '../models/workspace.js'
import {phoneOptions,phoneChannel} from './phoneDelivery.js'

// Only a completed registration proof may reserve a sign-in number. A phone
// listed in a public storefront, CRM or invoice is never an account identifier.
export const LoginMobile=mongoose.model('LoginMobile',new mongoose.Schema({
  _id:String,user:{type:mongoose.Schema.Types.ObjectId,required:true,unique:true},
}))
export const mobileKey=number=>createHmac('sha256',process.env.MOBILE_OTP_SECRET)
  .update(JSON.stringify(['mobile','+91'+number])).digest('hex')

export function loginMethods(req){
  const env=process.env
  const mail=(env.MAIL_PROVIDER||'smtp').trim().toLowerCase()
  const ready=mail==='brevo'?env.BREVO_API_KEY&&env.BREVO_SENDER_EMAIL:
    mail==='smtp'&&env.SMTP_HOST&&env.SMTP_PORT&&env.SMTP_USER&&env.SMTP_PASS
  const options=env.LOGIN_MOBILE_ENABLED==='true'&&phoneOptions(req)
  return {
    emailCode:Boolean(ready)&&env.LOGIN_EMAIL_OTP!=='false',
    mobile:env.LOGIN_MOBILE_ENABLED==='true'&&Boolean(options||phoneChannel(req)),
    ...(options||{}),
  }
}

export async function mobileAccount(phone,session=null){
  const record=await LoginMobile.findById(mobileKey(phone)).session(session).lean()
  if(!record)return null
  return {_id:record.user,platformRole:'user',emailVerified:true,
    signupEmailAt:{$type:'date'},signupMobileAt:{$type:'date'},dualVerification:true}
}

export async function activeWorkspace(user,requested,session=null){
  const active=user.memberships.filter(m=>m.status==='active')
  const available=await Workspace.find({_id:{$in:active.map(m=>m.workspace)},status:'active'}).select('_id').session(session).lean()
  const ids=new Set(available.map(w=>String(w._id)))
  return active.find(m=>ids.has(String(m.workspace))&&(!requested||String(m.workspace)===String(requested)))
}
