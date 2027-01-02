import {compareProgress} from './growthProgress.js'
import {buildSEOActionPlan} from './seoScoring.js'

const measured=c=>['needs_attention','passed'].includes(c?.status)
const excerpt=c=>String(c?.observation??'').trim().slice(0,300)
function index(checks){
 const map=new Map()
 for(const c of checks||[]){
  if(c.key)map.set(c.key,map.has(c.key)?null:c)
 }
 return map
}
export function comparableAudits(base,current,anchor){
 if(!base?.requestedUrl||!base.url||!Number.isInteger(base.auditVersion)||base.requestedUrl!==current?.requestedUrl)return false
 try{return compareProgress('website',base,current,anchor).eligible}
 catch{return false}
}
export function auditMovement(current,base){
 if(current?.httpStatus!==200)return null
 const now=index(current.checks), prior=index(base?.checks)
 const compare=comparableAudits(base,current)
 const issues=buildSEOActionPlan([...now.values()].filter(Boolean))
 const rows=[]
 let matched=0
 for(const key of new Set([...issues.map(c=>c.key),...now.keys(),...prior.keys()])){
  const item=now.get(key), prev=prior.get(key)
  const canCompare=compare&&measured(item)&&measured(prev)
  if(canCompare)matched++
  let state='unmeasured'
  if(item?.status==='needs_attention')state=!canCompare?'open':prev.status==='passed'?'regressed':'remaining'
  if(item?.status==='passed')state=canCompare&&prev.status==='needs_attention'?'fixed':'passing'
  rows.push({key,title:item?.title||prev?.title||key,state,
    ...(canCompare?{before:excerpt(prev)}:{}),...(measured(item)?{after:excerpt(item)}:{})})
 }
 const rank={high:0,medium:1,low:2}
 const state=new Map(rows.map(row=>[row.key,row.state]))
 issues.sort((a,b)=>rank[a.priority]-rank[b.priority]||
   Number(state.get(b.key)==='regressed')-Number(state.get(a.key)==='regressed'))
 const position=new Map(issues.map(({key},i)=>[key,i]))
 rows.sort((a,b)=>(position.get(a.key)??rows.length)-(position.get(b.key)??rows.length))
 return {checks:issues.map(({key,title,priority,recommendation})=>({
    key,title,priority,observation:excerpt(now.get(key)),action:recommendation
  })),movement:{previousAt:base?.auditedAt||null,matched,rows}}
}
