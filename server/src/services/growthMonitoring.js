import {runDueReview} from './agencyStudio.js'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import Workspace from '../models/workspace.js'
import Business from '../models/Business.js'
import Prompt from '../models/Prompt.js'
import Scan from '../models/Scan.js'
import WebsiteAudit from '../models/WebsiteAudit.js'
import Report from '../models/report.js'
import GrowthSchedule from '../models/GrowthSchedule.js'
import GrowthMonitorUsage from '../models/GrowthMonitorUsage.js'
import { getPlanStatus, hasTool } from '../config/entitlements.js'
import { enqueueScan } from '../jobs/scan.job.js'
import { reserveScanUsage, releaseScanUsage } from './usage.services.js'
import { auditWebsite } from './websiteAudit.js'
import { isWebsiteVerified } from './websiteVerification.js'
import { buildReportSnapshot } from './report.services.js'
import { recordGrowthEvent, recordWebsiteChanges } from './growthEvents.js'
import { DAY, cadenceDays, monitorPolicy, scheduleAllowed, configuredProviders, weekKey } from './monitoringPolicy.js'

const leaseMs = 15 * 60000
const scopeFor = schedule => ({ workspaceId: schedule.workspaceId, businessId: schedule.businessId })
const failure = (message, status = 'skipped') => ({ status, message })

export async function claimSchedule(now = new Date()) {
  const due = {
    enabled: true, nextRunAt: { $lte: now },
    $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }],
  }
  const candidate = await GrowthSchedule.findOne(due).sort({ nextRunAt: 1, _id: 1 }).lean()
  if (!candidate) return null
  // Advance the schedule before external work. No catch-up storm or duplicate charge
  // if two instances race, or if a process stops midway through an attempt.
  return GrowthSchedule.findOneAndUpdate({ ...due, _id: candidate._id, revision: candidate.revision, nextRunAt: candidate.nextRunAt }, {
    $set: { lastStartedAt: now, lastStatus: 'running', runToken: randomUUID(), lastMessage: 'Working on scheduled task.',
      lockUntil: new Date(+now + leaseMs), nextRunAt: new Date(+now + cadenceDays(candidate.kind, candidate.cadence) * DAY),
      lastEntityId: null, lastFinishedAt: null },
  }, { returnDocument: 'after' }).lean()
}
async function reserveWeekly(scope, kind, limit) {
  const key = { workspaceId: scope.workspaceId, week: weekKey() }
  try { await GrowthMonitorUsage.updateOne(key, { $setOnInsert: { ...key, website: 0, report: 0 } }, { upsert: true }) }
  catch (error) { if (error.code !== 11000) throw error }
  const result = await GrowthMonitorUsage.updateOne({ ...key, [kind]: { $lt: limit } }, { $inc: { [kind]: 1 } })
  return result.modifiedCount === 1
}
export async function weeklyMonitorUsage(workspaceId) {
  const row = await GrowthMonitorUsage.findOne({ workspaceId, week: weekKey() }).select('website report').lean()
  return { week: weekKey(), website: row?.website || 0, report: row?.report || 0 }
}

