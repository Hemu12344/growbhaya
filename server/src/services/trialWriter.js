import {extraWriters} from './studioAgent.js'
import {hasDesignBudget} from './aiSpend.js'
import {getPlanStatus} from '../config/entitlements.js'
import {verificationStep} from './registrationChecks.js'
import {writerStatus} from './studioStatus.js'
import {websiteDraftProviders} from './growthAdvisor.js'
// A trial can use one budgeted writer. Never route to a paid fallback on failure.
export function trialWriter(req){
 const {workspace:w,workspaceId:id,user,workspaceRole}=req
 if(!w||w.plan!=='trial'||w.trialVersion!=='verified-v2'||!getPlanStatus(w).allowed||
  workspaceRole!=='owner'||!user?._id||String(w.owner)!==String(user._id)||verificationStep(user)||
  !id||String(id)!==String(w._id)||process.env.STUDIO_AGENT_ENABLED==='false')return null
 return [...websiteDraftProviders(),...extraWriters(id)].find(c=>!['credentials','unknown-model'].includes(writerStatus(c.provider))&&hasDesignBudget(id,'trial',c.provider,c.model))||null
}
