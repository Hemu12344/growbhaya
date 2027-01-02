import mongoose from 'mongoose'

export const trafficSources=['Direct','Search','Social','Referral','Other']
export const siteSections=['home','services','about','gallery','faq','contact','shop','book','cart','track','custom']
const schema=new mongoose.Schema({
 workspaceId:mongoose.Schema.Types.ObjectId,businessId:mongoose.Schema.Types.ObjectId,
 visit:String,started:{type:Date,default:Date.now,expires:35*86400},converted:Boolean,
 source:{type:String,enum:trafficSources},sections:[{type:String,enum:siteSections}],
 marketChannel:{type:String,enum:['link','qr']},ordered:Boolean
})
schema.index({workspaceId:1,businessId:1,visit:1},{unique:true})
schema.index({workspaceId:1,businessId:1,started:1})
export const SiteVisit=mongoose.model('SiteVisit',schema)

export async function recordVisit({workspaceId,businessId},visit,converted=false,{source,section,ordered=false,session,marketChannel}={}){
 const key={workspaceId,businessId,visit}
 const set={...(converted?{converted:true}:{}),...(ordered?{ordered:true}:{})}
 const op={$setOnInsert:{started:new Date(),...(marketChannel?{marketChannel}:{}),...(source?{source}:{})},...(Object.keys(set).length?{$set:set}:{}),...(section?{$addToSet:{sections:section}}:{})}
 try{await SiteVisit.updateOne(key,op,{upsert:true,session,setDefaultsOnInsert:false})}
 catch(e){
  if(e.code!==11000||session)throw e
  const update={...(Object.keys(set).length?{$set:set}:{}),...(section?{$addToSet:{sections:section}}:{})}
  if(Object.keys(update).length)await SiteVisit.updateOne(key,update)
 }
}

export async function detailedTotals({workspaceId,businessId},days){
 const since=new Date(Date.now()-days*86400000)
 const [data]=await SiteVisit.aggregate([
  {$match:{marketChannel:{$exists:false},workspaceId:new mongoose.Types.ObjectId(workspaceId),businessId:new mongoose.Types.ObjectId(businessId),started:{$gte:since}}},
  {$facet:{
   counts:[{$group:{_id:null,visits:{$sum:1},converted:{$sum:{$cond:['$converted',1,0]}},ordered:{$sum:{$cond:['$ordered',1,0]}}}}],
   daily:[{$group:{_id:{$dateToString:{format:'%Y-%m-%d',date:'$started'}},visits:{$sum:1},enquiries:{$sum:{$cond:['$converted',1,0]}},orders:{$sum:{$cond:['$ordered',1,0]}}}},{$sort:{_id:1}}],
   sources:[{$group:{_id:{$ifNull:['$source','Unknown']},visits:{$sum:1}}},{$sort:{visits:-1}}],
   sections:[{$unwind:'$sections'},{$group:{_id:'$sections',visits:{$sum:1}}},{$sort:{visits:-1}}]
  }}
 ])
 const counts=data?.counts?.[0]
 return {visits:counts?.visits||0,converted:counts?.converted||0,ordered:counts?.ordered||0,daily:data?.daily||[],sources:data?.sources||[],sections:data?.sections||[]}
}

export async function totals({workspaceId,businessId},days){
 const [counts]=await SiteVisit.aggregate([
  {$match:{marketChannel:{$exists:false},workspaceId:new mongoose.Types.ObjectId(workspaceId),businessId:new mongoose.Types.ObjectId(businessId),
   started:{$gte:new Date(Date.now()-days*86400000)}}},
  {$group:{_id:null,visits:{$sum:1},converted:{$sum:{$cond:['$converted',1,0]}}}}
 ])
 return {visits:counts?.visits||0,converted:counts?.converted||0}
}
