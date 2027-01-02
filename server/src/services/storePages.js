import {z} from 'zod'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import {enrolled} from '../config/merchantPilot.js'
import {paidActive} from '../config/entitlements.js'

// Typed content only. A page cannot supply markup, CSS, links, product IDs or scripts.
const text=n=>z.string().trim().max(n).regex(/^[^<>\u0000-\u0008\u000b\u000c\u000e-\u001f]*$/u)
const block=z.discriminatedUnion('kind',[
  z.object({kind:z.literal('story'),heading:text(90).min(1),body:text(480).min(1)}).strict(),
  z.object({kind:z.literal('question'),heading:text(90).min(1),body:text(480).min(1)}).strict(),
  z.object({kind:z.literal('catalogue'),heading:text(90).min(1)}).strict(),
  z.object({kind:z.literal('visit'),heading:text(90).min(1)}).strict()
])
const page=z.object({
  slug:z.string().max(48).regex(/^page-[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title:text(60).min(1),intro:text(240),description:text(160),
  look:z.enum(['folio','market','studio']),
  palette:z.enum(['clay','ink','leaf']),
  category:text(80).min(1).optional(),
  photo:z.number().int().min(0).max(4).optional(),
  blocks:z.array(block).min(1).max(8)
}).strict()
export const storePages=z.array(page).max(12).refine(items=>new Set(items.map(item=>item.slug)).size===items.length)

export function pageLimit(workspace,env=process.env){
  if(!workspace||!(workspace.guidedStart==='local'||workspace.mobileLocal)||
    !simpleSetupEnabled(workspace._id,env)||env.LOCAL_STUDIO_ENABLED==='false'||!enrolled(workspace._id,env.STORE_EDITOR_WORKSPACES,env)||
    !enrolled(workspace._id,env.STORE_PAGES_WORKSPACES,env)||!paidActive(workspace,new Date(),env))return 0
  return {starter:1,growth:4,agency:8,enterprise:12}[workspace.plan]||0
}
