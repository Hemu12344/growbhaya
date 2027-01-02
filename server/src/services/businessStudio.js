import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import {pageLimit} from './storePages.js'

// The client and the design providers receive the same closed list. Only the
// workspace's current entitlement authorizes a write, including a restore.
export const shopIndustry=z.enum(['retail','craft','beauty','food','care','learn','fitness','fashion','service','other',
 'stay','property','supplier','events','portfolio','software','community','travel','vehicle','professional'])
export const studioMark=z.enum(['landscape','making','sound','signature'])
const choices={
 scene:['spread','poster','showroom'],
 tone:['sand','bloom','pine','lake','spice','night','violet'],
 font:['book','clean','display'],
 frame:['soft','arch','round','cut'],
 motion:['still','rise','curtain','drift'],
 focus:['center','top','bottom','left','right'],
}
const fields=Object.fromEntries(Object.entries(choices).map(([key,list])=>[key,z.enum(list)]))
export const visualSchema=z.object({...fields,photo:z.number().int().min(0).max(4).optional()}).strict()
export const fulfillmentSchema=z.enum(['arrange','pickup','delivery','both'])
export function visualAccess(workspace,env=process.env){
 if(!pageLimit(workspace,env)||!enrolled(workspace._id,env.BUSINESS_STUDIO_WORKSPACES,env))return null
 const basic=workspace.plan==='starter', premium=workspace.plan==='growth'
 return {...choices,scene:choices.scene.slice(0,basic?2:3),frame:choices.frame.slice(0,basic?2:premium?3:4),
  font:choices.font.slice(0,basic?2:3),motion:choices.motion.slice(0,basic?1:premium?2:4),focus:choices.focus.slice(0,basic?1:5)}
}
export function businessStudioError(site,workspace,env=process.env){
 if(!site?.visual&&!site?.fulfillment)return null
 const access=visualAccess(workspace,env)
 if(!access||!site.enabled)return 'Business-specific website tools are unavailable. Your published version is unchanged.'
 if(site.visual&&Object.entries(access).some(([key,list])=>!list.includes(site.visual[key])))
  return 'Choose visual settings included in the current subscription before saving.'
 if(site.fulfillment&&(workspace.plan==='starter'||!['manual','online'].includes(site.commerce?.mode)))
  return 'Choose an eligible store before setting order fulfilment.'
 return null
}

// Missing field is the original published checkout contract. A new selection
// narrows both quotes and new orders. Existing receipts remain retrievable.
export function fulfillmentMethods(site){
 switch(site?.fulfillment){
  case undefined:return ['arrange','pickup','delivery']
  case 'both':return ['pickup','delivery']
  case 'pickup':case 'delivery':case 'arrange':return [site.fulfillment]
  default:return []
 }
}
export function artDirection(access){
 if(!access)return undefined
 const {scene,frame,motion,font}=access
 return {scene,frame,motion,font}
}
