import {getPlanStatus,hasTool} from '../config/entitlements.js'
import {verificationStep} from './registrationChecks.js'

// Presentation is a subset of the server grants. A public URL is never a role.
export function trialAudit(req,now=new Date()){
 const w=req.workspace
 return w?.plan==='trial'&&w.trialVersion==='verified-v2'&&Boolean(w.trialStartsAt)&&
  ['web','team'].includes(w.guidedStart)&&req.workspaceRole==='owner'&&!!req.user?._id&&
  String(w.owner)===String(req.user._id)&&String(req.workspaceId)===String(w._id)&&
  !verificationStep(req.user)&&getPlanStatus(w,now).allowed
}
export function customerAccess(req,now=new Date()){
 const {workspace:w,user,workspaceId,workspaceRole:role}=req
 if(!w?._id||!user?._id||!workspaceId||String(workspaceId)!==String(w._id)||verificationStep(user))return null
 if(!user.memberships?.some(m=>m.status==='active'&&String(m.workspace)===String(w._id)&&m.role===role))return null
 if(role==='owner'&&String(w.owner)!==String(user._id))return null
 const journey=w.guidedStart
 if(!['local','web','team'].includes(journey)||w.status!=='active')return null
 const active=getPlanStatus(w,now).allowed
 const manager=['owner','admin','agency_manager'].includes(role)
 const canManage=manager&&active
 return {journey,active,role,manage:canManage,portfolio:canManage&&journey==='team'&&hasTool(w,'portfolio',now),
  audit:canManage&&(trialAudit(req,now)||hasTool(w,'website_audit',now)),readOnly:!active||role==='client_viewer'}
}
