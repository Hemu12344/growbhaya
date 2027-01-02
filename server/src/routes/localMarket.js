import {canvasLimit} from '../services/coverSchema.js'
import {createHash,randomBytes} from 'node:crypto'
import mongoose from 'mongoose'
import {rateLimit} from 'express-rate-limit'
import Business from '../models/Business.js'
import Workspace from '../models/workspace.js'
import Audit from '../models/PlatformAudit.js'
import {z} from 'zod'
import {recordVisit} from './siteStats.js'
import {Lead} from './leads.js'
import {storeDesigner} from '../services/actionDesign.js'
import {presentationEnabled} from '../services/presentation.js'
import {isDeepStrictEqual} from 'node:util'
import {enrolled} from '../config/merchantPilot.js'
import {firstWebsiteAllowed} from '../services/firstWebsite.js'
import {cataloguePreview,marketPlan,hasMarket,initialListing,change,listing,enquiry,enquiryNotes} from '../services/localMarket.js'

// One record per business. No backfill or change to a hosted page or billing.
const {ObjectId,Mixed}=mongoose.Schema.Types
const Market=mongoose.model('LocalMarket',new mongoose.Schema({
  _id:ObjectId,workspace:ObjectId,owner:ObjectId,slug:{type:String,unique:true},
  draft:Mixed,live:Mixed,revision:Number,version:Number,
},{timestamps:true}))
const missing=res=>res.status(404).json({code:'MARKET_UNAVAILABLE'})
const stale=res=>res.status(409).json({code:'MARKET_CHANGED'})
const scope=req=>({_id:req.pageScope.businessId,workspace:req.workspaceId,owner:req.user._id})
export function ownerCatalogue(req){
  return Market.findOne(scope(req)).select('draft live slug').lean()
}
const selectionVersion=m=>m.live&&m.version&&enrolled(m.workspace,process.env.LOCAL_SELECTION_WORKSPACES)
  ?{selectionVersion:m.version}:{}
const view=(m,plan)=>({...selectionVersion(m),plan,draft:m.draft,revision:m.revision,live:m.live||null,
  visible:Boolean(m.live&&m.live.items.length<=plan.limit),slug:m.live?m.slug:null})
