import {createHash,randomBytes} from 'node:crypto'
import mongoose from 'mongoose'
import Audit from '../models/PlatformAudit.js'
import {LoginMobile} from './loginIdentity.js'
import {phoneChannel} from './phoneDelivery.js'

// A first mobile challenge proves possession only. It never issues a session.
// The receipt is consumed in the same transaction as the new local account.
const Proof=mongoose.model('SignupMobileProof',new mongoose.Schema({
  _id:String,host:String,mobileRef:String,expires:{type:Date,expires:0},checked:Date,
}))
const digest=value=>createHash('sha256').update(value).digest('hex')
export const enrollment=(env=process.env)=>['new','all'].includes(env.OTP_ENROLLMENT)

export function verificationStep(user,env=process.env){
  if(user.phoneVerifiedAt)return null // isolated historical mobile pilot
  const dual=user.dualVerification||(env.OTP_ENROLLMENT==='all'&&user.platformRole==='user')
  if(!user.emailVerified||((user.signupEmailRequired||dual)&&!user.signupEmailAt))return 'email'
  return dual&&!user.signupMobileAt?'phone':null
}

export function transport(req){
  return phoneChannel(req,'whatsapp')||phoneChannel(req)
}

export async function issueProof(req,session,mobileRef){
  const proof=randomBytes(32).toString('hex')
  await Proof.create([{_id:digest(proof),mobileRef,host:transport(req).host,checked:new Date(),
    expires:new Date(Date.now()+600000)}],{session})
  return {proof}
}

export class SignupCheckError extends Error {
  constructor(status,code){
    super('Please restart verification.')
    this.status=status
    this.code=code
  }
}

export async function linkPhone(ref,user,session){
  if(!ref||process.env.LOGIN_MOBILE_ENABLED!=='true')return
  const owner=await LoginMobile.findById(ref).session(session)
  if(owner){
    if(!owner.user.equals(user._id))throw new SignupCheckError(409,'PHONE_IN_USE')
    return
  }
  try{
    await LoginMobile.create([{_id:ref,user:user._id}],{session})
  }catch(error){
    if(error.code===11000)throw new SignupCheckError(409,'PHONE_IN_USE')
    throw error
  }
}

export async function enrollSignup(req,user,workspace,session){
  // Google identity and an invitation do not replace a Growbhaya inbox code.
  if(process.env.SIGNUP_EMAIL_OTP!=='false')user.signupEmailRequired=true
  if(!enrollment())return
  const scope=transport(req)
  if(!scope)throw new SignupCheckError(503,'SMS_UNAVAILABLE')
  user.dualVerification=true
  // New invited members of a local workspace take the email-first path.
  if(workspace.guidedStart!=='local'||String(workspace.owner)!==String(user._id))return
  // Optional local inbox-first entry uses the same restricted member flow
  // as professional signup. No workspace tools until BOTH proofs exist.
  if(req.body.verifyPhoneAfterEmail===true&&req.body.mobileProof===undefined&&phoneChannel(req,'whatsapp')){
    user.signupEmailRequired=true
    return
  }
  const proof=req.body.mobileProof
  if(typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof))throw new SignupCheckError(400,'PHONE_PROOF_REQUIRED')
  const receipt=await Proof.findOneAndDelete({_id:digest(proof),host:scope.host,expires:{$gt:new Date()}},{session})
  if(!receipt)throw new SignupCheckError(400,'PHONE_PROOF_REQUIRED')
  await linkPhone(receipt.mobileRef,user,session)
  user.signupMobileAt=receipt.checked
  await Audit.create([{actor:user._id,workspace:workspace._id,action:'signup_mobile_verified',
    reason:'Verified before local account creation'}],{session})
}
