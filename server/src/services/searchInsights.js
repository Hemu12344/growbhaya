import {z} from 'zod'

const DAY=86400000
const dateKey=n=>new Date(n).toISOString().slice(0,10)
const calendar=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'})
export function pacificDay(now=new Date()){
 const parts=calendar.formatToParts(now)
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-')
}
export const duration=z.union([z.literal(7),z.literal(28)])
const day=z.iso.date().refine(s=>s>='2000-01-01')
export const cleanText=z.string().trim().min(2)
 .refine(s=>!/(?:^[=+\-]|[<>@\p{Cc}\p{Cf}]|https?:|www\.|(?:\p{N}[.() -]*){6}|\b(?:otp|password|aadhaar|pan number|api key|secret)\b)/iu.test(s))
export const word=cleanText.max(100)
const metric=z.number().int().nonnegative().max(1e12)
const metrics={clicks:metric,impressions:metric,position:z.number().finite().min(1).max(100000).nullable()}
const measured=r=>r.clicks<=r.impressions&&(r.impressions===0?r.position===null:r.position!==null)
export const searchDay=z.object({date:day,...metrics}).strict().refine(measured)
export const searchTerm=z.object({term:word,...metrics}).strict().refine(r=>r.impressions>0&&measured(r))
export const reportData=z.object({
 days:duration,end:day,dates:z.array(searchDay).min(1).max(56),queries:z.array(searchTerm).max(20)
}).strict().refine(x=>{
 // Zod can run object refinements even if the date field has already failed.
 if(!day.safeParse(x.end).success)return false
 const min=shift(x.end,1-2*x.days)
 return new Set(x.dates.map(r=>r.date)).size===x.dates.length&&x.dates.every(r=>r.date>=min&&r.date<=x.end)&&
  new Set(x.queries.map(q=>normalize(q.term))).size===x.queries.length
})
export const normalize=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
export const shift=(date,n)=>dateKey(Date.parse(date)+n*DAY)
export function sitePrefix(raw){
 try{
  const u=new URL(raw)
  if(/[?#]/.test(raw)||!/^https?:$/.test(u.protocol)||u.username||u.password||u.port||u.hash||u.search||
   !/^([a-z0-9-]+\.)+[a-z]{2,63}$/.test(u.hostname)||u.hostname.endsWith('.local')||
   /%2f|%5c/i.test(u.pathname)||u.href.length>500)return null
  if(!u.pathname.endsWith('/'))u.pathname+='/'
  return u.href
 }catch{return null}
}
function summary(rows){
 const impressions=rows.reduce((n,r)=>n+r.impressions,0)
 const clicks=rows.reduce((n,r)=>n+r.clicks,0)
 const sum=rows.reduce((n,r)=>n+r.position*r.impressions,0)
 return {impressions,clicks,ctr:impressions?100*clicks/impressions:null,position:impressions?sum/impressions:null}
}
function segment(index,start,days){
 const points=Array.from({length:days},(_,i)=>index.get(shift(start,i))||null)
 const complete=points.every(Boolean)
 return {start,end:shift(start,days-1),complete,observed:points.filter(Boolean).length,points,
  totals:complete?summary(points):null}
}
export function searchReport(row){
 const {days,end,dates,queries}=row
 const index=new Map(dates.map(d=>[d.date,d]))
 const current=segment(index,shift(end,1-days),days)
 const previous=segment(index,shift(end,1-days*2),days)
 const change={}
 for(const key of ['clicks','impressions','ctr','position']){
  const a=previous.totals?.[key],b=current.totals?.[key]
  change[key]=a==null||b==null?null:b-a
 }
 // Query rows omit anonymised searches. Never reconstruct property totals from them.
 const keywords=queries.map(q=>({...q,ctr:100*q.clicks/q.impressions}))
  .sort((a,b)=>b.impressions-a.impressions||a.ctr-b.ctr)
 return {days,end,current,previous,change,keywords}
}

// Use a single data source for both windows. Skip the entire approval-to-recheck interval.
export function searchImpact(row,approval,verified){
 if(!row||!approval||!verified||+new Date(verified)<=+new Date(approval))return null
 const index=new Map(row.dates.map(d=>[d.date,d]))
 const before=segment(index,shift(pacificDay(approval),-7),7)
 const after=segment(index,shift(pacificDay(verified),1),7)
 return {before,after,comparable:before.complete&&after.complete}
}
