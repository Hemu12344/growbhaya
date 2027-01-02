import {newTerms} from '../services/verifiedTrial.js'
import {enrollSignup,SignupCheckError} from '../services/registrationChecks.js'
import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {OAuth2Client} from 'google-auth-library'
import User from '../models/user.js'
import {ownerMembership,registrationFields} from '../config/guidedRegistration.js'
import Workspace from '../models/workspace.js'
import {createToken} from './auth.controller.js'
import {issueMfaChallenge} from '../services/mfaSession.js'

const Challenge = mongoose.model('GoogleChallenge',new mongoose.Schema({
  _id:String, expires:{type:Date,expires:0,required:true}
}))
const google = new OAuth2Client()
const clientId = () => process.env.GOOGLE_CLIENT_ID?.trim()
class GoogleFailure extends Error {}
const failure = (status,message,code) => Object.assign(new GoogleFailure(message),{status,code})

export async function googleChallenge(req,res){
  res.set('Cache-Control','no-store')
  const id=clientId()
  if(!id)return res.json({enabled:false})
  const nonce=randomBytes(32).toString('hex')
  await Challenge.create({_id:nonce,expires:new Date(Date.now()+600000)})
  res.json({enabled:true,clientId:id,nonce})
}

export async function verifyIdentity(credential,audience,verifier=google){
  if(!audience)throw failure(503,'Google sign-in is not configured.')
  try{
    if(typeof credential!=='string'||credential.length>12000)throw Error()
    const ticket=await verifier.verifyIdToken({idToken:credential,audience})
    const p=ticket.getPayload()
    if(!p || !['accounts.google.com','https://accounts.google.com'].includes(p.iss)
      ||p.aud!==audience||!Number.isFinite(p.exp)||p.exp<=Date.now()/1000
      ||typeof p.sub!=='string'||!p.sub||p.sub.length>255
      ||typeof p.nonce!=='string'||!(/^[a-f0-9]{64}$/).test(p.nonce)
      ||p.email_verified!==true||typeof p.email!=='string'||p.email.length>254
      ||!(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).test(p.email))throw Error()
    const email=p.email.toLowerCase()
    const name=typeof p.name==='string'?p.name.trim().slice(0,87):''
    return {email,subject:p.sub,nonce:p.nonce,name:name.length>=2?name:'Business owner',
      authoritative:email.endsWith('@gmail.com')||Boolean(p.hd)}
  }catch{
    throw failure(401,'Google verification failed. Try again or sign in with email.')
  }
}

export async function decideAccount(identity,user,register,password){
  if(!user){
    if(!register)throw failure(404,'No account found. Choose Create account to get started.')
    if(!identity.authoritative)throw failure(403,'Register with email first, then connect Google using your password.')
    return 'create'
  }
  if(user.status!=='active'||user.email!==identity.email)
    throw failure(403,'This account is unavailable. Contact your workspace owner.')
  if(user.googleSubject===identity.subject)return 'login'
  if(user.googleSubject)throw failure(409,'Another Google account is already connected.')
  if(!password)throw failure(409,'Confirm your existing Growbhaya password for '+identity.email+' to connect Google.','CONFIRM_LINK')
  if(typeof password!=='string'||Buffer.byteLength(password)>72||!await user.comparePassword(password))
    throw failure(401,'Incorrect Growbhaya password.','CONFIRM_LINK')
  return 'link'
}

export const googleSession=register=>async(req,res)=>{
  res.set('Cache-Control','no-store')
  try{
    const identity=await verifyIdentity(req.body?.credential,clientId())
    const {email,subject,nonce,name}=identity
    const challenge=()=>({_id:nonce,expires:{$gt:new Date()}})
    const expired=()=>failure(401,'Google sign-in expired. Try again.')
    if(!await Challenge.exists(challenge()))throw expired()
    const found=await User.findOne({$or:[{googleSubject:subject},{email}]}).select('+googleSubject +password')
    const action=await decideAccount(identity,found,register,req.body?.password)
    const result=await mongoose.connection.transaction(async session=>{
      if(!await Challenge.findOneAndDelete(challenge(),{session}))throw expired()
      if(action==='create'){
        const signup=registrationFields(req.body?.signup)
        if(!signup)throw failure(400,'Choose an available registration option.')
        const workspace=new Workspace({...newTerms(),...signup,name:name+"'s Workspace"})
        const user=new User({name,email,googleSubject:subject,emailVerified:true,
          password:randomBytes(36).toString('hex'),lastLoginAt:new Date(),
          memberships:[ownerMembership(workspace)]})
        workspace.owner=user._id
        await enrollSignup(req,user,workspace,session)
        await workspace.save({session})
        await user.save({session})
        return {token:createToken(user,workspace._id),
          ...(workspace.guidedStart?{user:{id:user._id},workspace:{id:workspace._id,guidedStart:workspace.guidedStart}}:{})}
      }
      const filter={_id:found._id,email,status:'active',googleSubject:subject}
      if(action==='link')Object.assign(filter,{googleSubject:{$exists:false},password:found.password})
      const user=await User.findOne(filter).session(session)
      if(!user)throw failure(409,'Account changed. Sign in again.')
      const ids=user.memberships.filter(m=>m.status==='active').map(m=>m.workspace)
      const available=await Workspace.find({_id:{$in:ids},status:'active'}).select('_id').session(session)
      const id=ids.find(id=>available.some(w=>String(w._id)===String(id)))
      if(!id)throw failure(403,'No active workspace access found.')
      if(user.mfaEnabled)return issueMfaChallenge(user,id,{session,linkSubject:action==='link'?subject:undefined})
      const updated=await User.findOneAndUpdate({...filter,mfaEnabled:{$ne:true}},{$set:{googleSubject:subject,lastLoginAt:new Date()}},{returnDocument:'after',session})
      if(!updated)throw failure(409,'Account changed. Sign in again.')
      return {token:createToken(updated,id)}
    })
    res.status(action==='create'?201:200).json({data:{...result,created:action==='create'}})
  }catch(e){
    if(e.code===11000)return res.status(409).json({message:'Account already exists. Please sign in.'})
    if(e instanceof GoogleFailure||e instanceof SignupCheckError)
      return res.status(e.status).json({message:e.message,code:e.code})
    res.status(500).json({message:'Could not complete Google sign-in. Try again.'})
  }
}

