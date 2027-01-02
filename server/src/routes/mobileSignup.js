import {newTerms} from '../services/verifiedTrial.js'
import {reserve} from '../services/deliveryBudget.js'
import auth from '../middleware/requireAuth.js'
import {enrollment,issueProof,linkPhone,SignupCheckError,transport,verificationStep} from '../services/registrationChecks.js'
import {phoneChannel,deliverPhone} from '../services/phoneDelivery.js'
import {Router} from 'express'
import {createHmac,randomInt,randomUUID} from 'node:crypto'
import mongoose from 'mongoose'
import {z} from 'zod'
import {mobilePilot} from '../config/mobileSignup.js'
import User from '../models/user.js'
import Workspace from '../models/workspace.js'
import Audit from '../models/PlatformAudit.js'
import {createToken} from '../controllers/auth.controller.js'
import {issueMfaChallenge} from '../services/mfaSession.js'

// One challenge slot per mobile across sign-in and sign-up. TTL is housekeeping,
// never the expiry check. No plaintext OTP, mobile or provider payload in Mongo.
const slotSchema=new mongoose.Schema({
  _id:String, challenge:{type:String,index:true}, digest:String, purpose:String, delivery:String, tries:Number,
  sent:Date, expires:Date, discardAt:{type:Date,expires:0}, delivered:Boolean,
})
export const MobileChallenge=mongoose.model('MobileChallenge',slotSchema)
const Owner=mongoose.model('MobileOwner',new mongoose.Schema({
  _id:String, user:{type:mongoose.Schema.Types.ObjectId,required:true},
  workspace:{type:mongoose.Schema.Types.ObjectId,required:true},
}))
const locale=z.enum(['hi','en','hinglish'])
const request=z.object({phone:z.string().regex(/^[6-9][0-9]{9}$/),language:locale,delivery:z.enum(['sms','whatsapp']).optional(),consent:z.literal(true)}).strict()
const answer=z.object({challenge:z.uuid(),code:z.string().regex(/^[0-9]{6}$/)}).strict()

// A public request cannot select a
// gateway, destination country, delivery bypass, price or verification result.
const tag=(...values)=>createHmac('sha256',process.env.MOBILE_OTP_SECRET)
  .update(JSON.stringify(values)).digest('hex')
const failure=(res,status,code)=>res.status(status).json({code})
const unavailable=res=>failure(res,503,'MOBILE_UNAVAILABLE')
const invalid=res=>failure(res,400,'MOBILE_INVALID')

async function start(req,res,purpose,scope) {
  const parsed=request.safeParse(req.body)
  if(!parsed.success)return invalid(res)
  if(!scope&&parsed.data.delivery)return invalid(res)
  if(scope){
    scope=phoneChannel(req,parsed.data.delivery)
    if(!scope)return unavailable(res)
  }
  const {phone,language}=parsed.data
  const destination='+91'+phone
  const ref=tag('mobile',destination)
  const now=Date.now(),day=Math.floor(now/86400000)
  const challenge=randomUUID(),code=String(randomInt(1000000)).padStart(6,'0')
  try {
    await mongoose.connection.transaction(async session=>{
      await MobileChallenge.updateOne({_id:ref,sent:{$lte:new Date(now-60000)}},{$set:{
        challenge,purpose,delivery:scope?.channel,digest:tag('otp',challenge,purpose,code),tries:0,delivered:false,
        sent:new Date(now),expires:new Date(now+300000),discardAt:new Date(now+600000),
      }},{upsert:true,session})
      await reserve(ref,5,day,session)
      await reserve(scope?.channel==='whatsapp'?'otp-whatsapp':'total',scope?.limit||50,day,session)
    })
  } catch(e) {
    if(e.code!==11000&&e.message!=='MOBILE_LIMIT')throw e
    const wait=e.code===11000?60:Math.ceil(((day+1)*86400000-now)/1000)
    res.set('Retry-After',String(wait))
    return failure(res,429,'MOBILE_LIMIT')
  }
  try {
    if(scope)await deliverPhone(req,{destination,language,code},scope.channel)
    else await req.app.locals.sendPilotCode({destination,language,code})
  } catch { return unavailable(res) }
  const sent=await MobileChallenge.updateOne({_id:ref,challenge},{$set:{delivered:true}})
  if(!sent.modifiedCount)return unavailable(res)
  res.json({challenge,wait:60})
}

