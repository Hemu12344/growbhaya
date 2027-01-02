import mongoose from 'mongoose'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import {enrolled} from '../config/merchantPilot.js'
import {getPlanStatus} from '../config/entitlements.js'

const slots={trial:3,starter:5,growth:10,agency:20,enterprise:30}
export const maxDrafts=Math.max(...Object.values(slots))
export const storageDays=30

export function draftLimit(workspace,env=process.env){
 const id=workspace?._id
 if(!simpleSetupEnabled(id,env)||!enrolled(id,env.SHOP_HISTORY_WORKSPACES,env)||
   !enrolled(id,env.SITE_STORAGE_WORKSPACES,env)||!getPlanStatus(workspace,new Date(),env).allowed)return 0
 return slots[workspace.plan]||0
}
const assetSchema=new mongoose.Schema({
 workspaceId:{type:mongoose.Schema.Types.ObjectId,required:true},
 businessId:{type:mongoose.Schema.Types.ObjectId,required:true},
 page:{type:mongoose.Schema.Types.ObjectId,required:true},
 digest:{type:String,required:true},
 data:{type:String,required:true,select:false},
 bytes:{type:Number,required:true},
 expiresAt:{type:Date,required:true}
})
assetSchema.index({workspaceId:1,businessId:1,page:1,digest:1},{unique:true})
assetSchema.index({expiresAt:1},{expireAfterSeconds:0})
const Asset=mongoose.model('ShopVersionAsset',assetSchema)
const digest=value=>createHash('sha256').update(value).digest('hex')
const mapImages=(profile,map)=>({...profile,
 ...(profile.logo?{logo:map(profile.logo)}:{}),
 ...(profile.photos?{photos:profile.photos.map(p=>({...p,src:map(p.src)}))}:{})
})

// Internal references are never accepted as owner input or served to a browser.
// Reuse bytes only inside this exact business, page and workspace.
export function packDraft(draft){
 const assets=new Map()
 const profile=mapImages(draft,value=>{
  const key=digest(value)
  assets.set(key,value)
  return key
 })
 return {profile,assets}
}
export async function readDraft(scope,version,session=null){
 if(version.kind!=='draft')return version.profile
 if(!Array.isArray(version.mediaKeys))return null
 const rows=await Asset.find({...scope,digest:{$in:version.mediaKeys},expiresAt:{$gt:new Date()}})
   .select('digest +data').session(session).lean()
 const assets=new Map(rows.filter(x=>digest(x.data)===x.digest).map(x=>[x.digest,x.data]))
 if(assets.size!==version.mediaKeys.length)return null
 let missing=false
 const profile=mapImages(version.profile,key=>{
  if(!assets.has(key))missing=true
  return assets.get(key)
 })
 return missing?null:profile
}

export async function savePreviousDraft(Version,scope,page,next,limit,session){
 if(!limit||!page.draft||isDeepStrictEqual(page.draft,next))return null
 const savedAt=new Date()
 const filter={...scope,kind:'draft'}
 const previous=await Version.find({...filter,expiresAt:{$gt:savedAt}})
   .select('mediaKeys revision').sort({revision:-1}).session(session).lean()
 // A downgrade never removes unexpired copies to meet the smaller plan.
 if(previous.length>limit)return {paused:true}
 const {profile,assets}=packDraft(page.draft)
 const expiresAt=new Date(+savedAt+storageDays*86400000)
 for(const [key,data] of assets){
  await Asset.updateOne({...scope,digest:key},{$setOnInsert:{data,bytes:Buffer.byteLength(data)},
    $max:{expiresAt}},{session,upsert:true})
 }
 await Version.create([{...filter,profile,revision:page.revision,savedAt,expiresAt,
   name:page.draft.name,mediaKeys:[...assets.keys()]}],{session})
 const retained=previous.slice(0,limit-1)
 const keep=[...assets.keys(),...retained.flatMap(v=>v.mediaKeys)]
 await Version.deleteMany({...filter,revision:{$nin:[page.revision,...retained.map(v=>v.revision)]}},{session})
 await Asset.deleteMany({...scope,digest:{$nin:keep}},{session})
 return {archivedRevision:page.revision}
}

// Count site payload only. This is an informational estimate, never a bill.
export async function storageSummary(scope,page,versions,limit,session){
 const mediaKeys=[...new Set(versions.flatMap(v=>v.mediaKeys||[]))]
 const assets=await Asset.find({...scope,digest:{$in:mediaKeys}}).select('bytes').session(session).lean()
 const mediaBytes=assets.reduce((n,a)=>n+a.bytes,0)
 const historyBytes=versions.reduce((n,row)=>n+row.profileBytes,mediaBytes)
 const size=profile=>profile?mongoose.mongo.BSON.calculateObjectSize(profile):0
 const count=versions.filter(v=>v.kind==='draft').length
 return {limit,count,days:storageDays,paused:count>limit,mediaCount:assets.length,mediaBytes,
   draftBytes:size(page.draft),liveBytes:size(page.live),historyBytes}
}
