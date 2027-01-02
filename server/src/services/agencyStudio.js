import mongoose from 'mongoose'
import {z} from 'zod'
import {hasTool} from '../config/entitlements.js'
import {validPhoto} from '../controllers/profilePhoto.js'
import AgencyRoutine from '../models/AgencyRoutine.js'
import PlatformAudit from '../models/PlatformAudit.js'
import Business from '../models/Business.js'
import Workspace from '../models/workspace.js'
import User from '../models/user.js'
import Usage from '../models/GrowthMonitorUsage.js'
import {DAY,monitorPolicy,weekKey} from './monitoringPolicy.js'
import {dashboardLocked} from './dashboardAccess.js'
import {studioEnabled,reviewRange} from './agencyReview.js'
import {reportId,digest} from './reportData.js'
import {periodEvidence,buildEdition} from './agencyEvidence.js'

const reviewRoles=['agency_manager','admin']
const hex=z.string().regex(/^[0-9a-f]{24}$/)
const guard={revision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),approved:z.literal(true)}
export const studioInput=z.discriminatedUnion('action',[
  z.object({...guard,action:z.literal('prepare'),days:z.union([z.literal(7),z.literal(28)]),repeat:z.boolean(),
    theme:z.enum(['lagoon','indigo','wine']),useLogo:z.boolean(),reviewer:hex.nullable(),
    name:z.string().trim().min(2).max(80).regex(/^[\p{L}\p{M}\p{N} &.,'’()-]+$/u)
      .refine(n=>/\p{L}/u.test(n)&&!/(?:\d[ .-]*){8}/.test(n))}).strict(),
  z.object({...guard,action:z.literal('check'),digest:z.string().regex(/^[a-f0-9]{64}$/)}).strict(),
  z.object({...guard,action:z.literal('pause')}).strict(),
])
const scopeFor=(workspaceId,businessId)=>({_id:reportId(workspaceId,businessId),workspaceId,businessId})
const eligible=(u,w,roles)=>u?.memberships.some(m=>String(m.workspace)===String(w)&&m.status==='active'&&
  roles.includes(m.role)&&!dashboardLocked(m.advancedDashboard))
async function member(userId,workspaceId,roles,session){
  const user=await User.findOne({_id:userId,status:'active'}).select('memberships').session(session).lean()
  return eligible(user,workspaceId,roles)
}
const audit=(session,scope,actor,action,revision)=>PlatformAudit.create([{workspace:scope.workspaceId,actor,
  action:'agency_draft_'+action,reason:'Private client review',after:{businessId:scope.businessId,revision}}],{session})

// UTC midnight bounds the data. Start at 00:05 on the next 7- or 28-day boundary.
// If the service missed a cycle, create one recent edition, never a backlog.
export function nextEdition(now,days){
  return new Date(+reviewRange(days,now).end+days*DAY+300000)
}
async function reserve(workspace,now,session){
  const key={workspaceId:workspace._id,week:weekKey(now)}
  const limit=monitorPolicy(workspace.plan).reports
  await Usage.updateOne(key,{$setOnInsert:{...key,website:0,report:0}},{session,upsert:true})
  const result=await Usage.updateOne({...key,report:{$lt:limit}},{$inc:{report:1}},{session})
  return result.modifiedCount===1
}

export async function studioData(req,items,saved){
  const workspaceId=req.workspaceId
  if(!req.reviewDays||!studioEnabled(workspaceId))return null
  const ids=items.map(b=>b._id)
  const focus=items.find(b=>String(b._id)===req.query.focus)
  if(!focus)return null
  const scope=scopeFor(workspaceId,focus._id)
  const [row,queue,usage,people,evidence]=await Promise.all([
    AgencyRoutine.findOne(scope).lean(),
    AgencyRoutine.find({workspaceId,businessId:{$in:ids}}).select('businessId reviewer checkedAt digest days').lean(),
    Usage.findOne({workspaceId,week:weekKey()}).lean(),
    req.workspaceRole==='owner'?User.find({status:'active',memberships:{$elemMatch:{
      workspace:workspaceId,status:'active',role:{$in:reviewRoles}}}}).sort({name:1,_id:1}).limit(100).select('name memberships').lean():[],
    periodEvidence(focus,reviewRange(req.reviewDays),true),
  ])
  const sign=saved.find(r=>String(r.businessId)===String(focus._id))
  const pending=queue.filter(q=>q.reviewer&&!q.checkedAt&&String(q.reviewer)===String(req.user._id)).map(q=>q.businessId)
  return {
    // The board reflects the latest working copy per business, independent of focus.
    draftStates:Object.fromEntries(queue.map(q=>[q.businessId,saved.some(r=>
      String(r.businessId)===String(q.businessId)&&r.state==='ready'&&r.digest===q.digest)])),
    pending,evidence,used:usage?.report||0,limit:monitorPolicy(req.workspace.plan).reports,
    scheduler:process.env.GROVAYA_MONITORING_DISABLED!=='true',
    options:people.filter(u=>eligible(u,workspaceId,reviewRoles)).map(u=>({id:u._id,name:u.name})),
    logo:req.workspaceRole==='owner'&&validPhoto(req.workspace.brandPhoto)?req.workspace.brandPhoto:'',
    name:req.workspace.name,revision:row?.revision||0,
    ...(row?{status:row.status,nextAt:row.nextAt,preparedAt:row.preparedAt,enabled:row.enabled,
      reviewer:req.workspaceRole==='owner'?row.reviewer:undefined,checkRequired:Boolean(row.reviewer),
      mine:String(row.reviewer)===String(req.user._id),checkedAt:row.checkedAt,
      draft:{snapshot:row.snapshot,digest:row.digest,ready:sign?.state==='ready'&&row.digest===sign.digest}}:{}),
  }
}

export async function verifyEdition(row,workspace,business,session){
  if(!row?.snapshot||!studioEnabled(workspace._id))return null
  const end=Date.parse(row.snapshot.through+'T00:00:00Z')+DAY
  const current=await buildEdition(workspace,business,row.days,row.snapshot.brand,end,session)
  return digest(current,row._id)===row.digest?current:null
}
export async function preparedDecision(req,business,session){
  const scope=scopeFor(req.workspaceId,business._id)
  const row=await AgencyRoutine.findOne(scope).session(session).lean()
  if(!row||row.days!==req.reviewDays||!studioEnabled(req.workspaceId)||
    (row.reviewer&&(!row.checkedAt||!await member(row.reviewer,req.workspaceId,reviewRoles,session))))return null
  const current=await verifyEdition(row,req.workspace,business,session)
  if(!current)return null
  // Serialize with replacement so a previous reviewer cannot sign off a new draft.
  await AgencyRoutine.updateOne(scope,{$currentDate:{updatedAt:true}},{session,timestamps:false})
  return current
}

export async function updateStudio(req,res){
  const input=studioInput.safeParse(req.body)
  if(!studioEnabled(req.workspaceId))return res.sendStatus(404)
  if(!input.success||!hex.safeParse(req.params.businessId).success)return res.sendStatus(400)
  const {action,revision,...params}=input.data
  const actor=req.user._id
  const scope=scopeFor(req.workspaceId,new mongoose.Types.ObjectId(req.params.businessId))
  if(action!=='check'&&req.workspaceRole!=='owner')return res.sendStatus(403)
  const status=await mongoose.connection.transaction(async session=>{
    const workspace=await Workspace.findById(scope.workspaceId).session(session).lean()
    if(!hasTool(workspace,'portfolio'))return 402
    const b=await Business.findOne({_id:scope.businessId,workspaceId:scope.workspaceId,isActive:true}).session(session).lean()
    if(!b)return 404
    const old=await AgencyRoutine.findOne(scope).session(session).lean()
    if((old?.revision||0)!==revision)return 409
    const now=new Date()
    if(action==='check'){
      if(!old?.reviewer||String(old.reviewer)!==String(actor)||!reviewRoles.includes(req.workspaceRole))return 403
      if(old.checkedAt||old.digest!==params.digest||!await verifyEdition(old,workspace,b,session))return 409
      await AgencyRoutine.updateOne(scope,{$set:{checkedAt:now},$inc:{revision:1}},{session})
    }else if(action==='pause'){
      if(!old?.enabled)return 409
      await AgencyRoutine.updateOne(scope,{$set:{enabled:false,nextAt:null,status:'paused'},$inc:{revision:1}},{session})
    }else{
      if(params.repeat&&process.env.GROVAYA_MONITORING_DISABLED==='true')return 503
      if(params.reviewer&&!await member(params.reviewer,scope.workspaceId,reviewRoles,session))return 400
      if(params.useLogo&&(!workspace.brandPhoto||!validPhoto(workspace.brandPhoto)))return 400
      if(!await reserve(workspace,now,session))return 429
      const brand={name:params.name,theme:params.theme,logo:params.useLogo?workspace.brandPhoto:''}
      const snapshot=await buildEdition(workspace,b,params.days,brand,now,session)
      await AgencyRoutine.updateOne(scope,{$set:{
        actor,reviewer:params.reviewer,days:params.days,enabled:params.repeat,checkedAt:null,preparedAt:now,
        nextAt:params.repeat?nextEdition(now,params.days):null,status:'prepared',snapshot,
        digest:digest(snapshot,scope._id),revision:revision+1,
      }},{upsert:true,session})
    }
    await audit(session,scope,actor,action,revision+1)
    return 200
  }).catch(e=>{if(e.code===11000)return 409;throw e})
  return status===200?res.json({success:true}):res.sendStatus(status)
}

// A transaction locks one due record, consumes one shared quota unit and
// records a private edition atomically. It never invokes a provider or sends mail.
export async function runDueReview(now=new Date()){
  if(!process.env.AGENCY_STUDIO_WORKSPACES?.trim()||process.env.GROVAYA_MONITORING_DISABLED==='true')return
  const allow=(process.env.AGENCY_STUDIO_WORKSPACES||'').split(',').map(v=>v.trim())
    .filter(id=>/^[0-9a-f]{24}$/i.test(id)&&studioEnabled(id))
  const any=process.env.NODE_ENV==='test'&&process.env.AGENCY_STUDIO_WORKSPACES==='*'
  if(!allow.length&&!any)return
  const due={enabled:true,nextAt:{$lte:now},...(any?{}:{workspaceId:{$in:allow}})}
  const row=await AgencyRoutine.findOne(due).sort({nextAt:1,_id:1}).lean()
  if(!row||!studioEnabled(row.workspaceId))return
  const scope=scopeFor(row.workspaceId,row.businessId)
  const expected={...scope,revision:row.revision,enabled:true,nextAt:row.nextAt}
  try{
    return await mongoose.connection.transaction(async session=>{
      if(await mongoose.model('SiteConfig').exists({_id:'public','content.maintenance':true}).session(session))return
      const locked=await AgencyRoutine.updateOne(expected,{$inc:{revision:1}},{session})
      if(!locked.modifiedCount)return
      const w=await Workspace.findById(row.workspaceId).session(session).lean()
      const b=await Business.findOne({workspaceId:row.workspaceId,_id:row.businessId,isActive:true}).session(session).lean()
      let changes
      if(!b||!hasTool(w,'portfolio')||!await member(row.actor,row.workspaceId,['owner'],session)||
        (row.reviewer&&!await member(row.reviewer,row.workspaceId,reviewRoles,session))){
        changes={enabled:false,status:'unavailable',nextAt:null}
      }else if(!await reserve(w,now,session)){
        const monday=Date.parse(weekKey(now)+'T00:00:00Z')
        changes={status:'limit',nextAt:new Date(monday+7*DAY+300000)}
      }else{
        const snapshot=await buildEdition(w,b,row.days,row.snapshot.brand,now,session)
        changes={snapshot,digest:digest(snapshot,row._id),preparedAt:now,checkedAt:null,
          status:'prepared',nextAt:nextEdition(now,row.days)}
      }
      await AgencyRoutine.updateOne(scope,{$set:changes},{session})
      await audit(session,scope,row.actor,'scheduled_'+changes.status,row.revision+1)
      return changes.status
    })
  }catch(err){
    await AgencyRoutine.updateOne(expected,{$set:{status:'retry',nextAt:new Date(+now+900000)},$inc:{revision:1}})
    throw err
  }
}
