import {modelApproval,decideModel,choiceDetails} from '../services/modelRouting.js'
import {trialWriter} from '../services/trialWriter.js'
import {writerStatus} from '../services/studioStatus.js'
import {checkReviewedText,copyRequest,reviewPilot,reviewedSource} from '../services/copyReview.js'
import {studioOffer} from '../services/designStudio.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import {agentRequest,agentTasks,propose,extraWriters} from '../services/studioAgent.js'
import {shopBalance,meteredDraft} from '../services/shopCredits.js'
import {paymentTotals} from '../services/storeFulfilment.js'
import { Router } from 'express'
import mongoose from 'mongoose'
import { z } from 'zod'
import requireAuth from '../middleware/requireAuth.js'
import requireWorkspaceRole from '../middleware/requireWorkspaceRole.js'
import { requireActivePlan } from '../middleware/requireEntitlement.js'
import { getPlanStatus, paidActive, effectiveAllowance } from '../config/entitlements.js'
import Business from '../models/Business.js'
import Scan from '../models/Scan.js'
import WebsiteAudit from '../models/WebsiteAudit.js'
import SEOAudit from '../models/SEOAudit.js'
import Recommendation from '../models/recommendation.js'
import Competitor from '../models/competitor.js'
import GrowthAction from '../models/GrowthAction.js'
import GrowthAdvice from '../models/GrowthAdvice.js'
import GrowthProgress from '../models/GrowthProgress.js'
import GrowthEvent from '../models/GrowthEvent.js'
import { planRoadmap, compareProgress, memoryTimeline } from '../services/growthProgress.js'
import { Lead } from './leads.js'
import {Campaign} from './campaigns.js'
import {detailedTotals} from './siteStats.js'
import WebsiteBooking from '../models/WebsiteBooking.js'
import StoreOrder from '../models/StoreOrder.js'
import StoreProduct from '../models/StoreProduct.js'
import { advisorGoals, buildGrowthBrief, localDay } from '../services/growthBrief.js'
import { advisorProvider, generateGrowthAdvice, generateContentDraft, generateWebsiteDraft, websiteDraftProviders } from '../services/growthAdvisor.js'

const router = Router()
router.use(requireAuth, requireWorkspaceRole('owner', 'admin', 'agency_manager'))
router.use('/:businessId', async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (!mongoose.isObjectIdOrHexString(req.params.businessId)) return res.status(400).json({ message: 'Invalid business ID.' })
  const business = await Business.findOne({ _id: req.params.businessId, workspaceId: req.workspaceId, isActive: true }).lean()
  if (!business) return res.status(404).json({ message: 'Active business not found.' })
  req.growthBusiness = business
  next()
})
const scope = req => ({ workspaceId: req.workspaceId, businessId: req.growthBusiness._id })
const dayUTC = () => new Date().toISOString().slice(0, 10)
const extended = req => paidActive(req.workspace) && ['growth', 'agency', 'enterprise'].includes(req.workspace.plan)
const safe = async p => { try { return await p } catch { return undefined } }