async function queueGeo(schedule) {
  const scope = scopeFor(schedule)
  if (!configuredProviders().includes(schedule.provider)) return failure('Selected AI provider is not configured.')
  const prompts = await Prompt.find({ ...scope, _id: { $in: schedule.promptIds }, isActive: true }).select('text').lean()
  if (prompts.length !== schedule.promptIds.length || !prompts.length) return failure('One or more selected prompts are inactive or missing. Update monitoring settings.')
  // Do not queue a second scan while another one is running for this business.
  if (await Scan.exists({ ...scope, status: 'running', createdAt: { $gte: new Date(Date.now() - 2 * 60 * 60000) } })) return failure('An AI scan is already running. Next scheduled attempt will try again.')
  const ordered = schedule.promptIds.map(id => prompts.find(p => String(p._id) === String(id)))
  const scan = await Scan.create({ ...scope, prompts: ordered.map(p => p.text), promptIds: ordered.map(p => p._id), providers: [schedule.provider], status: 'running' })
  let reserved = false, queued = false
  try {
    const usage = await reserveScanUsage({ ...scope, scanId: scan._id, providers: [schedule.provider], promptsCount: ordered.length })
    if (!usage.allowed) {
      await Scan.deleteOne({ ...scope, _id: scan._id, status: 'running' })
      return failure(usage.message || 'Scan or response quota unavailable.')
    }
    reserved = true
    await enqueueScan({ workspaceId: scope.workspaceId, scanId: scan._id })
    queued = true
    // Existing scan worker handles retry and usage completion.
    try { await Prompt.updateMany({ ...scope, _id: { $in: schedule.promptIds } }, { $inc: { usageCount: 1 }, $set: { lastUsedAt: new Date() } }) } catch { /* bookkeeping only */ }
    return { status: 'queued', entityId: scan._id, message: 'AI scan queued; normal monthly quota reserved.' }
  } catch (error) {
    if (!queued) {
      if (reserved) await releaseScanUsage({ workspaceId: scope.workspaceId, scanId: scan._id }).catch(() => {})
      await Scan.updateOne({ ...scope, _id: scan._id, status: 'running' }, { $set: { status: 'failed', completedAt: new Date(), errorMessage: 'Scheduled scan could not be queued.' } }).catch(() => {})
    }
    throw error
  }
}
async function checkWebsite(schedule, business, workspace) {
  const scope = scopeFor(schedule)
  if (!hasTool(workspace, 'website_audit')) return failure('Website audit access requires an active paid plan.')
  if (!await isWebsiteVerified(scope.workspaceId, business)) return failure('Website ownership verification must be active before automated requests.')
  if (!await reserveWeekly(scope, 'website', monitorPolicy(workspace.plan).websites)) return failure('Workspace weekly website monitoring limit reached.')
  const baseline = await WebsiteAudit.findOne({ ...scope, httpStatus: 200, 'checks.0': { $exists: true } }).sort({ auditedAt: -1 }).lean()
  const result = await auditWebsite(business.website, business)
  const audit = await WebsiteAudit.create({ ...scope, ...result })
  try { await recordWebsiteChanges(scope, baseline, audit) } catch { console.warn('[Growth Monitoring] Website event persistence failed.') }
  return { status: audit.checks?.length ? 'completed' : 'partial', entityId: audit._id,
    message: audit.checks?.length ? 'Website audit saved.' : 'Partial PageSpeed result saved; HTML checks unavailable.' }
}
async function createWeeklyReport(schedule, business, workspace) {
  const scope = scopeFor(schedule)
  if (!await reserveWeekly(scope, 'report', monitorPolicy(workspace.plan).reports)) return failure('Workspace weekly report limit reached.')
  const snapshot = await buildReportSnapshot({ business, workspaceId: scope.workspaceId, periodDays: 7, reportType: 'overview' })
  const report = await Report.create({ ...scope, title: ('Weekly growth report · ' + business.name).slice(0, 200), reportType: 'overview', periodDays: 7,
    generatedAt: snapshot.generatedAt, snapshot })
  try {
    await recordGrowthEvent(scope, { fingerprint: 'weekly:' + report._id, type: 'weeklyReports',
      title: 'Weekly growth report ready',
      description: 'Your 7-day report is available, including captured AI visibility, website checks and recommendations.',
      path: '/dashboard/reports?business=' + scope.businessId, observedAt: report.generatedAt, evidence: { reportId: report._id, periodDays: 7 } })
  } catch { console.warn('[Growth Monitoring] Weekly report event persistence failed.') }
  return { status: 'completed', entityId: report._id, message: 'Saved weekly report to Reports.' }
}
export async function runSchedule(schedule) {
  const scope = scopeFor(schedule)
  let outcome
  try {
    const [workspace, business] = await Promise.all([
      Workspace.findById(scope.workspaceId).lean(),
      Business.findOne({ _id: scope.businessId, workspaceId: scope.workspaceId, isActive: true }).lean(),
    ])
    if (!business || !getPlanStatus(workspace).allowed) outcome = failure('Business or subscription is not active.')
    else if (!scheduleAllowed(workspace.plan, schedule.kind, schedule.cadence, schedule.promptIds?.length || 0)) outcome = failure('Current plan does not allow these monitoring settings.')
    else if (schedule.kind === 'geo') outcome = await queueGeo(schedule)
    else if (schedule.kind === 'website') outcome = await checkWebsite(schedule, business, workspace)
    else if (schedule.kind === 'report') outcome = await createWeeklyReport(schedule, business, workspace)
    else outcome = failure('Unsupported monitoring task.')
  } catch {
    outcome = failure('Scheduled task failed. Review provider configuration or network availability.', 'failed')
  }
  const now = new Date()
  await GrowthSchedule.updateOne({ _id: schedule._id, ...scope, runToken: schedule.runToken }, {
    $set: { lastStatus: outcome.status, lastMessage: outcome.message, lastEntityId: outcome.entityId || null, lastFinishedAt: now, lockUntil: null },
    $unset: { runToken: 1 },
  })
  if (['failed', 'skipped', 'partial'].includes(outcome.status)) {
    await recordGrowthEvent(scope, {
      fingerprint: 'monitor:' + schedule._id + ':' + schedule.runToken, type: 'monitoringAlerts',
      title: 'Scheduled ' + schedule.kind + ' task ' + outcome.status, description: outcome.message,
      path: '/dashboard/growth?business=' + scope.businessId, observedAt: now,
      evidence: { kind: schedule.kind, status: outcome.status },
    }).catch(() => {})
  }
}
let timer, running
async function tick() {
  if (process.env.GROVAYA_MONITORING_DISABLED === 'true') return
  // Existing maintenance switch also pauses scheduled external calls.
  const config = await mongoose.model('SiteConfig').findById('public').select('content.maintenance').lean()
  if (config?.content?.maintenance) return
  const now = new Date()
  await GrowthSchedule.updateMany({ lastStatus: 'running', lockUntil: { $lte: now } }, {
    $set: { lastStatus: 'interrupted', lastMessage: 'Previous attempt was interrupted. Next scheduled run will try again.', lastFinishedAt: now, lockUntil: null },
    $unset: { runToken: 1 },
  })
  const schedule = await claimSchedule(now)
  if (schedule) await runSchedule(schedule)
  await runDueReview()
}
export function startGrowthMonitoring() {
  if (timer) return
  const run = () => {
    if (running) return
    running = tick().catch(() => console.warn('[Growth Monitoring] Scheduler tick failed.')).finally(() => { running = null })
  }
  timer = setInterval(run, 60000)
  timer.unref?.()
  run()
}
export async function stopGrowthMonitoring() {
  clearInterval(timer)
  timer = null
  // Stop asking for new work before the scan queue shuts down.
  if (running) await running
}
