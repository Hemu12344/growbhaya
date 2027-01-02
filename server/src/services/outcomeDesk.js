import {registerSearchDesk,searchOwner} from './searchDesk.js'
import {trialAudit} from './customerAccess.js'
import {agencyEnabled,studioEnabled} from './agencyReview.js'
import {buildSEOActionPlan} from './seoScoring.js'
import mongoose from 'mongoose'
import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import {dashboardLocked} from './dashboardAccess.js'
import {hasTool} from '../config/entitlements.js'
import {Lead} from '../routes/leads.js'
import Business from '../models/Business.js'
import WebsiteAudit from '../models/WebsiteAudit.js'
import PlatformAudit from '../models/PlatformAudit.js'
import {auditMovement,comparableAudits} from './auditMovement.js'
import {runSEOProfileAudit} from './seoIntelligence.services.js'

export const deskEnabled=req=>(enrolled(req.workspaceId,process.env.OUTCOME_DESK_WORKSPACES)||
  (req.workspaceRole==='owner'&&['team','web'].includes(req.workspace?.guidedStart)&&req.workspace?.trialVersion==='verified-v2'))&&
  !dashboardLocked(req.dashboardAccess)&&['owner','admin','agency_manager'].includes(req.workspaceRole)
export async function deskFeatures(req){
  if(!deskEnabled(req))return {}
  const pref=await mongoose.model('ExperiencePreference').findOne({userId:req.user._id,workspaceId:req.workspaceId}).lean()
  const portfolio=hasTool(req.workspace,'portfolio')
  const reviewer=portfolio&&studioEnabled(req.workspaceId)&&['admin','agency_manager'].includes(req.workspaceRole)
  return {desk:{team:reviewer||req.workspace.guidedStart==='team'||['agency','large'].includes(pref?.businessType),portfolio,
    ...(agencyEnabled(req.workspaceId)?{review:true}:{})}}
}
export function deskOnly(req,res,next){
  res.set('Cache-Control','no-store')
  if(!deskEnabled(req))return res.sendStatus(404)
  next()
}
const Review=mongoose.model('WebsiteCheckReview',new mongoose.Schema({
  _id:String,workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
  proposal:String,revision:Number,baseline:mongoose.Schema.Types.ObjectId,key:String,actor:mongoose.Schema.Types.ObjectId,at:Date,active:Boolean,
}))
const Receipt=mongoose.model('WebsiteReviewReceipt',new mongoose.Schema({
  workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,requestedUrl:String,
  title:String,key:String,approvedAt:Date,verifiedAt:Date,closedAt:Date,status:String
}).index({workspaceId:1,businessId:1,closedAt:-1}))
const reviewHistory=(req,b)=>Receipt.find({workspaceId:req.workspaceId,businessId:b._id,requestedUrl:b.website})
 .select('title key approvedAt verifiedAt closedAt status').sort({closedAt:-1}).limit(12).lean()
const viewFields='url requestedUrl httpStatus checks auditedAt elapsedMs auditVersion content.title content.description content.headings'
const latest=(scope,b,session)=>WebsiteAudit.findOne({...scope,requestedUrl:b.website})
  .select(viewFields).sort({auditedAt:-1,_id:-1}).session(session||null).lean()