async function getBrief(req) {
  const filter = scope(req), now = new Date(), day = localDay(now, req.workspace.settings?.timezone)
  const [scan, website, profile, leads, recommendations, competitors] = await Promise.all([
    safe(Scan.findOne({ ...filter, status: 'completed' }).sort({ completedAt: -1, _id: -1 })
      .select('completedAt createdAt results.provider results.status results.rawResponse results.model results.prompt results.geoAnalysis.mentionStatus results.competitorDetails results.sources results.evidenceType').lean()),
    safe(WebsiteAudit.findOne(filter).sort({ auditedAt: -1, _id: -1 }).select('checks actionPlan auditedAt createdAt').lean()),
    safe(SEOAudit.findOne(filter).sort({ auditedAt: -1, _id: -1 }).select('findings auditedAt createdAt').lean()),
    safe(Lead.countDocuments({ ...filter, stage: { $in: ['New', 'Contacted', 'Qualified'] }, nextDate: { $gt: '', $lte: day } })
      .then(due => ({ due, observedAt: now }))),
    safe(Promise.all([
      ...['critical', 'high', 'medium', 'low'].map(priority => Recommendation.find({ ...filter, status: 'pending', priority }).sort({ lastSeenAt: -1, _id: -1 }).limit(6).lean()),
      Recommendation.find({ ...filter, status: { $in: ['completed', 'dismissed'] } }).sort({ updatedAt: -1, _id: -1 }).limit(12).lean(),
    ]).then(rows => rows.flat())),
    extended(req) ? safe(Competitor.find({ ...filter, status: 'approved' }).select('name').limit(200).lean()) : [],
  ])
  const input = { business: req.growthBusiness, day, scan, website, profile, leads, recommendations, competitors, extended: extended(req) }
  // Only marks for current evidence can affect current tasks.
  const draft = buildGrowthBrief({ ...input, extended: true })
  // Include keys from all bounded candidate observations, including lower-priority tasks.
  const marks = await safe(GrowthAction.find({
    ...filter,
    $or: [
      ...(website ? [{ key: { $regex: '^website:' + String(website._id) + ':' } }] : []),
      ...(profile ? [{ key: { $regex: '^profile:' + String(profile._id) + ':' } }] : []),
      ...(scan ? [{ key: { $regex: '^opportunity:' + String(scan._id) + ':' } }] : []),
      { key: { $in: [...draft.actions, ...draft.completed, ...draft.dismissed].map(x => x.key) } },
    ],
  }).select('key status').limit(100).lean())
  const brief = buildGrowthBrief({ ...input, marks: marks || [] })
  brief.sources.actionHistory = marks === undefined ? 'unavailable' : 'available'
  return brief
}

async function quota(req) {
  const limit = effectiveAllowance(req.workspace).advisor
  const used = await GrowthAdvice.countDocuments({ workspaceId: req.workspaceId, day: dayUTC() })
  return { limit, used, remaining: Math.max(0, limit - used), resetsAt: new Date(Date.parse(dayUTC()) + 86400000).toISOString() }
}
router.get('/:businessId/brief', async (req, res) => {
  const brief = await getBrief(req)
  const [usage, last] = await Promise.all([
    safe(quota(req)),
    safe(GrowthAdvice.findOne({ ...scope(req), day: dayUTC(), status: 'completed', goal: { $in: advisorGoals } }).sort({ createdAt: -1 }).select('goal provider model priorities createdAt').lean()),
  ])
  const keys = new Set(brief.actions.map(a => a.key))
  const priorities = last?.priorities?.filter(p => keys.has(p.key)) || []
  res.json({ success: true, data: {
    ...brief, active: getPlanStatus(req.workspace).allowed,
    advisor: { ...choiceDetails(req,advisorProvider), usage: usage ?? null, latest: priorities.length ? { ...last, priorities } : null },
  } })
})
router.get('/:businessId/pulse',async(req,res)=>{
 const days=Number(req.query.days||30)
 if(![7,30].includes(days))return res.sendStatus(400)
 const f=scope(req),since=new Date(Date.now()-days*86400000)
 const recent={...f,createdAt:{$gte:since}}
 const store=extended(req)
 const [traffic,leads,campaigns,brief,orders,stock,bookings]=await Promise.all([
  safe(detailedTotals(f,days)),
  safe(Lead.aggregate([{$match:recent},{$group:{_id:null,total:{$sum:1},website:{$sum:{$cond:[{$eq:['$source','Website']},1,0]}},won:{$sum:{$cond:[{$eq:['$stage','Won']},1,0]}}}}])),
  safe(Campaign.countDocuments(recent)),
  safe(getBrief(req)),
  store?safe(StoreOrder.aggregate([{$match:{...recent,testOrder:{$ne:true},paymentMode:{$ne:'test'}}},{$group:{_id:null,total:{$sum:1},open:{$sum:{$cond:[{$in:['$status',['pending','confirmed']]},1,0]}},...paymentTotals}}])):null,
  store?safe(StoreProduct.countDocuments({...f,active:true,stock:{$lte:5}})):null,
  store?safe(WebsiteBooking.countDocuments({...f,status:'requested'})):null
 ])
 res.json({data:{days,traffic:traffic?{visits:traffic.visits,converted:traffic.converted,ordered:traffic.ordered}:null,
  leads:leads?leads[0]||{total:0,website:0,won:0}:null,campaigns:campaigns??null,
  intelligence:brief?.metrics?{visibility:brief.metrics.visibility,websiteIssues:brief.metrics.websiteIssues,profileIssues:brief.metrics.profileIssues,dueLeads:brief.metrics.dueLeads}:null,
  storeIncluded:store,orders:orders?orders[0]||{total:0,open:0,paidMinor:0,unpaidMinor:0}:null,lowStock:stock??null,bookingRequests:bookings??null}})
})

