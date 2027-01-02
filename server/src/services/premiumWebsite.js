import {canvasError} from './coverSchema.js'
import {enrolled} from '../config/merchantPilot.js'
import {visualAccess,businessStudioError} from './businessStudio.js'
import {pageLimit} from './storePages.js'
import { paidActive } from '../config/entitlements.js'
export const websiteTier = (workspace, now = new Date(), env = process.env) => {
  if (!paidActive(workspace, now, env)) return 'basic'
  return ['growth', 'agency', 'enterprise'].includes(workspace.plan) ? 'advanced' : 'premium'
}
// Additive visual options. Existing paid templates and previously published
// sites remain readable. A save, restore or quote checks the current plan.
export function collectionAccess(workspace,env=process.env){
  return Boolean(['agency','enterprise'].includes(workspace?.plan)&&pageLimit(workspace,env)&&
    enrolled(workspace._id,env.STORE_COLLECTION_WORKSPACES,env))
}
export function designAccess(workspace,now=new Date(),env=process.env) {
  const plan=paidActive(workspace,now,env)?workspace.plan:'trial'
  const finishes=['classic']
  if(['agency','enterprise'].includes(plan))finishes.push('signature')
  if(plan==='enterprise')finishes.push('showcase')
  const pages=pageLimit(workspace,env)
  const visuals=visualAccess(workspace,env)
  return {plan,finishes,...(collectionAccess(workspace,env)?{collection:true}:{}),...(visuals?{visuals}:{}),...(pages?{pages}:{})}
}
export function premiumError(website, tier, workspace) {
  if(website?.collection&&(!collectionAccess(workspace)||tier!=='advanced'||!website.enabled||
    website.collection!=='editorial'||!['manual','online'].includes(website.commerce?.mode)))
    return 'The collection layout requires an eligible local Max or Enterprise store. Your published version is unchanged.'
  const error=canvasError(website,workspace)||businessStudioError(website,workspace)
  if(error)return error
  if(website?.pages?.length&&(!website.enabled||website.pages.length>pageLimit(workspace)))
    return 'Extra pages are unavailable or exceed your plan. Your saved and published versions are unchanged.'
  if(website?.finish&&(!website.enabled||!designAccess(workspace).finishes.includes(website.finish)))
    return 'Select an available website style for your plan. Your published version is unchanged.'
  if (!website?.enabled) return null
  if (tier === 'basic') return 'A paid plan is required to publish or save the premium website.'
  if (tier !== 'advanced' && (website.gallery || website.booking || (website.commerce?.mode&&website.commerce.mode!=='enquiry') || website.faq?.length || website.services?.some(s => s.description)))
    return 'Store, detailed services, gallery, bookings and FAQs require Growth or higher. Your previously published website is unchanged.'
  return null
}
