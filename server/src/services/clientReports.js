import {studioData,preparedDecision,updateStudio} from './agencyStudio.js'
import {buildEdition} from './agencyEvidence.js'
import mongoose from 'mongoose'
import {z} from 'zod'
import {rateLimit} from 'express-rate-limit'
import PlatformAudit from '../models/PlatformAudit.js'
import Business from '../models/Business.js'
import User from '../models/user.js'
import {dashboardLocked} from './dashboardAccess.js'
import Workspace from '../models/workspace.js'
import {hasTool} from '../config/entitlements.js'
import {enrolled} from '../config/merchantPilot.js'
import {reportId,digest,summaries} from './reportData.js'
import {deskOnly} from './outcomeDesk.js'
import {agencyEnabled,studioEnabled,decision,shareCommand,receipt,shareProof,grant} from './agencyReview.js'

// One current sign-off per property. Never send a portfolio, actor identity,
// contacts, prompts or competitor names in the client export.
const Report=mongoose.model('ClientSignoff',new mongoose.Schema({
  _id:String,workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
  revision:Number,digest:String,snapshot:mongoose.Schema.Types.Mixed,
  state:{type:String,enum:['ready','withdrawn']},actor:mongoose.Schema.Types.ObjectId,
  proof:{type:String,index:true,sparse:true},expires:Date,
},{timestamps:true}))
const revoke=decision.extend({action:z.literal('revoke')}).strict()
const command=decision.extend({action:z.enum(['approve','withdraw','export'])}).strict()
const fields='workspaceId name aliases city category'
const audit=(session,actor,workspace,businessId,action,revision,hash)=>
  PlatformAudit.create([{workspace,actor,action:'client_report_'+action,
    reason:'Single business report decision',after:{businessId,revision,digest:hash}}],{session})

function chooseWindow(req,res,next){
  if(req.query.days===undefined)return next()
  if(!agencyEnabled(req.workspaceId))return res.sendStatus(404)
  if(!['7','28'].includes(req.query.days))return res.sendStatus(400)
  req.reviewDays=Number(req.query.days)
  next()
}
export function clientReports(router,paid){
  const path='/client-reports'
  router.post('/client-studio/:businessId',deskOnly,paid,updateStudio)
  router.get(path,deskOnly,paid,chooseWindow,async(req,res)=>{
    const workspaceId=req.workspaceId
    const items=await Business.find({workspaceId,isActive:true}).sort({_id:1}).limit(101).select(fields).lean()
    const limited=items.length>100
    if(limited)items.pop()
    const [rows,saved]=await Promise.all([summaries(req.workspace,items,req.reviewDays),
      Report.find({workspaceId,businessId:{$in:items.map(b=>b._id)}}).select('businessId revision digest state expires').lean()])
    const studio=await studioData(req,items,saved)
    res.json({limited,...(studio?{studio}:{}),items:rows.map((snapshot,i)=>{
      const id=items[i]._id
      const report=saved.find(r=>String(r.businessId)===String(id))
      const hash=digest(snapshot,reportId(workspaceId,id))
      return {id,snapshot,digest:hash,revision:report?.revision||0,
        ...(req.reviewDays&&report?.state==='ready'?{signed:true,expires:report.expires||null}:{}),
        ready:report?.state==='ready'&&report.digest===hash}
    })})
  })
  router.post(path+'/:businessId',deskOnly,paid,chooseWindow,async(req,res)=>{
    const parsed=(req.reviewDays&&req.body?.action==='revoke'?revoke:req.reviewDays&&req.body?.action==='share'?shareCommand:command).safeParse(req.body)
    if(!parsed.success||!mongoose.isObjectIdOrHexString(req.params.businessId))return res.sendStatus(400)
    const {action,revision,digest:expected,email}=parsed.data
    if(action!=='export'&&req.workspaceRole!=='owner')return res.sendStatus(403)
    const {workspaceId}=req
    const businessId=new mongoose.Types.ObjectId(req.params.businessId)
    const _id=reportId(workspaceId,businessId)
    const result=await mongoose.connection.transaction(async session=>{
      const b=await Business.findOne({workspaceId,_id:businessId,isActive:true}).select(fields).session(session).lean()
      if(!b)return null
      const saved=await Report.findById(_id).session(session).lean()
      if((saved?.revision||0)!==revision)return null
      // A signed report may have rolled out of the live window. Its owner can
      // still revoke the exact revision without re-signing changed numbers.
      if(action==='revoke'){
        if(saved?.state!=='ready'||!saved.proof||saved.digest!==expected||saved.snapshot?.days!==req.reviewDays)return null
        await Report.updateOne({_id},{$inc:{revision:1},$unset:{proof:1,expires:1}},{session})
        await audit(session,req.user._id,workspaceId,businessId,action,revision,saved.digest)
        return {success:true}
      }
      if(action==='withdraw'&&req.reviewDays){
        if(saved?.state!=='ready')return null
        await Report.updateOne({_id},{$set:{state:'withdrawn'},$inc:{revision:1},$unset:{proof:1,expires:1}},{session})
        await audit(session,req.user._id,workspaceId,businessId,action,revision,saved.digest)
        return {success:true}
      }
      const snapshot=req.query.prepared==='1'
        ?await preparedDecision(req,b,session)
        :(await summaries(req.workspace,[b],req.reviewDays,session))[0]
      if(!snapshot||digest(snapshot,_id)!==expected)return null
      const ready=saved?.state==='ready'&&saved.digest===expected
      if((action==='approve')===ready)return null
      let result={success:true}
      if(action==='export'){
        await Report.updateOne({_id},{$currentDate:{updatedAt:true}},{session,timestamps:false})
        result={report:snapshot}
      }else if(action==='share'){
        if(String(saved.actor)!==String(req.user._id))return null
        const {key,proof,expires}=grant(email)
        await Report.updateOne({_id},{$set:{proof,expires},$inc:{revision:1}},{session})
        result={key,expires}
      }else{
        await Report.updateOne({_id},{$set:{workspaceId,businessId,revision:revision+1,actor:req.user._id,
          digest:expected,snapshot,state:action==='approve'?'ready':'withdrawn'},$unset:{proof:1,expires:1}},{upsert:true,session})
      }
      await audit(session,req.user._id,workspaceId,businessId,action,revision,expected)
      return result
    }).catch(e=>{if(e.code===11000)return null;throw e})
    if(!result)return res.sendStatus(409)
    res.json(result)
  })
}