const statusSchema = z.object({ key: z.string().min(1).max(300), status: z.enum(['pending', 'completed', 'dismissed']) }).strict()
router.patch('/:businessId/actions', requireActivePlan, async (req, res) => {
  const parsed = statusSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid action update.' })
  const { key, status } = parsed.data
  const filter = scope(req)
  if (key.startsWith('recommendation:')) {
    const id = key.slice('recommendation:'.length)
    if (!mongoose.isObjectIdOrHexString(id)) return res.status(400).json({ message: 'Invalid recommendation.' })
    const old = await Recommendation.findOne({ ...filter, _id: id }).select('status completedAt').lean()
    if (!old) return res.status(404).json({ message: 'Action not found.' })
    await Recommendation.updateOne({ ...filter, _id: id }, { $set: { status, completedAt: status === 'completed' ? old.completedAt || new Date() : null } })
  } else {
    const brief = await getBrief(req)
    if (brief.sources.actionHistory === 'unavailable') return res.status(503).json({ message: 'Action history unavailable. Retry shortly.' })
    const item = [...brief.actions, ...brief.completed, ...brief.dismissed].find(a => a.key === key && a.trackable)
    if (!item) return res.status(404).json({ message: 'Action is no longer in the current brief.' })
    if (status === 'pending') await GrowthAction.deleteOne({ ...filter, key })
    else {
      await GrowthAction.init()
      try { await GrowthAction.updateOne({ ...filter, key }, { $set: { status } }, { upsert: true, runValidators: true }) }
      catch (e) {
        if (e.code !== 11000) throw e
        await GrowthAction.updateOne({ ...filter, key }, { $set: { status } }, { runValidators: true })
      }
    }
  }
  res.json({ success: true })
})

