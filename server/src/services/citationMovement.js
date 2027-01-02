import {isIP} from 'node:net'

const week=7*86400000
const knownTypes=new Set(['provider_grounding','provider_citation'])
// Never fetch a supplied URL or forward paths, query strings or source titles.
function parse(value){
 if(typeof value!=='string'||value.length>4096)return null
 try{
  const url=new URL(value)
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null
  const domain=url.hostname.replace(/^www\./,'').replace(/\.$/,'')
  if(isIP(domain)||domain.length>253||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)||
     /\.(localhost|internal|local|lan|home|onion|invalid|arpa)$/.test(domain))return null
  // A provider redirect does not identify its destination.
  if(domain==='vertexaisearch.cloud.google.com'||(domain==='google.com'&&url.pathname==='/url'))return null
  return {domain,shop:url.pathname.match(/^\/p\/([a-z0-9-]+)(?:\/|$)/)?.[1]}
 }catch{return null}
}

export function sourceCollector(website,{now=Date.now(),compare=false,capped=false}={}){
 const site=parse(website)
 const shared=site?.domain==='growbhaya.com'
 const tracked=!!site&&(!shared||!!site.shop)
 const current=[],previous=new Map(),frequency=new Map()
 let eligible=0,grounded=0
 function collect(scan,answer,row){
  const stamp=+new Date(scan.completedAt)
  if(!Number.isFinite(stamp)||stamp<now-2*week||stamp>now)return
  const latest=stamp>=now-week
  if(latest)eligible++
  const model=String(row.model||'').trim()
  const key=JSON.stringify([row.provider,model,row.prompt.trim().normalize('NFC')])
  const items=answer.evidenceType==='search_grounded'&&Array.isArray(answer.sources)?answer.sources:[]
  const domains=new Set()
  let own=false,partial=false
  for(const source of items){
   const ref=knownTypes.has(source?.sourceType)?parse(source.url):null
   if(!ref){partial=true;continue}
   domains.add(ref.domain)
   if(tracked&&(shared?ref.domain===site.domain&&ref.shop===site.shop:
      ref.domain===site.domain||ref.domain.endsWith('.'+site.domain)))own=true
  }
  const supported=domains.size>0
  const cited=!tracked||!supported||(!own&&partial)?null:own
  if(!latest){
   if(compare)previous.set(key,previous.has(key)?null:cited)
   return
  }
  frequency.set(key,(frequency.get(key)||0)+1)
  if(!supported)return
  grounded++
  if(current.length>=100)return
  current.push({key,provider:row.provider,model:model.slice(0,100),prompt:row.prompt.slice(0,400),at:scan.completedAt,
    domains:[...domains].slice(0,20),more:Math.max(0,domains.size-20),names:row.names.slice(0,10),mentioned:row.hit,cited})
 }
 function result(){
  const rows=current.map(({key,...row})=>{
   const prior=previous.get(key)
   const matched=compare&&!capped&&row.model&&!/^unknown$/i.test(row.model)&&row.cited!==null&&typeof prior==='boolean'&&frequency.get(key)===1
   const change=!matched?null:row.cited?prior?'kept':'gained':prior?'lost':'absent'
   return {...row,change}
  })
  return {eligible,grounded,tracked,capped,compare,start:new Date(now-week),end:new Date(now),rows}
 }
 return {collect,result}
}