// This is not a workspace invitation. A signed-in recipient presents a
// rotatable link secret plus their independently verified email.
// The issuer's IDs, raw email and URL are never returned or logged.
export const receiptLimit=rateLimit({windowMs:60000,limit:15})
export async function openClientReport(req,res){
  res.set('Cache-Control','no-store')
  const input=receipt.safeParse(req.body)
  if(!input.success||!req.user.emailVerified||!req.user.email)return res.sendStatus(404)
  const proof=shareProof(input.data.key,req.user.email)
  const result=await mongoose.connection.transaction(async session=>{
    const saved=await Report.findOne({proof,state:'ready',expires:{$gt:new Date()}}).session(session).lean()
    if(!saved)return null
    const {_id,workspaceId,businessId,snapshot,revision,expires}=saved
    if(!agencyEnabled(workspaceId)||!enrolled(workspaceId,process.env.OUTCOME_DESK_WORKSPACES))return null
    const workspace=await Workspace.findById(workspaceId).session(session).lean()
    if(!hasTool(workspace,'portfolio'))return null
    const signer=await User.findOne({_id:saved.actor,status:'active',memberships:{$elemMatch:{
      workspace:workspaceId,role:'owner',status:'active'}}}).select('memberships').session(session).lean()
    const membership=signer?.memberships.find(m=>String(m.workspace)===String(workspaceId))
    if(!membership||dashboardLocked(membership.advancedDashboard))return null
    const b=await Business.findOne({workspaceId,_id:businessId,isActive:true}).select(fields).session(session).lean()
    if(!b||![7,28].includes(snapshot.days))return null
    // Rebuild the original approved window even after UTC midnight. Refuse
    // drift. Never substitute today's figures for the signed snapshot.
    const end=Date.parse(snapshot.through+'T00:00:00Z')+86400000
    if(snapshot.brand&&!studioEnabled(workspaceId))return null
    const current=snapshot.brand
      ?await buildEdition(workspace,b,snapshot.days,snapshot.brand,end,session)
      :(await summaries(workspace,[b],snapshot.days,session,end))[0]
    if(digest(current,_id)!==saved.digest||+expires<=Date.now())return null
    // Serialize with revocation, rotation and approval in the same document.
    const write=await Report.updateOne({_id,proof,revision,state:'ready'},{$currentDate:{updatedAt:true}},{session,timestamps:false})
    if(!write.matchedCount)return null
    await audit(session,req.user._id,workspaceId,businessId,'view',revision,saved.digest)
    return {report:current,expires}
  })
  if(!result)return res.sendStatus(404)
  res.json(result)
}
