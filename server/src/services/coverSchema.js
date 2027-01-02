import {z} from 'zod'
import {paidActive} from '../config/entitlements.js'
// No HTML, third-party URLs, scripts, absolute page positioning or payment overlays.
const color=z.string().regex(/^#[0-9a-f]{6}$/i)
export const text=z.string().trim().min(1).max(128).refine(s=>!/[<>\p{Cc}\p{Cf}]/u.test(s))
const percent=z.number().int().min(0).max(100)
const box=z.tuple([percent,percent,percent,percent]).refine(([x,y,w,h])=>w>=8&&h>=6&&x+w<=100&&y+h<=100)
const layer=z.object({
 kind:z.enum(['title','copy','action','mark','photo']),text,color,
 phone:box,tablet:box,desktop:box,
 size:z.number().int().min(1).max(10),align:z.enum(['left','center','right']),
 photo:z.number().int().min(0).max(4).optional()
}).strict().refine(n=>(n.kind==='photo')===(n.photo!==undefined)&&
 (n.kind!=='mark'||Array.from(n.text).length<=4)&&(n.kind!=='action'||n.text.length<=36))
export const canvas=z.object({
 paper:color,accent:color,font:z.enum(['serif','sans','mono']),symbol:z.enum(['orbit','spark','tile','leaf']),
 layers:z.array(layer).min(1).max(12)
}).strict().refine(s=>s.layers.filter(n=>n.kind==='title').length===1&&
 s.layers.filter(n=>n.kind==='action').length<=1&&s.layers.filter(n=>n.kind==='mark').length<=1)
export const canvasLimit=w=>paidActive(w)&&process.env.RESPONSIVE_STUDIO!=='false'?
 ({starter:5,growth:8,agency:12,enterprise:12}[w.plan]||0):0
// Only internal content routes are eligible. Checkout, tracking, accounts and policies remain fixed.
const page=z.union([z.enum(['home','services','about','gallery','faq','contact','shop','book']),
 z.string().max(48).regex(/^page-[a-z0-9]+(?:-[a-z0-9]+)*$/)])
export const compositions=z.array(z.object({
 id:z.uuid(),page,position:z.enum(['before','after']),destination:page.optional(),design:canvas,
 hidden:z.boolean().optional()
}).strict()).max(24).refine(a=>a.length===new Set(a.map(s=>s.id)).size)
export const sectionLimit=w=>canvasLimit(w)?({starter:3,growth:10,agency:16,enterprise:24}[w.plan]||0):0
export function sectionError(p){
 const site=p?.website
 const pages=new Set(['home','services','about','contact',...(site?.pages||[]).map(a=>a.slug)])
 if(site?.gallery&&p.photos?.length)pages.add('gallery')
 if(site?.faq?.length)pages.add('faq')
 if(site?.booking)pages.add('book')
 if(['manual','online'].includes(site?.commerce?.mode))pages.add('shop')
 for(const s of site?.compositions||[]){
  if(!pages.has(s.page)||s.destination&&(!pages.has(s.destination)||s.destination===s.page))return 'Choose a different available page for each section and button.'
  if(s.design.layers.some(n=>n.kind==='action')!==!!s.destination)return 'Choose a page for every section button.'
  if(s.design.layers.some(n=>n.kind==='photo'&&!p.photos?.[n.photo]))return 'A photo used by a section is missing.'
 }
}
export function legible(design){
 function lum(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12:((n+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
 }
 return design.layers.every(node=>{
  const background=['action','mark'].includes(node.kind)?design.accent:design.paper
  const a=lum(background),b=lum(node.color)
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5
 })
}
export function canvasError(site,w){
 if(site?.compositions?.length&&(!site.enabled||site.collection||site.compositions.length>sectionLimit(w)||
    site.compositions.some(s=>s.design.layers.length>canvasLimit(w))))
   return 'Review section and layer limits for this plan.'
 if(!site?.canvas)return
 if(!site.enabled||site.collection||site.canvas.layers.length>canvasLimit(w))return 'Choose a supported website and layer count before saving your cover.'
}
