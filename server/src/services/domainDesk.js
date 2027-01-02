import mongoose from 'mongoose'
import {randomBytes} from 'node:crypto'
import {resolveTxt,resolveCname} from 'node:dns/promises'
import {rateLimit} from 'express-rate-limit'
import {z} from 'zod'
import Business from '../models/Business.js'
import Workspace from '../models/workspace.js'
import {websiteTier} from './premiumWebsite.js'

const hostname=z.string().toLowerCase().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$/).refine(s=>!/(^|\.)growbhaya\.com$/.test(s))
const schema=new mongoose.Schema({_id:String,workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
 host:String,token:String,state:String,provider:String,claimed:String,checkedAt:Date,revision:Number,lock:Date},
 {timestamps:true})
schema.index({claimed:1},{unique:true,sparse:true})
const Domain=mongoose.model('BusinessDomain',schema)
const key=s=>String(s.workspaceId)+'-'+s.businessId
const scoped=(s,e)=>String(s.workspaceId)===e.DOMAIN_WORKSPACE_ID&&String(s.businessId)===e.DOMAIN_BUSINESS_ID
function enabled(s,e=process.env){
 return e.GROWBHAYA_PILOT_STAGING!=='true'&&scoped(s,e)&&e.DOMAIN_ACTIVATION==='approved'&&/^[0-9a-f]{32}$/.test(e.DOMAIN_ZONE||'')&&
  !!e.DOMAIN_TOKEN&&/^([a-z0-9-]+\.)+growbhaya\.com$/.test(e.DOMAIN_TARGET||'')
}
export async function setupHostname(d,{txt=resolveTxt,cname=resolveCname,http=fetch,env=process.env}={}){
 if(!enabled(d,env)||!hostname.safeParse(d.host).success)throw Error('Activation unavailable')
 const entries=await txt('_growbhaya.'+d.host)
 if(!entries.some(x=>x.join('')===d.token))throw Error('Proof missing')
 const cf=async(zone,path,body,token=env.DOMAIN_TOKEN)=>{
  const r=await http('https://api.cloudflare.com/client/v4/zones/'+zone+'/'+path,{
   method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(7000),
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   ...(body?{body:JSON.stringify(body)}:{})})
  if(!r.ok)throw Error('Provider rejected request')
  const result=await r.json()
  if(!result.success)throw Error('Review domain')
  return result.result
 }
 const records=await cname(d.host).catch(e=>{if(['ENODATA','ENOTFOUND'].includes(e.code))return [];throw e})
 if(!records.length&&env.DOMAIN_DNS_HOST===d.host&&env.DOMAIN_DNS_TOKEN&&/^[0-9a-f]{32}$/.test(env.DOMAIN_DNS_ZONE||'')){
  // Create-only on the verified hostname. Never overwrite existing DNS.
  await cf(env.DOMAIN_DNS_ZONE,'dns_records',{name:d.host,type:'CNAME',content:env.DOMAIN_TARGET,proxied:false,ttl:300},env.DOMAIN_DNS_TOKEN)
  return {state:'dns'}
 }
 if(records.length!==1||records[0].toLowerCase().replace(/\.$/,'')!==env.DOMAIN_TARGET)throw Error('CNAME missing')
 let record
 if(d.provider)record=await cf(env.DOMAIN_ZONE,'custom_hostnames/'+d.provider)
 else{
  const existing=await cf(env.DOMAIN_ZONE,'custom_hostnames?hostname='+encodeURIComponent(d.host))
  if(existing.length)throw Error('Review existing binding')
  record=await cf(env.DOMAIN_ZONE,'custom_hostnames',{hostname:d.host,ssl:{method:'http',type:'dv'}})
 }
 if(record.hostname!==d.host||!/^[a-f0-9-]{32,36}$/.test(record.id))throw Error('Invalid binding')
 return {provider:record.id,state:record.status==='active'&&record.ssl?.status==='active'?'active':'tls'}
}
export async function domainLookup(req,res){
 const host=hostname.safeParse(req.params.host)
 if(!host.success)return res.sendStatus(404)
 const d=await Domain.findOne({claimed:host.data,state:'active',checkedAt:{$gt:new Date(Date.now()-86400000)}}).lean()
 if(!d||!enabled(d))return res.sendStatus(404)
 const {workspaceId,businessId}=d
 const w=await Workspace.findOne({_id:workspaceId,status:'active'}).lean()
 if(websiteTier(w)!=='advanced'||!await Business.exists({_id:businessId,workspaceId,isActive:true}))return res.sendStatus(404)
 const page=await mongoose.model('Presence').findOne({workspaceId,businessId,'live.website.enabled':true}).select('slug').lean()
 if(!page||!/^[a-f0-9]{24}$/.test(page.slug))return res.sendStatus(404)
 res.json({slug:page.slug})
}
export async function domainStatus(scope){
 if(!enabled(scope))return 'off'
 const d=await Domain.findById(key(scope)).select('state claimed checkedAt').lean()
 if(d?.state==='active'&&d.claimed&&+d.checkedAt>Date.now()-86400000)return 'checked'
 return 'pending'
}
function view(d,s){
 const available=enabled(s)
 return {available,target:available?process.env.DOMAIN_TARGET:null,...(d?{host:d.host,state:d.state,proof:d.token,revision:d.revision,auto:available&&d.host===process.env.DOMAIN_DNS_HOST&&!!process.env.DOMAIN_DNS_TOKEN}:{revision:0})}
}
export function registerDomains(router){
 router.get('/:business/domain',async(req,res)=>{
  if(!req.isOwner)return res.sendStatus(403)
  res.json(view(await Domain.findById(key(req.ops)).lean(),req.ops))
 })
 const input=z.discriminatedUnion('action',[
  z.object({action:z.literal('start'),host:hostname,revision:z.number().int().nonnegative()}).strict(),
  z.object({action:z.enum(['connect','pause']),approved:z.literal(true),revision:z.number().int().positive()}).strict()
 ])
 router.post('/:business/domain',rateLimit({windowMs:60000,limit:6}),async(req,res)=>{
  if(!req.isOwner)return res.sendStatus(403)
  const p=input.safeParse(req.body)
  if(!p.success)return res.sendStatus(400)
  const _id=key(req.ops),{action,host,revision}=p.data
  const filter={_id,revision,$or:[{lock:{$exists:false}},{lock:{$lt:new Date()}}]}
  try{
   if(action==='start'){
    const d=await Domain.findOneAndUpdate({...filter,claimed:{$exists:false}},
     {$set:{host,token:'gb-'+randomBytes(24).toString('hex'),...req.ops,state:'verify'},$inc:{revision:1}},
     {upsert:revision===0,returnDocument:'after'})
    return d?res.json(view(d,req.ops)):res.sendStatus(409)
   }
   if(action==='pause'){
    const d=await Domain.findOneAndUpdate(filter,{$set:{state:'paused'},$inc:{revision:1}},{returnDocument:'after'})
    return d?res.json(view(d,req.ops)):res.sendStatus(409)
   }
   if(!enabled(req.ops)||!await mongoose.model('Presence').exists({...req.ops,'live.website.enabled':true}))return res.sendStatus(409)
   const d=await Domain.findOneAndUpdate(filter,{$set:{lock:new Date(Date.now()+90000)},$inc:{revision:1}},{returnDocument:'after'})
   if(!d)return res.sendStatus(409)
   const current={_id,revision:d.revision}
   try{
    const result=await setupHostname(d)
    const saved=await Domain.findOneAndUpdate(current,{$set:{...result,claimed:d.host,checkedAt:new Date()},$unset:{lock:1}},{returnDocument:'after'})
    return saved?res.json(view(saved,req.ops)):res.sendStatus(409)
   }catch{
    await Domain.updateOne(current,{$unset:{lock:1},$set:{state:'verify'}})
    return res.status(409).json({message:'Verify TXT, CNAME and provider configuration. Refresh before checking again.'})
   }
  }catch(e){if(e.code===11000)return res.sendStatus(409);throw e}
 })
}

