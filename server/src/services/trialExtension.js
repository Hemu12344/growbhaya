import { TRIAL_DAYS } from '../config/entitlements.js'
const duration = TRIAL_DAYS * 86400000
// Existing active trial accounts receive 30 days from their original trial start.
// Only extend; never change paid/suspended accounts or shorten a longer grant.
export const trialExtensionFilter = {
  trialVersion:{$ne:'verified-v2'}, plan: 'trial', status: 'active', trialStartsAt: { $type: 'date' },
  $expr: { $lt: [{ $ifNull: ['$trialEndsAt', new Date(0)] }, { $add: ['$trialStartsAt', duration] }] },
}
export const trialExtensionUpdate = [{ $set: { trialEndsAt: { $add: ['$trialStartsAt', duration] } } }]
export async function extendExistingTrials(Workspace) {
  return Workspace.updateMany(trialExtensionFilter, trialExtensionUpdate, { updatePipeline: true })
}