function owner(req,res,next){
  res.set('Cache-Control','no-store')
  if(req.entryChannel==='website'||!req.localShop||!hasMarket(req.workspace)||req.workspaceRole!=='owner'||
    String(req.workspace.owner)!==String(req.user._id))return missing(res)
  next()
}
async function visible(req,res,next){
  res.set('Cache-Control','no-store')
  if(!/^[a-f0-9]{32}$/.test(req.params.slug))return missing(res)
  const m=await Market.findOne({slug:req.params.slug}).select('-draft').lean()
  if(!m?.live)return missing(res)
  const [workspace,active]=await Promise.all([
    Workspace.findOne({_id:m.workspace,owner:m.owner}).lean(),
    Business.exists({_id:m._id,workspaceId:m.workspace,isActive:true,localOffer:{$gt:''}}),
  ])
  if(!workspace||!active||!hasMarket(workspace)||m.live.items.length>marketPlan(workspace).limit)return missing(res)
  req.market=m
  next()
}
const storeView=z.object({id:z.uuid(),version:z.number().int().positive(),channel:z.enum(['qr','link'])}).strict()
const tracking=()=>process.env.MARKET_VISITS_ENABLED==='true'
function storeVisit(m,id,channel,converted=false){
  // One ephemeral page load. Different namespace from both site visits and CRM IDs.
  const visit='store:'+createHash('sha256').update(m.slug+':'+id).digest('hex')
  return recordVisit({workspaceId:m.workspace,businessId:m._id},visit,converted,{marketChannel:channel})
}
export function registerMarket(router,Presence){
  // Mounted after the presence owner/admin and active business checks.
  const manage='/manage/:id/market'
  router.get(manage,owner,async(req,res)=>{
    const from=req.query.websiteRevision
    if(from!==undefined){
      if(!firstWebsiteAllowed(req))return missing(res)
      if(typeof from!=='string'||!/^\d{1,12}$/.test(from)||Number(from)<1)return res.sendStatus(400)
    }
    const market=await Market.findOne(scope(req)).lean()
    const plan=marketPlan(req.workspace)
    if(market)return res.json({...view(market,plan),...(from?{existing:true}:{})})
    const shop=await Business.findOne({_id:req.pageScope.businessId,workspaceId:req.workspaceId,isActive:true})
      .select('name city localOffer firstPresentation entryChannel').lean()
    if(!shop?.localOffer)return missing(res)
    if(from){
      if(!plan.active)return res.status(402).json({code:'PLAN_EXPIRED'})
      const source=await Presence.findOne({...req.pageScope,revision:Number(from)})
        .select('draft.name draft.catalogue draft.prices draft.presentation').lean()
      if(!source?.draft)return stale(res)
      const {draft,transfer}=cataloguePreview(source.draft,shop,req.workspace.guidedLanguage,plan.limit)
      if(presentationEnabled(req.workspaceId)&&source.draft.presentation)draft.presentation=source.draft.presentation
      return res.json({...view({draft,revision:0},plan),transfer})
    }
    const draft=initialListing(shop,req.workspace.guidedLanguage)
    if((presentationEnabled(req.workspaceId)||storeDesigner(req))&&shop.firstPresentation)draft.presentation=shop.firstPresentation
    // The review brief describes the business. It is not a catalogue import.
    if(shop.entryChannel==='store'){
      const candidates=draft.items.map(row=>row.name)
      return res.json({...view({draft:{...draft,items:[]},revision:0},plan),candidates})
    }
    res.json(view({draft,revision:0},plan))
  })
  router.put(manage,owner,rateLimit({windowMs:60000,limit:30}),async(req,res)=>{
    const parsed=change.safeParse(req.body)
    if(!parsed.success)return res.status(400).json({code:'INVALID_LISTING'})
    const {action,revision,draft}=parsed.data
    const plan=marketPlan(req.workspace)
    if(action!=='hide'&&!plan.active)return res.status(402).json({code:'PLAN_EXPIRED'})
    if(draft?.canvas?.layers.length>canvasLimit(req.workspace))return res.sendStatus(403)
    if(draft&&draft.items.length>plan.limit)return res.status(403).json({code:'ITEM_LIMIT'})
    try{
      const result=await mongoose.connection.transaction(async session=>{
        const filter={...scope(req),revision}
        const previous=revision?await Market.findOne(filter).session(session).lean():null
        if(revision&&!previous)return null
        let values
        if(action==='save'){
          // Keep the current design on saves from pre-pilot clients.
          const prior=previous?.draft?.presentation
          if(draft.presentation&&!presentationEnabled(req.workspaceId)&&!storeDesigner(req)&&!isDeepStrictEqual(prior,draft.presentation))return null
          values={draft:prior&&!draft.presentation?{...draft,presentation:prior}:draft}
        }
        if(action==='share'){
          if(!previous?.draft||previous.draft.canvas?.layers.length>canvasLimit(req.workspace)||previous.draft.items.length>plan.limit)return null
          values={live:listing.parse(previous.draft),version:revision+1}
        }
        if(action==='hide'){
          if(!previous?.live)return null
          values={live:null,slug:randomBytes(16).toString('hex')}
        }
        const saved=await Market.findOneAndUpdate(filter,{$set:values,$inc:{revision:1},
          ...(!revision?{$setOnInsert:{slug:randomBytes(16).toString('hex')}}:{})},
          {session,upsert:!revision,returnDocument:'after'}).lean()
        if(!saved)return null
        await Audit.create([{actor:req.user._id,workspace:req.workspaceId,action:'market_'+action,
          reason:'Merchant catalogue decision',after:{business:saved._id,revision:saved.revision,
            ...(action==='share'?{approvedRevision:revision}:{})}}],{session})
        return saved
      })
      return result?res.json(view(result,plan)):stale(res)
    }catch(error){if(error.code===11000)return stale(res);throw error}
  })
  router.get('/market/:slug',visible,(req,res)=>{
    res.json({...selectionVersion(req.market),listing:listing.parse(req.market.live),version:req.market.version,...(tracking()?{countViews:true}:{})})
  })
  router.post('/market/:slug/visit',rateLimit({windowMs:60000,limit:30}),visible,async(req,res)=>{
    if(!tracking())return missing(res)
    const input=storeView.safeParse(req.body)
    if(!input.success)return res.sendStatus(400)
    if(input.data.version!==req.market.version)return stale(res)
    await storeVisit(req.market,input.data.id,input.data.channel)
    res.sendStatus(204)
  })
  router.post('/market/:slug/enquiries',rateLimit({windowMs:900000,limit:6}),visible,async(req,res)=>{
    const parsed=enquiry.safeParse(req.body)
    if(!parsed.success)return res.sendStatus(400)
    const {version,basket,name,phone,id}=parsed.data
    const m=req.market
    if(m.version!==version)return stale(res)
    const notes=enquiryNotes(m.live,basket)
    if(!notes)return res.sendStatus(400)
    // Mongo's unique _id makes retries safe without changing existing lead indexes.
    const _id=createHash('sha256').update(JSON.stringify([m.workspace,m._id,m.slug,id])).digest('hex').slice(0,24)
    const target={_id,workspaceId:m.workspace,businessId:m._id}
    try{
      await Lead.updateOne(target,{$setOnInsert:{name,phone,stage:'New',source:'Website',
        notes,nextDate:'',campaign:'',label:'Growbhaya store',createdAt:new Date(),updatedAt:new Date()}},
        {upsert:true,timestamps:false})
    }catch(error){if(error.code!==11000||!await Lead.exists(target))throw error}
    // If the page-view beacon failed, count the consented enquiry once. Analytics
    // failure must never block lead delivery or change its idempotency key.
    if(tracking())await storeVisit(m,id,parsed.data.channel||'link',true)
      .catch(()=>console.warn('Store visit counter unavailable'))
    res.status(201).json({received:true})
  })
}