// Recheck only a binding already approved by the owner. Never re-create a deleted CNAME.
export async function refreshDomain(){
 const scope={workspaceId:process.env.DOMAIN_WORKSPACE_ID,businessId:process.env.DOMAIN_BUSINESS_ID}
 if(!enabled(scope))return
 const row=await Domain.findOne({...scope,state:{$in:['active','tls','dns']},$or:[{lock:{$exists:false}},{lock:{$lt:new Date()}}]}).lean()
 if(!row||row.host!==row.claimed)return
 const filter={_id:row._id,revision:row.revision,state:row.state,$or:[{lock:{$exists:false}},{lock:{$lt:new Date()}}]}
 if(!await Business.exists({_id:scope.businessId,workspaceId:scope.workspaceId,isActive:true})||
    websiteTier(await Workspace.findOne({_id:scope.workspaceId,status:'active'}).lean())!=='advanced'||
    !await mongoose.connection.collection('presences').findOne({businessId:row.businessId,workspaceId:row.workspaceId,'live.website.enabled':true},{projection:{_id:1}}))return
 const reserved=await Domain.findOneAndUpdate(filter,{$set:{lock:new Date(Date.now()+90000)}})
 if(!reserved)return
 const current={_id:row._id,revision:row.revision,state:row.state}
 try{
  const result=await setupHostname(row,{env:{...process.env,DOMAIN_DNS_TOKEN:''}})
  await Domain.updateOne(current,{$set:{...result,checkedAt:new Date()},$unset:{lock:1}})
 }catch{
  await Domain.updateOne(current,{$unset:{lock:1}})
  throw Error('Domain check failed')
 }
}
