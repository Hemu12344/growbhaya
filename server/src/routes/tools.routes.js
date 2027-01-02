import SetupBudget from '../models/SetupBudget.js'
import {trialAudit} from '../services/customerAccess.js'
import {clientReports} from '../services/clientReports.js'
import {growthDesk} from '../services/outcomeDesk.js'
import {siteForAudit,reachSummary} from '../services/simpleReach.js'
import {Presence} from './presence.js'
import {sourceCollector} from '../services/citationMovement.js'
import {enrolled} from '../config/merchantPilot.js'
import { geoBoard } from '../services/geoBoard.js'
import { hasTool } from '../config/entitlements.js'
import { requireActivePlan } from '../middleware/requireEntitlement.js'
import { Router } from 'express'
import mongoose from 'mongoose'
import { rateLimit } from 'express-rate-limit'
import requireAuth from '../middleware/requireAuth.js'
import requireWorkspaceRole from '../middleware/requireWorkspaceRole.js'
import { requireTool } from '../middleware/requireEntitlement.js'
import Business from '../models/Business.js'
import Scan from '../models/Scan.js'
import Competitor from '../models/competitor.js'
import Recommendation from '../models/recommendation.js'
import WebsiteAudit from '../models/WebsiteAudit.js'
import { auditWebsite } from '../services/websiteAudit.js'
import { compareScans, evidenceGaps, localPrompts } from '../services/visibilityTools.js'
const router = Router()
router.use(requireAuth, requireWorkspaceRole('owner','admin','agency_manager','member'))
const fail = (status, message) => Object.assign(new Error(message), { status })
const result = (res,data) => res.json({ success:true,data })
const scope = req => ({ workspaceId: req.workspaceId, businessId: req.params.businessId })
const businessFor = async req => {
  if (!mongoose.isValidObjectId(req.params.businessId)) throw fail(400,'Invalid business ID.')
  const business = await Business.findOne({ workspaceId:req.workspaceId,_id:req.params.businessId,isActive:true }).lean()
  if (!business) throw fail(404,'Active business not found.')
  return business
}
const scanFields = 'results completedAt createdAt'
const auditLimit = rateLimit({ windowMs:60000,limit:3,keyGenerator:req=>String(req.workspaceId), standardHeaders:'draft-7',legacyHeaders:false })
// Single-site owner checks do not grant background monitoring or paid tools.
const auditAccess=(req,res,next)=>trialAudit(req)?next():requireTool('website_audit')(req,res,next)
router.get('/website/:businessId',auditAccess,async(req,res)=>{
  await businessFor(req)
  result(res,await WebsiteAudit.find(scope(req)).sort({auditedAt:-1}).limit(10).lean())
})
router.post('/website/:businessId',auditAccess,auditLimit,async(req,res)=>{
  const business=await businessFor(req)
  const website = business.website?.trim() || siteForAudit(business,await publishedPage(req))
  if (!website) throw fail(400,'Add a public website to your business first.')
  if(trialAudit(req)){
    if(req.body?.approved!==true||req.body?.website!==website)return res.status(409).json({message:'Confirm the current public website first.'})
    if(!await SetupBudget.reserve(String(req.workspaceId),'trialAudit'))return res.status(429).json({message:'Two checks per hour during this trial.'})
  }
  const audit = await auditWebsite(website,business)
  result(res,await WebsiteAudit.create({...scope(req),...audit,requestedUrl:website}))
})
router.get('/gaps/:businessId',requireTool('evidence_gap'),async(req,res)=>{
  const business=await businessFor(req)
  const [scans,competitors]=await Promise.all([
    Scan.find({...scope(req),status:'completed'}).select(scanFields).sort({completedAt:-1}).limit(20).lean(),
    Competitor.find({...scope(req),status:'approved'}).select('name').limit(200).lean(),
  ])
  result(res,{scanCount:scans.length,...evidenceGaps(scans,business,competitors)})
})
router.get('/compare/:businessId',requireTool('scan_compare'),async(req,res)=>{
  await businessFor(req)
  const { before,after }=req.query
  if (![before,after].every(x=>typeof x==='string'&&mongoose.isValidObjectId(x))||before===after) throw fail(400,'Select two different completed scans.')
  const scans=await Scan.find({...scope(req),status:'completed',_id:{$in:[before,after]}}).select(scanFields).lean()
  if(scans.length!==2) throw fail(404,'Both scans must belong to this business.')
  const a=scans.find(s=>String(s._id)===before),b=scans.find(s=>String(s._id)===after)
  if (!(new Date(a.completedAt)<new Date(b.completedAt))) throw fail(400,'Select an earlier baseline scan.')
  result(res,compareScans(a,b))
})
router.get('/impact/:businessId',requireTool('action_impact'),async(req,res)=>{
  await businessFor(req)
  const recs=await Recommendation.find({...scope(req),status:'completed',completedAt:{$ne:null}}).select('title completedAt').sort({completedAt:-1}).limit(15).lean()
  const items=[]
  for (const rec of recs) {
    const [before,after]=await Promise.all([
      Scan.findOne({...scope(req),status:'completed',completedAt:{$lt:rec.completedAt}}).sort({completedAt:-1}).select(scanFields).lean(),
      // A scan must have been launched after the action, not merely finish afterwards.
      Scan.findOne({...scope(req),status:'completed',createdAt:{$gt:rec.completedAt}}).sort({completedAt:-1}).select(scanFields).lean(),
    ])
    items.push({id:rec._id,title:rec.title,completedAt:rec.completedAt,before:before?._id,after:after?._id,comparison:before&&after?compareScans(before,after):null})
  }
  result(res,items)
})
router.get('/local-prompts/:businessId',requireTool('local_prompts'),async(req,res)=>result(res,localPrompts(await businessFor(req))))
router.get('/portfolio',requireTool('portfolio'),async(req,res)=>{
  const businesses=await Business.find({workspaceId:req.workspaceId,isActive:true}).select('name city category').limit(100).lean()
  const items=await Promise.all(businesses.map(async b=>{
    const filter={workspaceId:req.workspaceId,businessId:b._id}
    const [latest,pending]=await Promise.all([Scan.findOne({...filter,status:'completed'}).sort({completedAt:-1}).select('completedAt results.provider results.status results.geoAnalysis.mentionStatus').lean(),Recommendation.countDocuments({...filter,status:'pending'})])
    const results=(latest?.results||[]).filter(r=>['gemini','openai', 'claude', 'perplexity'].includes(r.provider)&&r.status==='completed'&&['mentioned','not_mentioned'].includes(r.geoAnalysis?.mentionStatus))
    return {...b,latestScanAt:latest?.completedAt||null,observations:results.length,mentions:results.filter(r=>r.geoAnalysis.mentionStatus==='mentioned').length,openActions:pending}
  }))
  result(res,items)
})
function publishedPage(req) {
  return Presence.findOne({...scope(req),live:{$ne:null}})
    .select('slug handle live.name live.location live.about live.catalogue live.hours').lean()
}