async function reserveAI(req, goal, config) {
  const limit = effectiveAllowance(req.workspace).advisor, day = dayUTC()
  await GrowthAdvice.init()
  for (let slot = 1; slot <= limit; slot++) {
    try {
      return await GrowthAdvice.create({ ...scope(req), day, slot, goal, status: 'pending', provider:config.provider,model:config.model })
    } catch (error) {
      if (error.code !== 11000) throw error
    }
  }
  return null
}
router.post('/:businessId/advisor', requireActivePlan, async (req, res) => {
  const parsed = z.object({ goal: z.enum(advisorGoals), approval:modelApproval.optional() }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Choose a supported growth goal.' })
  const config = decideModel(req,parsed.data.approval,advisorProvider)
  if (!config) return res.status(503).json({ message: 'No advisor model is configured. Your evidence-based brief is still available.' })
  const brief = await getBrief(req)
  if (!brief.actions.length) return res.status(422).json({ message: 'No open evidence-based tasks. Collect more observations or reopen an action.' })
  const reservation = await reserveAI(req, parsed.data.goal, config)
  if (!reservation) return res.status(429).json({ message: 'Daily workspace advisor limit reached. Try again after the displayed reset.' })
  try {
    const priorities = await generateGrowthAdvice({ business: req.growthBusiness, brief, goal: parsed.data.goal, config })
    const saved = await GrowthAdvice.findByIdAndUpdate(reservation._id, { $set: { status: 'completed', priorities } }, { returnDocument: 'after' }).lean()
    res.json({ success: true, data: { goal: saved.goal, provider: saved.provider, model: saved.model, priorities: saved.priorities, createdAt: saved.createdAt } })
  } catch {
    await GrowthAdvice.updateOne({ _id: reservation._id }, { $set: { status: 'failed' } })
    res.status(502).json({ message: 'The advisor could not generate a valid response. Your evidence-based brief is still available.' })
  }
})


const scanFields = 'createdAt completedAt providers prompts'
const auditFields = 'createdAt auditedAt url auditVersion httpStatus elapsedMs'
const scanFilter = filter => ({ ...filter, status: 'completed', completedAt: { $type: 'date' } })
const auditFilter = filter => ({ ...filter, httpStatus: 200, auditedAt: { $type: 'date' } })
async function progressDoc(filter) {
  await GrowthProgress.init()
  try {
    return await GrowthProgress.findOneAndUpdate(filter, { $setOnInsert: { tasks: [], notes: [] } }, {
      upsert: true, returnDocument: 'after', setDefaultsOnInsert: true,
    }).lean()
  } catch (e) {
    if (e.code !== 11000) throw e
    return GrowthProgress.findOne(filter).lean()
  }
}
router.get('/:businessId/progress', async (req, res) => {
  const filter = scope(req)
  const [progress, scans, websites, recommendations, marks, events] = await Promise.all([
    GrowthProgress.findOne(filter).lean(),
    Scan.find(scanFilter(filter)).sort({ completedAt: -1 }).limit(30).select(scanFields).lean(),
    WebsiteAudit.find(auditFilter(filter)).sort({ auditedAt: -1 }).limit(30).select(auditFields).lean(),
    Recommendation.find({ ...filter, status: 'completed', completedAt: { $type: 'date' } }).sort({ completedAt: -1 }).limit(30).select('title completedAt').lean(),
    GrowthAction.find({ ...filter, status: 'completed' }).sort({ updatedAt: -1 }).limit(20).select('updatedAt').lean(),
    GrowthEvent.find(filter).sort({ observedAt: -1 }).limit(20).select('title description observedAt').lean(),
  ])
  const tasks = progress?.tasks || [], notes = progress?.notes || []
  const anchors = [
    ...tasks.filter(t => t.completedAt).map(t => ({ id: 'task:' + t.key, title: t.title, at: t.completedAt })),
    ...recommendations.map(r => ({ id: 'rec:' + r._id, title: r.title, at: r.completedAt })),
    ...marks.map(m => ({ id: 'mark:' + m._id, title: 'Growth brief action', at: m.updatedAt })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at))
  res.json({ data: {
    active: getPlanStatus(req.workspace).allowed, extended: extended(req),
    startedAt: progress?.startedAt || null, tasks, notes,
    scans: scans.map(({ _id, createdAt, completedAt, providers, prompts }) => ({ _id, createdAt, at: completedAt, label: (providers || []).join(', ') + ' · ' + (prompts?.length || 0) + ' questions' })),
    websites: websites.map(({ _id, auditedAt, url, auditVersion }) => ({ _id, at: auditedAt, label: url + ' · v' + auditVersion })),
    anchors, timeline: memoryTimeline({ scans, websites, recommendations, marks, events, notes, tasks }),
  } })
})
router.post('/:businessId/roadmap', requireActivePlan, async (req, res) => {
  const filter = scope(req)
  const existing = await progressDoc(filter)
  if (existing?.startedAt) return res.status(409).json({ message: 'A roadmap already exists. Your saved progress has been preserved.' })
  const brief = await getBrief(req)
  if (Object.values(brief.sources).includes('unavailable')) return res.status(503).json({ message: 'Some business evidence is temporarily unavailable. Refresh before creating your roadmap.' })
  const now = new Date()
  const saved = await GrowthProgress.findOneAndUpdate({ ...filter, startedAt: null }, {
    $set: { startedAt: now, tasks: planRoadmap(brief, now, extended(req)) },
  }, { returnDocument: 'after', runValidators: true }).lean()
  if (!saved) return res.status(409).json({ message: 'A roadmap was already created. Refresh to view it.' })
  res.status(201).json({ success: true })
})
router.patch('/:businessId/roadmap', requireActivePlan, async (req, res) => {
  const parsed = z.object({ key: z.string().min(1).max(40), completed: z.boolean() }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Invalid roadmap task.' })
  const { key, completed } = parsed.data
  const filter = scope(req)
  const old = await GrowthProgress.findOne({ ...filter, 'tasks.key': key }).select('tasks').lean()
  if (!old) return res.status(404).json({ message: 'Roadmap task not found.' })
  const prior = old.tasks.find(t => t.key === key)
  const changed = await GrowthProgress.updateOne({ ...filter, tasks: { $elemMatch: { key, completedAt: prior.completedAt || null } } },
    { $set: { 'tasks.$.completedAt': completed ? prior.completedAt || new Date() : null } })
  if (!changed.matchedCount) return res.status(409).json({ message: 'Task changed. Refresh before retrying.' })
  res.json({ success: true })
})
router.post('/:businessId/memory', requireActivePlan, async (req, res) => {
  const parsed = z.object({ text: z.string().trim().min(1).max(500) }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Enter a note up to 500 characters.' })
  const filter = scope(req)
  await progressDoc(filter)
  await GrowthProgress.updateOne(filter, { $push: { notes: { $each: [{ text: parsed.data.text, createdAt: new Date() }], $slice: -30 } } }, { runValidators: true })
  res.status(201).json({ success: true })
})
router.delete('/:businessId/memory/:noteId', requireActivePlan, async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.noteId)) return res.status(400).json({ message: 'Invalid note.' })
  await GrowthProgress.updateOne(scope(req), { $pull: { notes: { _id: req.params.noteId } } })
  res.json({ success: true })
})
const validId = z.string().refine(x => mongoose.isObjectIdOrHexString(x))
router.post('/:businessId/impact', requireActivePlan, async (req, res) => {
  const parsed = z.object({ kind: z.enum(['scan', 'website']), before: validId, after: validId, anchor: z.string().max(70).optional() }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Choose valid saved measurements.' })
  const { kind, before, after, anchor } = parsed.data, filter = scope(req)
  const Model = kind === 'scan' ? Scan : WebsiteAudit
  const match = kind === 'scan' ? scanFilter(filter) : auditFilter(filter)
  const fields = kind === 'scan' ? 'createdAt completedAt results.provider results.status results.model results.prompt results.rawResponse results.evidenceType results.geoAnalysis.mentionStatus' : auditFields + ' checks'
  const [a, b] = await Promise.all([Model.findOne({ ...match, _id: before }).select(fields).lean(), Model.findOne({ ...match, _id: after }).select(fields).lean()])
  if (!a || !b) return res.status(404).json({ message: 'Saved observations not found.' })
  let at
  if (anchor) {
    const [type, id] = anchor.split(':')
    if (type === 'task') {
      const progress = await GrowthProgress.findOne(filter).select('tasks').lean()
      at = progress?.tasks.find(t => t.key === id)?.completedAt
    } else if (mongoose.isObjectIdOrHexString(id)) {
      if (type === 'rec') at = (await Recommendation.findOne({ ...filter, _id: id, status: 'completed' }).select('completedAt').lean())?.completedAt
      if (type === 'mark') at = (await GrowthAction.findOne({ ...filter, _id: id, status: 'completed' }).select('updatedAt').lean())?.updatedAt
    }
    if (!at) return res.status(404).json({ message: 'Completed action not found.' })
  }
  try {
    const result = compareProgress(kind, a, b, at, extended(req))
    res.json({ data: { ...result, anchorAt: at || null } })
  } catch (e) { res.status(422).json({ message: e.message }) }
})
const contentTopics = ['Introduction','First enquiry','Pricing','Timing','Comparison','Preparation','Local availability','Questions','Priorities','Next step']
router.get('/:businessId/content-draft', async (req, res) => {
  const brief = await getBrief(req)
  res.json({ data: { ...choiceDetails(req,advisorProvider,'content'), active: getPlanStatus(req.workspace).allowed, usage: await quota(req),
    opportunities: brief.opportunities.map(({ key, prompt, provider }) => ({ key, prompt, provider })) } })
})
router.post('/:businessId/content-draft', requireActivePlan, async (req, res) => {
  const parsed = z.object({
    source: z.enum(['Google Business Profile','Instagram','WhatsApp']), language: z.enum(['English','Hindi','Hinglish']),
    approval:modelApproval.optional(),topic: z.number().int().min(0).max(contentTopics.length - 1), subject: z.string().trim().min(1).max(120), opportunityKey: z.string().max(300).optional(),
  }).strict().safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Choose a valid content topic.' })
  const config = decideModel(req,parsed.data.approval,advisorProvider,'content')
  if (!config) return res.status(503).json({ message: 'AI content is unavailable. You can still use profile-based templates.' })
  const { opportunityKey, topic, source,language,subject } = parsed.data
  const selection={source,language,subject}
  let opportunity
  if (opportunityKey) {
    const brief = await getBrief(req)
    opportunity = brief.opportunities.find(o => o.key === opportunityKey)
    if (!opportunity) return res.status(409).json({ message: 'This opportunity is no longer current. Refresh the content tools.' })
  }
  const reservation = await reserveAI(req, 'content-draft', config)
  if (!reservation) return res.status(429).json({ message: 'Shared daily AI limit reached. Templates remain available.' })
  try {
    const draft = await generateContentDraft({ business: req.growthBusiness, selection: { ...selection, topic: contentTopics[topic] }, opportunity, config })
    await GrowthAdvice.updateOne({ _id: reservation._id }, { $set: { status: 'completed' } })
    res.json({ data: { ...draft, provider: config.provider, model: config.model } })
  } catch {
    await GrowthAdvice.updateOne({ _id: reservation._id }, { $set: { status: 'failed' } })
    res.status(502).json({ message: 'AI could not produce a valid draft. Your current post was not changed.' })
  }
})
router.get('/:businessId/website-draft',requireActivePlan,(req,res)=>{
  if(!paidActive(req.workspace))return res.sendStatus(403)
  res.json({data:choiceDetails(req,()=>websiteDraftProviders()[0],'website')})
})
router.post('/:businessId/website-draft', requireActivePlan, async (req,res)=>{
  if(!paidActive(req.workspace))return res.status(403).json({message:'A paid plan is required for AI website drafts.'})
  const parsed=copyRequest.safeParse(req.body)
  if(!parsed.success)return res.status(400).json({message:'Invalid website preferences.'})
  const configs=websiteDraftProviders()
  const config=decideModel(req,parsed.data.approval,()=>configs[0],'website')
  if(!config)return res.status(503).json({message:'AI provider unavailable.'})
  const local=Boolean(req.growthBusiness.localOffer&&simpleSetupEnabled(req.workspaceId))
  const {review,language,style,requirements}=parsed.data
  const selection={language,style,requirements}
  const reviewing=Boolean(req.growthBusiness.localOffer&&reviewPilot(req.workspaceId))
  if(review&&!reviewing)return res.sendStatus(403)
  if(style==='Explore'&&(!reviewing||!review||!config.workspace))return res.sendStatus(403)
  const source=reviewing?reviewedSource(req,config,parsed.data):req.growthBusiness
  if(!source)return res.status(409).json({message:'Check access and review the current business details again.'})
  const designs=local&&studioOffer(req)
  if(designs&&!designs.providers.includes(config.provider))return res.sendStatus(409)
  const makeDraft=async()=>{
    const reservation=await reserveAI(req,'website-draft',config)
    if(!reservation)throw Object.assign(Error('Daily limit'),{status:429})
    try{
      // Local merchants consent to one named provider. Preserve legacy fallback elsewhere.
      for(const candidate of local||config.workspace?[config]:configs){
        let draft
        try {
          draft=await generateWebsiteDraft({business:source,selection,config:candidate,plan:req.workspace.plan,
            advanced:['growth','agency','enterprise'].includes(req.workspace.plan)})
          if(reviewing)checkReviewedText(draft)
        } catch {continue}
        await GrowthAdvice.updateOne({_id:reservation._id},{$set:{status:'completed',provider:candidate.provider,model:candidate.model}})
        return {...draft,provider:candidate.provider,model:candidate.model}
      }
      throw Error('No valid website draft')
    }catch(e){
      await GrowthAdvice.updateOne({_id:reservation._id},{$set:{status:'failed'}})
      throw e
    }
  }
  try{
    const data=local?await meteredDraft(req,'website',config.provider,[req.growthBusiness._id,parsed.data],makeDraft):await makeDraft()
    if(!data)return res.status(429).json({message:'Monthly limit reached or draft already requested.'})
    res.json({data})
  }catch(e){
    if(e.status===429)return res.status(429).json({message:'Shared daily AI limit reached.'})
    res.status(502).json({message:'AI could not generate a valid website draft. Your existing draft is safe. Use a starter design or retry later.'})
  }
})
// Consent is specific to the selected provider, copy and action. Unlike a
// background job, this request cannot retry or fall back to another provider.
const studioAllowed=req=>Boolean(trialWriter(req))||req.workspaceRole==='owner'&&Boolean(req.user.emailVerified||req.user.phoneVerifiedAt)&&paidActive(req.workspace)
const studioProviders=req=>req.workspace.plan==='trial'?[trialWriter(req)].filter(Boolean):process.env.STUDIO_AGENT_ENABLED==='false'?[]:[...websiteDraftProviders(),...extraWriters(req.workspaceId)]
 .filter(c=>!['credentials','unknown-model'].includes(writerStatus(c.provider)))
 .sort((a,b)=>Number(writerStatus(b.provider)==='available')-Number(writerStatus(a.provider)==='available'))
router.get('/:businessId/studio-agent',async(req,res)=>{
 if(!studioAllowed(req))return res.status(403).json({message:'Verify the owner account and check AI availability for this plan.'})
 const [daily,monthly]=await Promise.all([quota(req),shopBalance(req.workspace)])
 res.json({providers:studioProviders(req).map(c=>c.provider),tasks:agentTasks(extended(req)),daily,monthly})
})
router.post('/:businessId/studio-agent',requireActivePlan,async(req,res)=>{
 if(!studioAllowed(req))return res.status(403).json({message:'Verify the owner account and check AI availability for this plan.'})
 const parsed=agentRequest.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Check the brief and provider consent.'})
 const input=parsed.data,advanced=extended(req)
 if(!agentTasks(advanced).includes(input.task))return res.status(403).json({message:'Growth or higher required.'})
 const config=studioProviders(req).find(c=>c.provider===input.provider)
 if(!config)return res.status(503).json({message:'Provider unavailable.'})
 try{
  const data=await meteredDraft(req,'studio',config.provider,[String(req.growthBusiness._id),input],async()=>{
   const ticket=await reserveAI(req,'studio-'+input.task,config)
   if(!ticket)throw Object.assign(Error('Limit'),{status:429})
   try{
    const proposal=await propose(input,advanced,config)
    await GrowthAdvice.updateOne({_id:ticket._id},{$set:{status:'completed'}})
    return proposal
   }catch(error){
    await GrowthAdvice.updateOne({_id:ticket._id},{$set:{status:'failed'}})
    throw error
   }
  })
  if(!data)return res.status(429).json({message:'Duplicate request or monthly limit reached.'})
  res.json({data,provider:config.provider,task:input.task})
 }catch(error){
  if(error.status===429)return res.status(429).json({message:'Daily limit reached or AI budget unavailable.'})
  res.status(502).json({message:'No valid suggestion. Your original draft is unchanged.'})
 }
})
export default router