async function finish(req,res,purpose,complete) {
  const parsed=answer.safeParse(req.body)
  if(!parsed.success)return invalid(res)
  const {challenge,code}=parsed.data
  const identity={challenge,purpose,delivered:true,expires:{$gt:new Date()}}
  const result=await mongoose.connection.transaction(async session=>{
    const slot=await MobileChallenge.findOneAndUpdate({...identity,tries:{$lt:5}},
      {$inc:{tries:1}},{returnDocument:'after',session})
    if(!slot||complete&&!phoneChannel(req,slot.delivery))return null
    const consumed=await MobileChallenge.updateOne({...identity,_id:slot._id,digest:tag('otp',challenge,purpose,code)},
      {$set:{delivered:false},$unset:{digest:1}},{session})
    if(!consumed.modifiedCount)return null

    if(complete)return complete(req,session,slot._id)
    const mapping=await Owner.findById(slot._id).session(session)
    let user,workspace
    if(mapping) {
      user=await User.findOne({_id:mapping.user,phoneVerifiedAt:{$type:'date'},platformRole:'user',status:'active',
        memberships:{$elemMatch:{workspace:mapping.workspace,status:'active',role:'owner'}}}).session(session)
      workspace=await Workspace.findOne({_id:mapping.workspace,mobileLocal:true,owner:mapping.user,status:'active'}).session(session)
      if(!user||!workspace)return null
      if(user.mfaEnabled)return issueMfaChallenge(user,workspace._id,{session})
    } else {
      if(purpose!=='register')return {missing:true}
      workspace=new Workspace({...newTerms(),name:'Growbhaya',mobileLocal:true})
      // Existing e-mail addresses and their unique index remain untouched.
      // A non-address identifier cannot be registered or recovered via e-mail.
      const id=new mongoose.Types.ObjectId()
      user=new User({_id:id,name:'Owner',email:'mobile:'+id,password:randomUUID()+randomUUID(),
        phoneVerifiedAt:new Date(),memberships:[{workspace:workspace._id,role:'owner',status:'active',
          advancedDashboard:{status:'locked',revision:0,changedAt:new Date()}}]})
      workspace.owner=id
      await workspace.save({session})
      await user.save({session})
      await Owner.create([{_id:slot._id,user:id,workspace:workspace._id}],{session})
    }
    await Audit.create([{actor:user._id,workspace:workspace._id,action:mapping?'mobile_login':'mobile_signup',
      reason:'Owner verified mobile possession'}],{session})
    return {token:createToken(user,workspace._id),created:!mapping}
  })
  if(!result)return invalid(res)
  if(result.missing)return failure(res,409,'MOBILE_SIGNUP_REQUIRED')
  return res.json({data:result})
}

async function completeMember(req,session,mobileRef){
  const user=await User.findOneAndUpdate({_id:req.user._id,status:'active',
    tokenVersion:req.user.tokenVersion,signupMobileAt:null,signupEmailAt:{$type:'date'},
    memberships:{$elemMatch:{workspace:req.workspaceId,status:'active'}}},
    {$set:{dualVerification:true,signupMobileAt:new Date()},$inc:{tokenVersion:1}},
    {session,returnDocument:'after'})
  if(!user)return null
  await linkPhone(mobileRef,user,session)
  await Audit.create([{workspace:req.workspaceId,actor:user._id,action:'signup_mobile_verified',
    reason:'Verified after email confirmation'}],{session})
  return {token:createToken(user,req.workspaceId,{mfaVerified:req.mfaVerified,authTime:req.authTime})}
}

const mobile=Router()
mobile.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()})
for(const kind of ['first','member']){
  const member=kind==='member'
  for(const action of ['send','verify']){
    mobile.post('/'+kind+'/'+action,...(member?[auth]:[]),async(req,res)=>{
      if(member?verificationStep(req.user)!=='phone':!enrollment())return res.sendStatus(404)
      const scope=transport(req)
      if(!scope)return unavailable(res)
      const purpose=member?tag('member',scope.host,String(req.user._id),String(req.workspaceId),req.user.tokenVersion)
        :tag('first',scope.host)
      if(action==='send')return start(req,res,purpose,scope)
      return finish(req,res,purpose,member?completeMember:issueProof)
    })
  }
}

mobile.use((req,res,next)=>{
  if(enrollment())return res.sendStatus(404)
  if(!mobilePilot()||typeof req.app.locals.sendPilotCode!=='function')return res.sendStatus(404)
  next()
})
mobile.get('/ready',(_req,res)=>res.json({available:true}))
for(const purpose of ['register','login']){
  mobile.post('/'+purpose+'/send',(req,res)=>start(req,res,purpose))
  mobile.post('/'+purpose+'/verify',(req,res)=>finish(req,res,purpose))
}
mobile.use((error,_req,res,_next)=>error instanceof SignupCheckError?
  failure(res,error.status,error.code):unavailable(res))
export default mobile