async function visibility(req,business,includeNames=false) {
  const deep = hasTool(req.workspace,'evidence_gap')
  const fields = 'completedAt createdAt results.provider results.status results.prompt results.rawResponse results.geoAnalysis.mentionStatus'
  const [scans,approved] = await Promise.all([
    Scan.find({...scope(req),status:'completed'})
      .select(fields+(deep?' results.model results.competitorDetails results.sources results.evidenceType':''))
      .sort({completedAt:-1,_id:-1}).limit(20).lean(),
    deep || includeNames ? Competitor.find({...scope(req),status:'approved'}).select('name').limit(200).lean() : []
  ])
  const collect=deep&&!includeNames&&enrolled(req.workspaceId,process.env.CITATION_MOVEMENT_WORKSPACES)
  const collector=collect?sourceCollector(business.website,{compare:hasTool(req.workspace,'scan_compare'),capped:scans.length===20}):null
  const board=geoBoard(scans,business,approved,deep,collector,includeNames==='search')
  if(collector)board.citations=collector.result()
  return {board,approved,latestScan:scans[0]?.completedAt||null}
}

router.get('/geo-board/:businessId',requireActivePlan,async(req,res)=>{
  const business=await businessFor(req)
  const website=business.website?.trim() || siteForAudit(business,await publishedPage(req))
  res.set('Cache-Control','no-store')
  result(res,(await visibility(req,{...business,website})).board)
})
router.get('/simple-reach/:businessId',requireActivePlan,async(req,res)=>{
  const business=await businessFor(req)
  const allowed=hasTool(req.workspace,'website_audit')
  const page=await publishedPage(req)
  const website=siteForAudit(business,page)
  const evidence=await visibility(req,{...business,website},true)
  const targets=[website]
  if (URL.canParse(website)) targets.push(new URL(website).href)
  const audit=allowed && website ? await WebsiteAudit.findOne({...scope(req),$or:[{requestedUrl:website},{url:{$in:targets}}]})
    .select('auditedAt checks.status').sort({auditedAt:-1}).lean() : null
  res.set('Cache-Control','no-store')
  result(res,reachSummary({business,website,allowed,audit,page,...evidence}))
})
growthDesk(router,{businessFor,visibility,active:requireActivePlan,owner:requireWorkspaceRole('owner'),paid:auditAccess})
clientReports(router,requireTool('portfolio'))
export default router
