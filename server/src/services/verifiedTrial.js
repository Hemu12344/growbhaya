import mongoose from 'mongoose'
import Workspace from '../models/workspace.js'
import Audit from '../models/PlatformAudit.js'
import {verificationStep} from './registrationChecks.js'

const Grant=mongoose.model('VerifiedTrialGrant',new mongoose.Schema({
 _id:mongoose.Schema.Types.ObjectId,workspace:mongoose.Schema.Types.ObjectId,activatedAt:Date
}))
export const newTrialDays=(env=process.env)=>env.VERIFIED_TRIAL_V2==='true'?14:30
// Opt in during account creation only. Never infer trial terms from plan or creation date.
export function newTerms(env=process.env){
 return newTrialDays(env)===14?{trialVersion:'verified-v2',trialStartsAt:null,trialEndsAt:null}:{}
}
export const trialDates=start=>({trialStartsAt:start,trialEndsAt:new Date(start.getTime()+14*86400000)})
export async function activateTrial(w,user,role,now=new Date()){
 if(w.trialVersion!=='verified-v2'||w.trialStartsAt||w.trialEndsAt||w.plan!=='trial'||w.status!=='active'||
 role!=='owner'||String(w.owner)!==String(user._id)||verificationStep(user))return w
 const pending={_id:w._id,owner:user._id,plan:'trial',trialVersion:'verified-v2',status:'active',trialStartsAt:null,trialEndsAt:null}
 await mongoose.connection.transaction(async session=>{
  const dates=trialDates(now)
  const result=await Workspace.updateOne(pending,{$set:dates},{session})
  if(!result.modifiedCount)return
  // Unique account grant and workspace start are committed or rolled back together.
  await Grant.create([{_id:user._id,workspace:w._id,activatedAt:now}],{session})
  await Audit.create([{actor:user._id,workspace:w._id,action:'verified_trial_started',reason:'First verified owner access',after:dates}],{session})
 })
 return Workspace.findOne({_id:w._id,status:'active',owner:user._id}).orFail()
}
