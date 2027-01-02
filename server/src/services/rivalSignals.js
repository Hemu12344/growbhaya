// Rows come from geoBoard's unbranded, completed provider answers. A competitor
// name is eligible only after the answer match and business approval both pass.
import {word,pacificDay,shift} from './searchInsights.js'
export function rivalSignals(board,approved,days,end=shift(pacificDay(),-1)){
 if(!board.deep)return null
 const start=shift(end,1-days),first=shift(start,-days)
 const current=[],before=new Map(),counts=new Map()
 const names=[...new Set(approved.map(c=>c.name).filter(Boolean))]
 const observed=new Map()
 for(const row of board.rows){
  if(!row.date||!Number.isFinite(+new Date(row.date)))continue
  const date=pacificDay(new Date(row.date))
  if(date<first||date>end)continue
  const model=String(row.model||'').trim()
  const key=JSON.stringify([row.provider,model,row.evidence,row.prompt.trim().normalize('NFC')])
  if(date<start){
   before.set(key,before.has(key)?null:row)
   continue
  }
  counts.set(key,(counts.get(key)||0)+1)
  current.push({key,row,model})
  for(const name of row.names)observed.set(name,(observed.get(name)||0)+1)
 }
 const capped=board.scans>=20
 const pairs=current.flatMap(({key,row,model})=>{
  const prior=before.get(key)
  return !capped&&prior&&model&&!/^unknown$/i.test(model)&&counts.get(key)===1?[[prior,row]]:[]
 })
 const hits=(row,name)=>name===null?row.hit:row.names.includes(name)
 const stats=name=>({
  name,total:current.length,mentions:current.filter(({row})=>hits(row,name)).length,
  missed:name===null?null:current.filter(({row})=>!row.hit&&hits(row,name)).length,
  before:pairs.length?pairs.filter(([r])=>hits(r,name)).length:null,
  after:pairs.length?pairs.filter(([,r])=>hits(r,name)).length:null
 })
 const rivals=names.sort((a,b)=>(observed.get(b)||0)-(observed.get(a)||0)||a.localeCompare(b))
 const gaps=current.flatMap(({row,model})=>{
  if(row.hit||!row.names.length||!word.safeParse(row.prompt).success)return []
  return [{provider:row.provider,model:model.slice(0,80),question:row.prompt,names:row.names.slice(0,8),date:pacificDay(new Date(row.date)),grounded:row.evidence==='grounded'}]
 }).slice(0,12)
 return {days,capped,at:end,matched:pairs.length,own:stats(null),rivals:rivals.slice(0,20).map(stats),approved:names.length,gaps}
}