const day=86400000
export function periods(now=Date.now()){
  const end=new Date(Math.floor(now/day)*day)
  return {previous:new Date(+end-14*day),current:new Date(+end-7*day),end}
}
export async function leadCounts(workspaceId,ids,range,session){
  const rows=await Lead.aggregate([
    {$match:{workspaceId,businessId:{$in:ids},source:'Website',createdAt:{$gte:range.previous,$lt:range.end}}},
    {$group:{_id:'$businessId',current:{$sum:{$cond:[{$gte:['$createdAt',range.current]},1,0]}},
      previous:{$sum:{$cond:[{$lt:['$createdAt',range.current]},1,0]}},
      won:{$sum:{$cond:[{$and:[{$gte:['$createdAt',range.current]},{$eq:['$stage','Won']}]},1,0]}}}}
  ]).session(session||null)
  return id=>{
    const {current=0,previous=0,won=0}=rows.find(r=>String(r._id)===String(id))||{}
    return {current,previous,won}
  }
}
async function snapshotHistory(scope,b,enabled){
  const [a,previous]=await WebsiteAudit.find({...scope,requestedUrl:b.website})
    .select(viewFields).sort({auditedAt:-1,_id:-1}).limit(enabled?2:1).lean()
  return [a,enabled&&a?auditMovement(a,previous):null]
}
function snapshot(a){
  return a&&{id:a._id,at:a.auditedAt,ok:a.httpStatus===200,
    checks:buildSEOActionPlan(a.checks).slice(0,3).map(({key,title,priority,observation,recommendation})=>({
      key,title,priority,observation:observation?.slice(0,300),action:recommendation
    }))}
}
export function verifyProposal(audit,key,proposal){
  const headings=audit?.content?.headings?.filter(h=>h.level===1)
  const text=key==='h1'?(headings?.length===1?headings[0].text:undefined):audit?.content?.[key]
  if(typeof text!=='string'||(key==='h1'&&text.length>=250))return 'changed'
  const norm=s=>s.normalize('NFC').trim().replace(/\s+/g,' ')
  return norm(text)===norm(proposal)?'verified':'different'
}
async function progress(scope,review,audit,session){
  if(!review?.active)return null
  const base=await WebsiteAudit.findOne({...scope,_id:review.baseline}).select(viewFields).session(session||null).lean()
  const check=base?.checks.find(c=>c.key===review.key)
  const state={title:check?.title,action:check?.action,at:review.at,baselineAt:base?.auditedAt,
    target:base?.requestedUrl,observation:check?.observation?.slice(0,300),proposal:review.proposal,status:'waiting'}
  if(!base||!check||!audit||base.requestedUrl!==audit.requestedUrl)return {...state,status:'changed'}
  if(String(base._id)===String(audit._id))return state
  try{
    const eligible=comparableAudits(base,audit,review.at)
    const after=audit.checks.filter(c=>c.key===review.key)
    if(eligible&&base.checks.filter(c=>c.key===review.key).length===1&&after.length===1&&['passed','needs_attention'].includes(after[0].status)){
      const status=after[0].status!=='passed'?'open':review.proposal?verifyProposal(audit,review.key,review.proposal):'verified'
      return {...state,status,observed:after[0].observation?.slice(0,300),verifiedAt:status==='verified'?audit.auditedAt:null}
    }
  }catch{ /* different page, invalid time or overlapping measurement */ }
  return {...state,status:'changed'}
}
const command=z.discriminatedUnion('action',[
  z.object({action:z.literal('track'),revision:z.number().int().nonnegative(),approved:z.literal(true),
    proposal:z.string().trim().min(1).max(400).regex(/^[^<>\x00-\x1f]*$/)
      .refine(value=>!/(?:\d[ -]?){12}/.test(value)).optional(),
    baseline:z.string().regex(/^[a-f0-9]{24}$/),key:z.string().min(1).max(120)}).strict(),
  z.object({action:z.literal('close'),revision:z.number().int().positive(),approved:z.literal(true)}).strict()
])
const reviewId=scope=>scope.workspaceId+':'+scope.businessId
export function growthDesk(router,{businessFor,visibility,active,owner,paid}){
  registerSearchDesk(router,{businessFor,visibility,active,paid,deskOnly,reviewHistory})
  const path='/outcomes/:businessId'
  router.get(path,deskOnly,active,async(req,res)=>{
    const b=await businessFor(req)
    const scope={workspaceId:req.workspaceId,businessId:b._id}
    const allowed=(trialAudit(req)||hasTool(req.workspace,'website_audit'))&&!!b.website
    const range=periods()
    const [counts,{board},[audit,changes],review]=await Promise.all([
      leadCounts(req.workspaceId,[b._id],range),visibility(req,b),
      allowed?snapshotHistory(scope,b,enrolled(req.workspaceId,process.env.AUDIT_MOVEMENT_WORKSPACES)):[],allowed?Review.findById(reviewId(scope)).lean():null,
    ])
    const profile=runSEOProfileAudit(b)
    const answers=board.providers.reduce((n,p)=>n+p.total,0)
    const hits=board.providers.reduce((n,p)=>n+p.hits,0)
    res.json({range,search:allowed&&searchOwner(req),trialAudit:trialAudit(req),leads:counts(b._id),allowed,revision:review?.revision||0,
      profile:profile.summary,answers,hits,...(board.citations?{citations:board.citations}:{}),
      audit:changes?{...snapshot(audit),...changes}:snapshot(audit),review:await progress(scope,review,audit)})
  })
  router.post(path,deskOnly,owner,paid,async(req,res)=>{
    const input=command.safeParse(req.body)
    if(!input.success)return res.sendStatus(400)
    const {action,baseline,key,revision,proposal}=input.data
    const b=await businessFor(req)
    const scope={workspaceId:req.workspaceId,businessId:b._id}
    const _id=reviewId(scope)
    const ok=await mongoose.connection.transaction(async session=>{
      const prior=await Review.findById(_id).session(session).lean()
      if((prior?.revision||0)!==revision)return false
      const active=action==='track'
      if(active){
        const business=await Business.findOne({_id:b._id,workspaceId:req.workspaceId,isActive:true}).session(session).lean()
        if(!business?.website||prior?.active)return false
        const current=await latest(scope,business,session)
        if(proposal&&!['title','h1','description'].includes(key))return false
        if(!current||current.httpStatus!==200||String(current._id)!==baseline||
          current.checks.filter(c=>c.key===key).length!==1||!current.checks.some(c=>c.key===key&&c.status==='needs_attention'))return false
      }else{
        if(!prior?.active)return false
        const result=await progress(scope,prior,await latest(scope,b,session),session)
        await Receipt.create([{...scope,requestedUrl:result.target,title:result.title,key:prior.key,status:result.status,
          approvedAt:prior.at,verifiedAt:result.verifiedAt,closedAt:new Date()}],{session})
      }
      await Review.updateOne({_id},{$set:{...scope,active,revision:revision+1,actor:req.user._id,at:new Date(),
        ...(active?{baseline,key,proposal:proposal||''}:{})}},{session,upsert:true})
      await PlatformAudit.create([{workspace:req.workspaceId,actor:req.user._id,action:'website_review_'+action,
        reason:'Owner reviewed a website recommendation',after:{businessId:b._id,baseline:baseline||prior.baseline,
          key:key||prior.key,revision:revision+1}}],{session})
      return true
    }).catch(e=>{if(e.code===11000)return false;throw e})
    res.sendStatus(ok?200:409)
  })
}
