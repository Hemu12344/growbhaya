
import { PLANS, hasTool, billingEnabled, TRIAL_DAYS, effectiveAllowance, legacyAccess } from '../config/entitlements.js'
import Workspace from '../models/workspace.js'
import UsageEvent from '../models/UsageEvent.js'
import { getWorkspacePlanStatus } from '../services/usage.services.js'

export const getCurrentSubscription = async (req, res, next) => {
try {
const workspace = await Workspace.findById(req.workspaceId).lean()

if (!workspace) {
return res.status(404).json({
success: false,
message: 'Workspace not found.',
})
}

const limits = effectiveAllowance(workspace)
const period = new Date().toISOString().slice(0, 7)
const scansUsed = workspace.usagePeriodKey === period ? workspace.monthlyScansUsed || 0 : 0
const responsesUsed = workspace.usagePeriodKey === period ? workspace.monthlyResponsesUsed || 0 : 0
const planStatus = getWorkspacePlanStatus(workspace)

return res.status(200).json({
success: true,
data: {
plan: workspace.plan,
workspaceStatus: workspace.status,
subscriptionStatus: planStatus.status,
trialStartsAt: workspace.trialStartsAt,
trialEndsAt: workspace.trialEndsAt,
paidEndsAt: workspace.paidEndsAt,
billingMode: workspace.billingMode,
checkoutEnabled: billingEnabled(),
upgradesEnabled: billingEnabled() && !legacyAccess(workspace) && process.env.GROVAYA_UPGRADES === 'true' && process.env.RANKAI_BILLING_MODE === 'test',
trialDays: workspace.trialVersion==='verified-v2'?14:TRIAL_DAYS,
legacyLimits: legacyAccess(workspace),
checkoutMode: billingEnabled()?process.env.RANKAI_BILLING_MODE:null,
plans: PLANS,
tools: (PLANS[workspace.plan]?.tools || []).filter(tool => hasTool(workspace, tool)),
trialExpired: planStatus.status === 'trial_expired',
limits,
usage: {
period,
scansUsed: scansUsed,
responsesUsed: responsesUsed,
scansRemaining: Math.max(
0,
limits.scans - scansUsed
),
responsesRemaining: Math.max(
0,
limits.responses - responsesUsed
),
},
},
})
} catch (error) {
next(error)
}
}

export const getUsageHistory = async (req, res, next) => {
try {
const page = Math.max(1, Number(req.query.page) || 1)
const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))

const [events, total, workspace] = await Promise.all([
UsageEvent.find({
workspaceId: req.workspaceId,
})
.populate('businessId', 'name')
.populate('scanId', 'status createdAt')
.sort({ createdAt: -1 })
.skip((page - 1) * limit)
.limit(limit)
.lean(),

UsageEvent.countDocuments({
workspaceId: req.workspaceId,
}),

Workspace.findById(req.workspaceId).lean(),
])

if (!workspace) {
return res.status(404).json({
success: false,
message: 'Workspace not found.',
})
}

const limits = effectiveAllowance(workspace)
const period = new Date().toISOString().slice(0, 7)
const scansUsed = workspace.usagePeriodKey === period ? workspace.monthlyScansUsed || 0 : 0
const responsesUsed = workspace.usagePeriodKey === period ? workspace.monthlyResponsesUsed || 0 : 0

return res.status(200).json({
success: true,
data: {
currentPlan: workspace.plan,
limits,
currentUsage: {
scans: scansUsed,
responses: responsesUsed,
},
events,
pagination: {
page,
limit,
total,
pages: Math.ceil(total / limit),
},
},
})
} catch (error) {
next(error)
}
}

