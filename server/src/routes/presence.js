import {notifyOwner,optIn} from '../services/orderAlerts.js'
import {registerWholesale,wholesaleEnabled} from '../services/wholesale.js'
import {rhythm} from '../services/designStudio.js'
import {merchantHomeEnabled,merchantWork} from '../services/merchantHome.js'
import {registerMarket,ownerCatalogue} from './localMarket.js'
import {managedScope,pendingChecks,rejectLaunch,rehearsalAvailable,simulateCheck} from '../services/managedVerification.js'
import {draftLimit} from '../services/siteStorage.js'
import {registerShopHistory,historyEnabled,archiveOutgoing,archiveDraft} from '../services/shopHistory.js'
import {shopDocuments} from '../services/shopDocument.js'
import {reverseTestLaunch} from '../services/managedRehearsal.js'
import {shopResults} from '../services/shopResults.js'
import {registerManagedQuotes} from '../services/managedQuote.js'
import {deliveryUpdatesEnabled,quoteEnabled,enrolled} from '../config/merchantPilot.js'
import {buyerUpdate,registerDeliveryUpdates} from '../services/deliveryUpdate.js'
import {isDeepStrictEqual} from 'node:util'
import {shopTask} from '../services/shopToday.js'
import {requireActivePlan} from '../middleware/requireEntitlement.js'
import {setupAllowed} from '../config/guidedRegistration.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import PlatformAudit from '../models/PlatformAudit.js'
import {needsRegistration} from '../services/businessCheck.js'
import {connected,registerCarrier} from '../services/carrierStatus.js'
import {paymentTotals,registerFulfilment,options,validateChoice} from '../services/storeFulfilment.js'
import {productTax,registerTax} from '../services/storeTax.js'
import {applyPoints} from '../services/storeWallet.js'
import {Buyer,buyerOrderFilter,currentBuyer,registerBuyerRoutes} from '../services/storeBuyer.js'
import {Movement, movement, recordStock} from '../services/inventoryLedger.js'
import {recordVisit,totals,detailedTotals,trafficSources,siteSections} from './siteStats.js'
import {Router} from 'express'
import {randomBytes} from 'node:crypto'
import {rateLimit} from 'express-rate-limit'
import mongoose from 'mongoose'
import {z} from 'zod'
import auth from '../middleware/requireAuth.js'
import roles from '../middleware/requireWorkspaceRole.js'
import Business from '../models/Business.js'
import Workspace from '../models/workspace.js'
import {getPlanStatus} from '../config/entitlements.js'
import {presentation,presentationEnabled} from '../services/presentation.js'
import {studioMark,shopIndustry,visualSchema,fulfillmentSchema,fulfillmentMethods} from '../services/businessStudio.js'
import {storePages,pageLimit} from '../services/storePages.js'
import { websiteTier, premiumError, designAccess, collectionAccess } from '../services/premiumWebsite.js'
import {Lead} from './leads.js'
import StoreProduct from '../models/StoreProduct.js'
import StoreOrder from '../models/StoreOrder.js'
import StorePaymentConnection from '../models/StorePaymentConnection.js'
import {sealMerchantSecret} from '../services/storePaymentCrypto.js'
import {storeMode,missingCommerceDetails,merchantEncryptionReady,liveCheckoutEnabled,merchantMode,isPlatformKey,testEvidence,liveConnectionReady,safeMerchantView,onlineMethodAllowed} from '../services/storeCommerce.js'
import {orderRequestHash,publicOrder,testCheckoutEnabled,canTransitionOrder,nextDeliveryProgress,canLeaveFeedback} from '../services/storeOrders.js'
import {checkoutPricing,completedOrders,StorePricing,registerPricingRoutes,calculateStorePrice,pricingError,reservePromotion,couponCode,pinCode} from '../services/storePricing.js'
import {registerReturnRoutes,canRequestReturn,returnSummary} from '../services/storeReturns.js'
import {registerStorePaymentRoutes} from './storePayments.js'
import {registerBookingRoutes} from './websiteBookings.js'
import {bookingTimezone} from '../services/websiteBooking.js'

const schema=new mongoose.Schema({
 workspaceId:{type:mongoose.Schema.Types.ObjectId,required:true},
 businessId:{type:mongoose.Schema.Types.ObjectId,required:true},
 handle:{type:String,unique:true,sparse:true},
 slug:{type:String,unique:true,required:true},
 launchQuote:{type:mongoose.Schema.Types.Mixed,select:false},
 draft:mongoose.Schema.Types.Mixed,live:mongoose.Schema.Types.Mixed,revision:Number
},{timestamps:true})
schema.index({workspaceId:1,businessId:1},{unique:true})
export const Presence=mongoose.model('Presence',schema)
const phone=z.string().trim().regex(/^\+[1-9]\d{6,14}$/)
const line=n=>z.string().trim().max(n)
const handle=z.string().min(3).max(48).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).refine(v=>!/^[a-f0-9]{24}$/.test(v))
const visit=z.string().regex(/^[a-f0-9]{32}$/)
const photo=z.string().max(215000).refine(value=>{
 if(!value.startsWith('data:image/jpeg;base64,/9j/'))return false
 const content=value.slice(23)
 const bytes=Buffer.from(content,'base64')
 return bytes.length>100 && bytes.subarray(-2).toString('hex')==='ffd9' && bytes.toString('base64')===content
})
const sectionList=z.array(z.enum(['Services','Booking','About','Gallery','Reviews','FAQ'])).max(6).refine(rows=>new Set(rows).size===rows.length)
import {canvas,compositions,sectionError} from '../services/coverSchema.js'
import {canvasOptions,generateCover} from '../services/canvas.js'
const premium=z.object({
 canvas:canvas.optional(),compositions:compositions.optional(),
 collection:z.literal('editorial').optional(),
 visual:visualSchema.optional(),fulfillment:fulfillmentSchema.optional(),
 pages:storePages.optional(),
 finish:z.enum(['signature','showcase']).optional(),
 sectionOrder:sectionList.refine(rows=>rows.length===6).optional(),
 hiddenSections:sectionList.optional(),
 shopLayout:z.enum(['grocery','fashion','menu']).optional(),
 enabled:z.boolean(), design:z.enum(['Editorial','Modern','Elegant']),
 headline:line(120), tagline:line(240), cta:line(40),
 aboutTitle:line(100), gallery:z.boolean(), booking:z.boolean().optional(),
 commerce:z.object({mode:z.enum(['enquiry','manual','online']),supportEmail:z.union([z.email().max(254),z.literal('')]),delivery:line(1200),refund:line(1200),terms:line(1800),privacy:line(1800)}).strict().optional(),
 services:z.array(z.object({name:line(150),description:line(400)}).strict()).max(20),
 faq:z.array(z.object({question:line(140).min(1),answer:line(400).min(1)}).strict()).max(6)
}).strict()
const profile=z.object({
 presentation:presentation.optional(),
 studioRhythm:rhythm.optional(),
 studioMark:studioMark.optional(),
 studioEnquiry:z.literal('quick').optional(),
 studioFrame:z.literal('photo').optional(),
 studioDesign:z.enum(['Modern','Editorial','Elegant']).optional(),
 studioLanguage:z.enum(['hi','hinglish','en']).optional(),
 industry:shopIndustry.optional(),
 website:premium.optional(),
 layout:z.enum(['Classic','Restaurant','Studio','Consultancy']).optional(),
 logo:z.union([photo,z.literal('')]).optional(),
 photos:z.array(z.object({src:photo,alt:line(90)}).strict()).max(5).optional(),
 prices:z.array(line(40)).max(20).optional(),map:line(200).optional(),
 reviews:z.array(z.object({author:line(60),quote:line(300)}).strict()).max(3).optional(),
 name:line(200).min(1),location:line(150),about:line(700),hours:line(160),
 whatsapp:z.union([phone,z.literal('')]),theme:z.enum(['Ocean','Plum','Forest']),
 catalogue:z.array(line(150).min(1)).max(20)
}).strict()
// Draft FAQs may be incomplete while editing; a published profile still requires both fields.
const draftProfile=profile.extend({website:premium.extend({faq:z.array(z.object({question:line(140),answer:line(400)}).strict()).max(6)}).optional()})
const request=z.object({
 visit:visit.optional(),name:line(100).min(1),phone,message:line(450).min(1),consent:z.literal(true)
}).strict()
const edit=z.object({
 ownerApproved:z.literal(true).optional(),handle:handle.optional(),action:z.enum(['draft','publish','unpublish']),revision:z.number().int().nonnegative(),profile:draftProfile.optional()
}).strict()
function fieldError(issues){
 const fields=[]
 for(const issue of issues){
  const path=issue.path.filter(key=>key!=='profile'),[section,key,index]=path
  let message
  if(section==='whatsapp')message='Public WhatsApp: leave blank or enter a valid number with its country code.'
  else if(section==='website'&&key==='pages')message='Check the page names, addresses and section text before saving.'
  else if(section==='website'&&key==='faq')message=typeof index==='number'?'FAQ '+(index+1)+': complete the question (140 characters) and answer (400 characters), or remove it.':'Add up to 6 FAQs.'
  else if(section==='website'&&key==='services')message=typeof index==='number'?'Service description '+(index+1)+': check the name (150 characters) and description (400 characters).':'Add up to 20 service descriptions.'
  else if(section==='website'&&key==='commerce')message='Store setup: check '+({supportEmail:'the customer support email',delivery:'delivery details',refund:'refund policy',terms:'terms and conditions',privacy:'privacy policy',mode:'payment method'}[index]||'payment settings')+'.'
  else if(section==='website')message=({headline:'Hero headline: use at most 120 characters.',tagline:'Short introduction: use at most 240 characters.',cta:'Primary action label: use at most 40 characters.',aboutTitle:'About page title: use at most 100 characters.'}[key]||'Check premium website settings.')
  else message=({name:'Business name: enter 1–200 characters.',location:'Public location: use at most 150 characters.',about:'Business description: use at most 700 characters.',catalogue:'Enter up to 20 products or services, each 1–150 characters.',hours:'Opening hours: use at most 160 characters.',prices:'Check product prices (40 characters each).',photos:'Check uploaded photos and descriptions.',logo:'Check the uploaded logo.',reviews:'Check testimonial names and quotes.',map:'Map search: use at most 200 characters.',handle:'Custom address: use 3–48 lowercase letters, numbers or hyphens.',revision:'Reload the website editor and try again.'}[section]||'Check the required website information.')
  if(!fields.includes(message))fields.push(message)
 }
 return fields.slice(0,5).join(' ')||'Check the required website information.'
}
const router=Router()
router.use((req,res,next)=>{res.set('Cache-Control','no-store');next()})
async function visible(req,res,next){
 const {slug}=req.params
 const missing=()=>res.status(404).json({message:'This page is unavailable.'})
 const original=/^[a-f0-9]{24}$/.test(slug)
 if(!original&&!handle.safeParse(slug).success)return missing()
 const page=await Presence.findOne(original?{slug}:{handle:slug},{draft:0}).lean()
 if(!page?.live)return missing()
 const {workspaceId,businessId}=page
 const [workspace,business]=await Promise.all([
  Workspace.findOne({_id:workspaceId}).lean(),
  Business.exists({_id:businessId,workspaceId,isActive:true})
 ])
 if(!business||!getPlanStatus(workspace).allowed)return missing()
 req.listing=page
 req.listingWorkspace=workspace
 next()
}
function visitorProfile(live){
 const data=profile.parse(live)
 if(data.website?.compositions)data.website.compositions=data.website.compositions.filter(s=>!s.hidden)
 return data
}
shopDocuments(router,visible,req=>({
 page:visitorProfile(req.listing.live),
 store:websiteTier(req.listingWorkspace)==='advanced'&&storeMode(req.listing.live.website)!=='enquiry'
}))
router.get('/public/:slug',visible,(req,res)=>{
 const {live,workspaceId,handle,slug}=req.listing
 const data=visitorProfile(live)
 if(req.query.include==='store'){
  const advanced=websiteTier(req.listingWorkspace)==='advanced'
  data.storeEnabled=advanced&&storeMode(live.website)!=='enquiry'
  if((live.industry||live.website?.pages?.length)&&simpleSetupEnabled(workspaceId))data.canonicalShop=handle||slug
  if(live.website?.enabled&&advanced){
   data.trackingEnabled=true
   if(live.website.booking){
    data.bookingEnabled=true
    data.bookingTimezone=bookingTimezone(req.listingWorkspace.settings?.timezone||'Asia/Kolkata')
   }
  }
 }
 res.json(data)
})
router.post('/public/:slug/visit',rateLimit({windowMs:60000,limit:30}),visible,async(req,res)=>{
 const parsed=z.object({visit,source:z.enum(trafficSources).optional(),section:z.enum(siteSections).optional()}).strict().safeParse(req.body)
 if(!parsed.success)return res.sendStatus(400)
 await recordVisit(req.listing,parsed.data.visit,false,{source:parsed.data.source,section:parsed.data.section})
 res.sendStatus(204)
})
const limit=rateLimit({windowMs:15*60000,limit:6,standardHeaders:'draft-7',legacyHeaders:false,
 message:{message:'Too many requests. Please try again later.'}})
router.post('/public/:slug/enquiries',limit,visible,async(req,res)=>{
 const parsed=request.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Include your name, international phone, message and consent.'})
 const {name,phone,message}=parsed.data
 const {workspaceId,businessId,slug}=req.listing
 await Lead.create({workspaceId,businessId,name,phone,stage:'New',source:'Website',
  notes:'Profile enquiry · /p/'+slug+' · Contact requested\n'+message,
  nextDate:'',campaign:'',label:''})
 if(parsed.data.visit)await recordVisit(req.listing,parsed.data.visit,true).catch(()=>console.warn('Site conversion tracking unavailable'))
 res.status(201).json({received:true})
})
router.use('/manage/:id',auth,roles('owner','admin'),async(req,res,next)=>{
 const {workspaceId}=req,businessId=req.params.id
 const designSummary=req.path==='/today'&&req.query.summary==='1'&&merchantHomeEnabled(req)&&presentationEnabled(workspaceId)
 const fields='entryChannel '+(designSummary?'localOffer startWith firstPresentation':'localOffer startWith')
 const shop=mongoose.isObjectIdOrHexString(businessId)&&await Business.findOne({_id:businessId,workspaceId,isActive:true}).select(req.path==='/order-inbox'?fields+' name':fields).lean()
 if(!shop)
  return res.status(404).json({message:'Active business unavailable.'})
 req.shopName=shop.name
 req.localShop=Boolean(shop.localOffer)
 req.shopOffer=shop.localOffer
 req.entryChannel=shop.entryChannel
 req.shopStart=shop.startWith
 req.firstPresentation=shop.firstPresentation
 req.pageScope={workspaceId,businessId}
 res.set('Cache-Control','private, no-store')
 next()
})
router.post('/manage/:id/cover-design',roles('owner'),requireActivePlan,rateLimit({windowMs:60000,limit:4}),generateCover)
registerMarket(router,Presence)
router.post('/manage/:id/check-rehearsal',roles('owner'),requireActivePlan,simulateCheck)
registerManagedQuotes(router,Presence,roles,requireActivePlan)
router.get('/manage/:id/today',roles('owner'),requireActivePlan,async(req,res)=>{
 const scope=req.pageScope
 if(!req.dashboardAccess||!setupAllowed(req)||!req.localShop)
   return res.sendStatus(404)
 if(req.query.summary==='1'&&merchantHomeEnabled(req)){
   const commerce=req.entryChannel!=='website'&&websiteTier(req.workspace)==='advanced'
   const now=Date.now()
   const [market,page,day,week]=await Promise.all([
     ownerCatalogue(req),Presence.findOne(scope).select('draft.name live.name draft.presentation draft.website.booking live.website.booking draft.website.commerce.mode live.website.commerce.mode').lean(),
     shopResults(scope,commerce,1,now),shopResults(scope,commerce,7,now),
   ])
   const home=await merchantWork(req,market,page,commerce)
   const task=home.returns?'returns':home.orders?'orderReview':home.enquiries?'newLead':shopTask({page})
   return res.set('Cache-Control','no-store').json({home,task,summary:{day,week}})
 }
 // Match the most recent window available in each existing tool. Do not copy contact data.
 const [orders,leads,page]=await Promise.all([
   req.entryChannel!=='website'&&websiteTier(req.workspace)==='advanced'
     ?StoreOrder.find(scope).sort({_id:-1}).limit(100).select('status testOrder paymentMode paymentStatus refundPending refundedMinor returnRequest.status').lean():[],
   Lead.find(scope).sort({updatedAt:-1}).limit(500).select('stage').lean(),
   Presence.findOne(scope).select('draft.name live.name').lean(),
 ])
 const data={task:shopTask({orders,leads,page})}
 if(req.query.summary==='1'){
   const store=req.entryChannel!=='website'&&websiteTier(req.workspace)==='advanced'
   const now=Date.now()
   const [day,week]=await Promise.all([1,7].map(days=>shopResults(scope,store,days,now)))
   data.summary={day,week}
 }
 res.set('Cache-Control','no-store').json(data)
})
router.get('/manage/:id/stats',async(req,res)=>{
 const days=Number(req.query.days)
 if(![7,30].includes(days))return res.sendStatus(400)
 res.json(await (req.query.detail==='1'?detailedTotals:totals)(req.pageScope,days))
})
const quickEnquiries=req=>process.env.LOCAL_QUICK_ENQUIRY==='true'&&process.env.LOCAL_STUDIO_ENABLED!=='false'&&
 req.localShop&&req.dashboardAccess&&req.workspaceRole==='owner'&&String(req.workspace.owner)===String(req.user._id)&&setupAllowed(req)
const view=(p,workspace)=>({handle:p?.handle,slug:p?.slug,draft:p?.draft,live:p?.live,revision:p?.revision||0,websiteTier:websiteTier(workspace),...(quoteEnabled(workspace._id)?{quotePilot:true}:{}),
 ...(process.env.LOCAL_STUDIO_ENABLED!=='false'&&(workspace.guidedStart==='local'||workspace.mobileLocal)?{studio:{...designAccess(workspace),...(enrolled(workspace._id,process.env.STORE_EDITOR_WORKSPACES)?{editor:true}:{})}}:{}),
 ...(historyEnabled(workspace._id)?{historyPilot:true}:{})})
registerShopHistory(router,{Presence,owner:roles('owner'),active:requireActivePlan,draftProfile,view})
router.get('/manage/:id',async(req,res)=>res.json({
 ...view(await Presence.findOne(req.pageScope).lean(),req.workspace),
 ...(canvasOptions(req)?{coverStudio:canvasOptions(req)}:{}),
 ...(quickEnquiries(req)?{quickEnquiry:true}:{}),
 needsRegistration:await needsRegistration(req.pageScope),
 ...(managedScope(req)?{verificationPending:await pendingChecks(req)}:{}),
 ...(rehearsalAvailable(req)?{verificationSandbox:true}:{})
}))
router.put('/manage/:id',async(req,res)=>{
 const parsed=edit.safeParse(req.body)
 const invalid=()=>res.status(400).json({message:'Check the page fields and international WhatsApp number.'})
 if(!parsed.success)return res.status(400).json({message:fieldError(parsed.error.issues)})
 const {action,revision,profile:p}=parsed.data
 if(req.localShop&&action!=='draft'&&req.workspaceRole!=='owner')return res.sendStatus(403)
 if(req.localShop&&action==='publish'&&!parsed.data.ownerApproved){
  return res.status(409).json({code:'OWNER_REVIEW_REQUIRED',message:'Review and approve the saved private version before publishing.'})
 }
 if(action==='unpublish'){
  if(!revision)return invalid()
 }else{
  if(!getPlanStatus(req.workspace).allowed)return res.status(402).json({message:'An active plan is required.'})
  if(!p)return invalid()
  if(p.presentation&&(!req.localShop||req.workspaceRole!=='owner'))return res.sendStatus(403)
  if(p.studioEnquiry){
   if(!req.localShop||req.workspaceRole!=='owner'||!p.studioLanguage)return res.sendStatus(403)
   // Existing drafts and public readers survive rollback. An ordinary edit
   // must not silently introduce this experience on an existing site.
   if(!revision&&!quickEnquiries(req))return res.sendStatus(403)
  }
  if(action==='publish'){
   const pending=await pendingChecks(req)
   if(pending.length)return rejectLaunch(res,pending)
   if(await needsRegistration(req.pageScope))return res.status(409).json({code:'REGISTRATION_REQUIRED',message:'The owner needs to confirm registration before publishing.'})
   const publishCheck=profile.safeParse(p)
   if(!publishCheck.success)return res.status(400).json({message:fieldError(publishCheck.error.issues)})
  }
  if(p.website?.compositions?.length){
   if(req.workspaceRole!=='owner'||String(req.workspace.owner)!==String(req.user._id))return res.sendStatus(403)
   if(req.entryChannel==='website'&&p.website.compositions.some(s=>s.page==='shop'||s.destination==='shop'))return res.sendStatus(403)
   const error=sectionError(p)
   if(error)return res.status(400).json({message:error})
  }
  if(p.website?.canvas){
   if(req.workspaceRole!=='owner'||String(req.workspace.owner)!==String(req.user._id))return res.sendStatus(403)
   if(p.website.canvas.layers.some(n=>n.kind==='photo'&&!p.photos?.[n.photo]))return res.status(400).json({message:'Choose an available photo for every layer.'})
  }
  if(p.website?.collection&&(!req.localShop||!req.dashboardAccess||req.workspaceRole!=='owner'||String(req.workspace.owner)!==String(req.user._id)))return res.sendStatus(403)
  if(p.website?.visual||p.website?.fulfillment){
   if(!req.localShop||req.workspaceRole!=='owner')return res.sendStatus(403)
   const photo=p.website.visual?.photo
   if(photo!==undefined&&!p.photos?.[photo])return res.status(400).json({message:'Choose an available cover photo.'})
  }
  if(p.website?.pages?.length){
   if(!req.localShop||req.workspaceRole!=='owner')return res.sendStatus(403)
   if(p.website.pages.some(page=>page.photo!==undefined&&!p.photos?.[page.photo]))
     return res.status(400).json({message:'Choose an available cover photo for every page.'})
  }
  const premiumMessage=premiumError(p.website,websiteTier(req.workspace),req.workspace)
  if(premiumMessage)return res.status(402).json({message:premiumMessage})
  if(action==='publish'&&(!p.about||!p.catalogue.length))return res.status(400).json({message:'Add a description and at least one product or service.'})
  if(action==='publish'&&storeMode(p.website)==='online'){
   if(missingCommerceDetails(p.website).length)return res.status(400).json({message:'Complete your support email, delivery, refund, terms and privacy information before publishing online payments.'})
   const connection=await StorePaymentConnection.findOne({...req.pageScope,mode:'live'}).select('mode keyId verifiedAt webhookId enabledAt').lean()
   if(!liveConnectionReady(connection))return res.status(409).json({message:'Your owner must activate an eligible merchant account first. Publish enquiries or manual orders while preparing Razorpay.'})
  }
 }
 if(action==='publish'&&p.reviews?.some(x=>!x.author||!x.quote))return res.status(400).json({message:'Complete or remove each testimonial.'})
 const alias=action==='publish'?parsed.data.handle:undefined
 const values=action==='unpublish'?{live:null}:action==='publish'?{draft:p,live:p}:{draft:p}
 if(alias)values.handle=alias
 if(req.workspaceRole!=='owner'&&action!=='unpublish'&&revision&&await Presence.exists({...req.pageScope,revision,
  $or:[{'draft.website.canvas':{$exists:true}},{'draft.website.compositions.0':{$exists:true}},
       {'live.website.canvas':{$exists:true}},{'live.website.compositions.0':{$exists:true}}]}))return res.sendStatus(403)
 const handleGuard=alias?{$or:[{handle:{$exists:false}},{handle:alias}]}:{}
 try{
  if(req.dashboardAccess||req.localShop){
   if(req.dashboardAccess&&req.workspaceRole!=='owner')return res.sendStatus(403)
   const page=await mongoose.connection.transaction(async session=>{
    // Never publish a new or modified payload in the approval request. A changed
    // draft needs a new review even if the same owner is using a second tab.
    const history=req.localShop&&action!=='draft'&&req.dashboardAccess&&historyEnabled(req.workspaceId)
    const capacity=req.localShop&&req.dashboardAccess&&action==='draft'&&revision?draftLimit(req.workspace):0
    let version
    const frozen=p?.presentation&&!presentationEnabled(req.workspaceId)
    const preserve=req.localShop&&revision&&action==='draft'&&!p.presentation
    if(preserve||frozen||capacity||history||(revision&&p?.studioEnquiry)||(req.localShop&&action==='publish')){
     version=revision&&await Presence.findOne({...req.pageScope,...handleGuard,revision})
       .select(history||capacity?'revision draft live':'draft').session(session).lean()
     if(preserve&&version?.draft?.presentation)p.presentation=version.draft.presentation
     if(frozen&&!isDeepStrictEqual(version?.draft?.presentation,p.presentation))return null
     if(action==='draft'&&p.studioEnquiry&&version&&version.draft?.studioEnquiry!==p.studioEnquiry)return null
     if(!version||(action==='publish'&&!isDeepStrictEqual(version.draft,p)))return null
    }
    const saved=!revision
      ?(await Presence.create([{...req.pageScope,...values,slug:randomBytes(12).toString('hex'),revision:1}],{session}))[0]
      :await Presence.findOneAndUpdate({...req.pageScope,...handleGuard,revision},{$set:values,$inc:{revision:1},...(req.localShop?{$unset:{launchQuote:1}}:{})},{returnDocument:'after',session})
    if(!saved)return null
    const backup=capacity?await archiveDraft(req,version,p,capacity,session):null
    if(history)await archiveOutgoing(req,version,values.live,session)
    if(req.localShop&&revision&&process.env.NODE_ENV!=='production')await reverseTestLaunch(req,session,revision)
    await PlatformAudit.create([{actor:req.user._id,workspace:req.workspaceId,action:'local_website_'+action,
      reason:'Merchant website decision',before:{revision},after:{businessId:req.pageScope.businessId,
        revision:saved.revision,public:Boolean(saved.live),...(backup?{backup}:{}),...(req.localShop&&action==='publish'?{ownerApproved:true,approvedRevision:revision}:{})}}],{session})
    return saved
   })
   if(page)return res.status(revision?200:201).json(view(page,req.workspace))
  }else{
   if(!revision){
    const page=await Presence.create({...req.pageScope,...values,slug:randomBytes(12).toString('hex'),revision:1})
    return res.status(201).json(view(page,req.workspace))
   }
   const page=await Presence.findOneAndUpdate({...req.pageScope,...handleGuard,revision},{$set:values,$inc:{revision:1}},{returnDocument:'after'})
   if(page)return res.json(view(page,req.workspace))
  }
 }catch(e){
  if(e.code!==11000)throw e
  if(e.keyPattern?.handle)return res.status(409).json({message:'That web address is taken. Try another.'})
 }
 res.status(409).json({message:'Page changed. Copy your edits and reload before saving again.'})
})
const productInput=z.object({tax:productTax.nullable().optional(),sku:line(80).min(1),name:line(150).min(1),category:line(80).optional(),variantGroup:line(120).optional(),variantLabel:line(80).optional(),description:line(700),priceMinor:z.number().int().min(0).max(100000000),stock:z.number().int().min(0).max(1000000),active:z.boolean(),photo:z.union([photo,z.literal('')]).optional()}).strict()
const validVariantFields=({variantGroup,variantLabel})=>
 variantGroup===undefined&&variantLabel===undefined ||
 typeof variantGroup==='string'&&typeof variantLabel==='string'&&Boolean(variantGroup)===Boolean(variantLabel)
const storeAllowed=(req,res,next)=>websiteTier(req.workspace)==='advanced'?next():res.status(403).json({message:'Growth or higher is required for the store.'})
registerWholesale(router,storeAllowed)
registerPricingRoutes(router,{storeAllowed})
registerFulfilment(router,storeAllowed,roles)
registerDeliveryUpdates(router,storeAllowed,roles)
registerTax(router,storeAllowed,roles)
registerCarrier(router,storeAllowed)
router.get('/manage/:id/stock-history',storeAllowed,async(req,res)=>{
 const filter={...req.pageScope}
 if(req.query.before){
  if(!mongoose.isObjectIdOrHexString(req.query.before))return res.sendStatus(400)
  filter._id={$lt:req.query.before}
 }
 const rows=await Movement.find(filter).sort({_id:-1}).limit(51).select('sku event delta balance createdAt').lean()
 res.json({data:rows.slice(0,50),more:rows.length>50})
})
router.get('/manage/:id/catalogue-export',storeAllowed,async(req,res)=>{
 const filter={...req.pageScope}
 if(req.query.after){
  if(!mongoose.isObjectIdOrHexString(req.query.after))return res.sendStatus(400)
  filter._id={$gt:req.query.after}
 }
 const rows=await StoreProduct.find(filter).sort({_id:1}).select('sku name category priceMinor stock variantGroup variantLabel active').limit(201).lean()
 res.json({data:rows.slice(0,200),more:rows.length>200})
})
function pageFilter(scope,before){
 return before?{...scope,_id:{$lt:before}}:scope
}
// Read-only preview. Never return private payment configuration, buyer data or stock levels.
router.get('/manage/:id/store-preview',roles('owner'),storeAllowed,async(req,res)=>{
 if(!req.localShop||!pageLimit(req.workspace))return res.sendStatus(404)
 const scope=req.pageScope
 const collection=req.query.collection==='1'&&collectionAccess(req.workspace)&&req.dashboardAccess&&
   String(req.workspace.owner)===String(req.user._id)
 const [products,settings,connection]=await Promise.all([
  StoreProduct.find({...scope,active:true}).select('name priceMinor category stock variantLabel'+(collection?' variantGroup description photo':'')).sort({_id:-1}).limit(21).lean(),
  StorePricing.findOne(scope).select('cash slots returns delivery.enabled').lean(),
  StorePaymentConnection.findOne({...scope,mode:'live'}).select('mode keyId verifiedAt webhookId enabledAt').lean()
 ])
 const pricing=checkoutPricing(settings,scope.workspaceId)
 res.set('Cache-Control','no-store').json({
  products:products.slice(0,20).map(({stock,photo,...p},i)=>({...p,inStock:stock>0,...(collection&&i<6&&photo?{photo}:{})})),more:products.length>20,
  cash:!!pricing?.cash?.delivery,pickup:!!pricing?.cash?.pickup,returns:!!pricing?.returns?.enabled,
  gateway:liveConnectionReady(connection),
  deliveryUpdates:deliveryUpdatesEnabled(scope.workspaceId)
 })
})
router.get('/manage/:id/products',storeAllowed,async(req,res)=>{
 if(req.query.before&&!mongoose.isObjectIdOrHexString(req.query.before))return res.sendStatus(400)
 const rows=await StoreProduct.find(pageFilter(req.pageScope,req.query.before)).select('-photo').sort({_id:-1}).limit(201).lean()
 res.json({wholesale:wholesaleEnabled(req.workspaceId),data:rows.slice(0,200),more:rows.length>200})
})
router.post('/manage/:id/products',storeAllowed,async(req,res)=>{
 const parsed=productInput.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Invalid product details.'})
 if(!validVariantFields(parsed.data))return res.status(400).json({message:'Enter both product group and variant option, or leave both blank.'})
 try{const product=await mongoose.connection.transaction(async session=>{
  const [created]=await StoreProduct.create([{...req.pageScope,...parsed.data,hasPhoto:!!parsed.data.photo}],{session})
  await recordStock(created,'Opening',created.stock,session,req.user._id)
  return created
 });res.status(201).json({data:product})}
 catch(e){if(e.code===11000)return res.status(409).json({message:'SKU already exists.'});throw e}
})
router.post('/manage/:id/products/bulk',storeAllowed,async(req,res)=>{
 const parsed=z.object({products:z.array(productInput).min(1).max(100)}).strict().safeParse(req.body)
 if(!parsed.success||parsed.data.products.some(p=>!validVariantFields(p)))return res.status(400).json({message:'Check the product rows, prices, stock and variant fields.'})
 const products=parsed.data.products
 if(new Set(products.map(p=>p.sku)).size!==products.length)return res.status(400).json({message:'Duplicate SKUs in the import.'})
 const session=await mongoose.startSession()
 try{
  await session.withTransaction(async()=>{
   const imported=await StoreProduct.insertMany(products.map(p=>({...req.pageScope,...p,hasPhoto:!!p.photo})),{session,ordered:true})
   await Movement.insertMany(imported.map(row=>movement(row,'Import',row.stock,req.user._id)),{session,ordered:true})
  })
  res.status(201).json({data:{created:products.length}})
 }catch(e){if(e.code===11000||e.writeErrors?.some(x=>x.code===11000))return res.status(409).json({message:'An SKU already exists. No products were imported.'});throw e}
 finally{await session.endSession()}
})
router.get('/manage/:id/products/:productId',storeAllowed,async(req,res)=>{
 if(!mongoose.isObjectIdOrHexString(req.params.productId))return res.sendStatus(404)
 const product=await StoreProduct.findOne({...req.pageScope,_id:req.params.productId}).lean()
 if(!product)return res.sendStatus(404)
 res.json({data:product})
})
router.patch('/manage/:id/products/:productId',storeAllowed,async(req,res)=>{
 if(!mongoose.isObjectIdOrHexString(req.params.productId))return res.sendStatus(400)
 const parsed=productInput.omit({sku:true}).partial().extend({expectedUpdatedAt:z.iso.datetime()}).strict().safeParse(req.body)
 if(!parsed.success||Object.keys(parsed.data).length<2)return res.status(400).json({message:'Invalid product update.'})
 const {expectedUpdatedAt,...changes}=parsed.data
 if(!validVariantFields(changes))return res.status(400).json({message:'Enter both product group and variant option, or leave both blank.'})
 const product=await mongoose.connection.transaction(async session=>{
  const key={...req.pageScope,_id:req.params.productId,updatedAt:new Date(expectedUpdatedAt)}
  const previous=await StoreProduct.findOne(key).select('stock').session(session)
  if(!previous)return null
  const updated=await StoreProduct.findOneAndUpdate(key,{$set:{...changes,...('photo' in changes?{hasPhoto:!!changes.photo}:{})}},{session,returnDocument:'after',runValidators:true})
  if(updated&&updated.stock!==previous.stock)await recordStock(updated,'Adjustment',updated.stock-previous.stock,session,req.user._id)
  return updated
 })
 if(!product)return res.status(409).json({message:'Inventory changed. Refresh before editing this product.'})
 res.json({data:product})
})
router.get('/manage/:id/order-inbox',storeAllowed,async(req,res)=>{
 const rows=await StoreOrder.find({...req.pageScope,status:'pending',testOrder:{$ne:true},paymentMode:{$ne:'test'},
  'returnRequest.status':{$ne:'requested'},refundPending:{$ne:true},paymentStatus:{$ne:'refunded'},
  $or:[{paymentMode:{$ne:'live'}},{paymentStatus:'paid',refundedMinor:0}]})
  .select('reference status items.name items.quantity totalMinor paymentStatus paymentMode cash deliveryProgress refundedMinor')
  .sort({_id:-1}).limit(20).lean()
 const orders=rows.filter(o=>canTransitionOrder(o,'confirmed')).map(o=>({
  _id:o._id,reference:o.reference,items:o.items,totalMinor:o.totalMinor,paymentStatus:o.paymentStatus,
  canDecline:canTransitionOrder(o,'cancelled')
 }))
 res.json({name:req.shopName,orders})
})
router.get('/manage/:id/orders',storeAllowed,async(req,res)=>{
 if(req.query.before&&!mongoose.isObjectIdOrHexString(req.query.before))return res.sendStatus(400)
 const rows=await StoreOrder.find(pageFilter(req.pageScope,req.query.before)).sort({_id:-1}).limit(101).lean()
 res.json({deliveryUpdates:req.workspaceRole==='owner'&&deliveryUpdatesEnabled(req.workspaceId),carrierEnabled:connected(req.pageScope),data:rows.slice(0,100),more:rows.length>100})
})
router.get('/public/:slug/products',visible,async(req,res)=>{
 const {workspaceId,businessId,live}=req.listing
 const workspace=req.listingWorkspace
 if(storeMode(live.website)==='enquiry'||websiteTier(workspace)!=='advanced')return res.sendStatus(404)
 if(req.query.before&&!mongoose.isObjectIdOrHexString(req.query.before))return res.sendStatus(400)
 const products=await StoreProduct.find(pageFilter({workspaceId,businessId,active:true},req.query.before)).select('name sku category variantGroup variantLabel description hasPhoto priceMinor currency stock').sort({_id:-1}).limit(201).lean()
 const testCheckout=testCheckoutEnabled()&&Boolean(await StorePaymentConnection.exists({workspaceId,businessId,mode:'test'}))
 const connection=storeMode(live.website)==='online'?await StorePaymentConnection.findOne({workspaceId,businessId,mode:'live'}).select('mode keyId verifiedAt webhookId enabledAt').lean():null
 const pricing=checkoutPricing(await StorePricing.findOne({workspaceId,businessId}).select('delivery.enabled returns slots cash earnPercent').lean(),workspaceId)
 res.json({fulfillmentMethods:fulfillmentMethods(live.website),more:products.length>200,data:products.slice(0,200).map(({stock,...p})=>({...p,inStock:stock>0})),testCheckout,storeMode:storeMode(live.website),onlineCheckout:onlineMethodAllowed({website:live.website,connection}),earnPercent:pricing?.earnPercent,cash:pricing?.cash,slots:pricing?.slots,deliveryPricing:pricing?.delivery?.enabled===true,returnWindowDays:pricing?.returns?.enabled?pricing.returns.days:0})
})
router.get('/public/:slug/products/:productId/photo',visible,async(req,res)=>{
 const {workspaceId,businessId,live}=req.listing
 if(storeMode(live.website)==='enquiry'||websiteTier(req.listingWorkspace)!=='advanced'||!mongoose.isObjectIdOrHexString(req.params.productId))return res.sendStatus(404)
 const product=await StoreProduct.findOne({workspaceId,businessId,_id:req.params.productId,active:true}).select('photo').lean()
 if(!product?.photo||!photo.safeParse(product.photo).success)return res.sendStatus(404)
 res.set('Cross-Origin-Resource-Policy','cross-origin')
 res.type('image/jpeg').send(Buffer.from(product.photo.slice(23),'base64'))
})
const checkoutItems=z.array(z.object({productId:z.string().refine(x=>mongoose.isObjectIdOrHexString(x)),quantity:z.number().int().min(1).max(100)}).strict()).min(1).max(20)
const pricingFields={couponCode:couponCode.optional(),deliveryPin:pinCode.optional(),expectedTotalMinor:z.number().int().nonnegative().optional()}
const checkoutInput=z.object({
 ...pricingFields,...options,
 name:line(100).min(1),phone,consent:z.literal(true),reference:visit,visit:visit.optional(),testOrder:z.boolean().optional(),onlinePayment:z.boolean().optional(),fulfillmentMethod:z.enum(['arrange','pickup','delivery']).optional(),deliveryAddress:line(500).optional(),
 items:checkoutItems
}).strict().refine(v=>(v.fulfillmentMethod==='delivery'?!!v.deliveryAddress?.trim():!v.deliveryAddress?.trim()),{message:'Delivery address is required only for delivery.'})
async function publicStore(req,res,next){
 const {workspaceId,businessId,live}=req.listing
 const workspace=await Workspace.findById(workspaceId).lean()
 if(!live.website?.enabled||websiteTier(workspace)!=='advanced')return res.sendStatus(404)
 req.storeScope={workspaceId,businessId}
 next()
}
router.post('/public/:slug/quote',rateLimit({windowMs:60000,limit:40}),visible,publicStore,async(req,res)=>{
 const parsed=z.object({...options,items:checkoutItems,couponCode:couponCode.optional(),deliveryPin:pinCode.optional(),fulfillmentMethod:z.enum(['arrange','pickup','delivery']).optional()}).strict().safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Check your cart and delivery details.'})
 if(storeMode(req.listing.live.website)==='enquiry')return res.sendStatus(404)
 const {items,couponCode:coupon='',deliveryPin:pin='',fulfillmentMethod:method='arrange'}=parsed.data
 if(!fulfillmentMethods(req.listing.live.website).includes(method))return res.status(409).json({code:'STORE_METHOD',message:'Order options changed. Reload the shop and choose again.'})
 if(new Set(items.map(i=>i.productId.toLowerCase())).size!==items.length)return res.status(400).json({message:'Duplicate products.'})
 const scope=req.storeScope
 const rows=await StoreProduct.find({...scope,active:true,_id:{$in:items.map(i=>i.productId)}}).select('stock priceMinor').lean()
 let subtotalMinor=0
 for(const item of items){
  const row=rows.find(p=>String(p._id)===item.productId.toLowerCase())
  if(!row||row.stock<item.quantity)return res.status(409).json({code:'STORE_STOCK',message:'A product is unavailable or has insufficient stock.'})
  subtotalMinor+=row.priceMinor*item.quantity
 }
 try{
  const pricing=checkoutPricing(await StorePricing.findOne(scope).lean(),scope.workspaceId)
  const completed=pricing?.coupons?.some(c=>c.code===coupon&&c.minOrders)?await completedOrders(scope,await currentBuyer(req)):0
  const data=calculateStorePrice({completed,subtotalMinor,pricing,coupon,method,pin})
  await applyPoints(data,{pricing,scope,buyer:parsed.data.joinRewards?await currentBuyer(req):null,input:parsed.data})
  validateChoice(parsed.data,pricing,data.totalMinor)
  res.json({data})
 }catch(e){const message=pricingError(e);if(message)return res.status(400).json({message});throw e}
})
router.post('/public/:slug/orders',limit,visible,publicStore,async(req,res)=>{
 const parsed=checkoutInput.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Invalid order details.'})
 const scope=req.storeScope
 const {name,phone:customerPhone,items,reference,visit:visitor,testOrder=false,onlinePayment=false,fulfillmentMethod='arrange',deliveryAddress='',couponCode:coupon='',deliveryPin:pin='',expectedTotalMinor}=parsed.data
 if(testOrder&&onlinePayment)return res.status(400).json({message:'Choose a single payment mode.'})
 if(new Set(items.map(x=>x.productId.toLowerCase())).size!==items.length)return res.status(400).json({message:'Duplicate products.'})
 const buyer=await currentBuyer(req)
 if(req.get('X-Store-Session')&&!buyer)return res.status(400).json({message:'Session expired. Sign in again or choose guest checkout.'})
 const {cash,slot,joinRewards,pointsUsed}=parsed.data
 const requestHash=orderRequestHash({joinRewards,pointsUsed,cash,slot,name,phone:customerPhone,items,testOrder,onlinePayment,fulfillmentMethod,deliveryAddress,couponCode:coupon,deliveryPin:pin,expectedTotalMinor})
 const existing=()=>StoreOrder.findOne({...scope,reference}).select('+requestHash +alertCode').lean()
 function reply(order,status=200){
  if(String(order.buyerId||'')!==String(buyer?._id||'')||order.requestHash!==requestHash)return res.status(409).json({message:'This order reference was already used for different details.'})
  return res.status(status).json({data:{...publicOrder(order),...optIn(order)}})
 }
 const prior=await existing()
 if(prior)return reply(prior)
 const mode=storeMode(req.listing.live.website)
 if(mode==='enquiry')return res.status(404).json({message:'Online ordering is not enabled for this website.'})
 if(!fulfillmentMethods(req.listing.live.website).includes(fulfillmentMethod))return res.status(409).json({code:'STORE_METHOD',message:'Order options changed. Reload the shop and choose again.'})
 if(!cash&&!testOrder&&((mode==='online')!==onlinePayment))return res.status(400).json({message:'The store payment method changed. Reload before placing an order.'})
 if(onlinePayment){
  const connection=await StorePaymentConnection.findOne({...scope,mode:'live'}).select('mode keyId verifiedAt webhookId enabledAt').lean()
  if(!onlineMethodAllowed({website:req.listing.live.website,connection}))return res.status(503).json({message:'Online payments are temporarily unavailable. Contact the business.'})
 }
 if(testOrder&&(!testCheckoutEnabled()||!await StorePaymentConnection.exists({...scope,mode:'test'})))return res.status(503).json({message:'Test payments are not enabled for this business.'})
 const session=await mongoose.startSession()
 let order
 try{
  await session.withTransaction(async()=>{
   order=await StoreOrder.findOne({...scope,reference}).select('+requestHash').session(session)
   if(order)return
   const snapshots=[]
   for(const {productId,quantity} of items){
    const query={...scope,_id:productId,active:true,stock:{$gte:quantity}}
    const product=testOrder?await StoreProduct.findOne(query).session(session):await StoreProduct.findOneAndUpdate(query,{$inc:{stock:-quantity}},{session,returnDocument:'after'})
    if(!product)throw new Error('STORE_STOCK')
    if(!testOrder)await recordStock(product,'Order',-quantity,session)
    snapshots.push({tax:product.tax,productId:product._id,name:product.name,sku:product.sku,variantLabel:product.variantLabel||'',quantity,unitPriceMinor:product.priceMinor})
   }
   const subtotalMinor=snapshots.reduce((sum,x)=>sum+x.quantity*x.unitPriceMinor,0)
   const pricing=checkoutPricing(await StorePricing.findOne(scope).session(session).lean(),scope.workspaceId)
   const completed=pricing?.coupons?.some(c=>c.code===coupon&&c.minOrders)?await completedOrders(scope,buyer,session):0
   const totals=calculateStorePrice({completed,subtotalMinor,pricing,coupon,method:fulfillmentMethod,pin})
   // Serialize simultaneous redemptions across carts containing disjoint SKUs.
   if(pointsUsed&&buyer){
    const lock=await Buyer.updateOne({...scope,_id:buyer._id},{$inc:{walletRevision:1}},{session})
    if(!lock.modifiedCount)throw Error('STORE_POINTS')
   }
   if(joinRewards&&!cash&&!onlinePayment)throw Error('STORE_POINTS')
   await applyPoints(totals,{pricing,scope,buyer,session,input:parsed.data})
   validateChoice(parsed.data,pricing,totals.totalMinor)
   if((joinRewards||cash||expectedTotalMinor!==undefined||coupon||totals.shippingMinor>0)&&expectedTotalMinor!==totals.totalMinor)throw new Error('STORE_PRICE_CHANGED')
   await reservePromotion({scope,pricing,coupon,session,testOrder})
   const {totalMinor}=totals
   if((testOrder||onlinePayment)&&totalMinor<100)throw new Error('STORE_MIN')
   ;[order]=await StoreOrder.create([{...scope,alertCode:randomBytes(12).toString('hex'),seller:pricing?.seller,cash,slot,reference,requestHash,buyerId:buyer?._id,testOrder,items:snapshots,...totals,returnWindowDays:pricing?.returns?.enabled?pricing.returns.days:0,customerName:name,customerPhone,fulfillmentMethod,deliveryAddress,...(testOrder?{paymentMode:'test'}:onlinePayment?{paymentMode:'live'}:{})}],{session})
   if(!testOrder)await Lead.create([{...scope,name,phone:customerPhone,stage:'New',source:'Website',notes:'Website order · '+reference,nextDate:'',campaign:'',label:''}],{session})
  })
  if(visitor&&!testOrder)await recordVisit(req.listing,visitor,false,{ordered:true}).catch(()=>console.warn('Order analytics unavailable'))
  void notifyOwner(order).catch(()=>{})
  return reply(order,201)
 }catch(e){
  if(e.message==='STORE_STOCK')return res.status(409).json({code:'STORE_STOCK',message:'A product is unavailable or has insufficient stock.'})
  const priceMessage=pricingError(e)
  if(priceMessage)return res.status(400).json({code:e.message,message:priceMessage})
  if(e.message==='STORE_MIN')return res.status(400).json({message:'Online checkout requires at least ₹1.'})
  if(e.code===11000){const duplicate=await existing();if(duplicate)return reply(duplicate)}
  throw e
 }finally{await session.endSession()}
})
router.post('/public/:slug/orders/status',rateLimit({windowMs:60000,limit:12}),visible,publicStore,async(req,res)=>{
 const parsed=z.object({reference:visit}).strict().safeParse(req.body)
 if(!parsed.success)return res.sendStatus(400)
 const order=await StoreOrder.findOne({...req.storeScope,...await buyerOrderFilter(req,res),...parsed.data}).select('+alertCode').lean()
 if(!order)return res.status(404).json({message:'Order not found yet. Do not place another order until the business confirms.'})
 res.json({data:{...publicOrder(order),...optIn(order)}})
})
// Verify the original phone as well as the unguessable order reference.
const trackingInput=z.object({reference:visit,phone}).strict()
const trackingLimit=rateLimit({windowMs:60000,limit:12})
router.post('/public/:slug/orders/track',trackingLimit,visible,publicStore,async(req,res)=>{
 const parsed=trackingInput.safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Enter your order reference and original mobile number.'})
 const order=await StoreOrder.findOne({...req.storeScope,...await buyerOrderFilter(req,res),reference:parsed.data.reference,customerPhone:parsed.data.phone}).lean()
 if(!order)return res.status(404).json({message:'Check the reference and mobile number. For an account order, sign in to the original account.'})
 const shipment=order.shipment
 res.json({data:{
  ...publicOrder(order),
  deliveryUpdate:await buyerUpdate(order,req.storeScope),
  shipment:shipment?.awb?{awb:shipment.awb,carrier:shipment.carrier,url:shipment.url}:undefined,
  createdAt:order.createdAt,updatedAt:order.updatedAt,
  items:order.items.map(({name,variantLabel,quantity,unitPriceMinor})=>({name,variantLabel,quantity,unitPriceMinor})),
  canLeaveFeedback:canLeaveFeedback(order),canRequestReturn:canRequestReturn(order),
  returnRequest:returnSummary(order),returnWindowDays:order.returnWindowDays||0
 }})
})
router.post('/public/:slug/orders/feedback',trackingLimit,visible,publicStore,async(req,res)=>{
 const parsed=trackingInput.extend({rating:z.number().int().min(1).max(5),comment:line(500)}).strict().safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Check your rating and feedback.'})
 const {reference,phone:customerPhone,rating,comment}=parsed.data
 const order=await StoreOrder.findOneAndUpdate({...req.storeScope,...await buyerOrderFilter(req,res),reference,customerPhone,status:'fulfilled',testOrder:{$ne:true},feedback:{$exists:false}},{$set:{feedback:{rating,comment,submittedAt:new Date()}}},{returnDocument:'after',runValidators:true})
 if(!order)return res.status(409).json({message:'Feedback is available once per completed, verified order.'})
 res.json({data:{submitted:true}})
})
router.patch('/manage/:id/orders/:orderId/progress',storeAllowed,async(req,res)=>{
 if(!mongoose.isObjectIdOrHexString(req.params.orderId))return res.sendStatus(400)
 const parsed=z.object({progress:z.enum(['ready','dispatched','outForDelivery'])}).strict().safeParse(req.body)
 if(!parsed.success)return res.sendStatus(400)
 const key={...req.pageScope,_id:req.params.orderId}
 const order=await StoreOrder.findOne(key).lean()
 if(!order)return res.sendStatus(404)
 if(!nextDeliveryProgress(order,parsed.data.progress))return res.status(409).json({message:'Confirm the order and verify payment before changing delivery progress.'})
 const updated=await StoreOrder.findOneAndUpdate({...key,status:'confirmed',updatedAt:order.updatedAt},{$set:{deliveryProgress:parsed.data.progress}},{returnDocument:'after',runValidators:true})
 if(!updated)return res.status(409).json({message:'Order changed. Refresh and retry.'})
 res.json({data:updated})
})
registerBuyerRoutes(router,{visible,publicStore,rateLimit})
registerReturnRoutes(router,{visible,publicStore,storeAllowed,rateLimit})
registerStorePaymentRoutes(router,{visible,publicStore,storeAllowed,roles,rateLimit})
registerBookingRoutes(router,{visible,publicStore,storeAllowed,rateLimit})
router.patch('/manage/:id/orders/:orderId/status',storeAllowed,async(req,res)=>{
 if(!mongoose.isObjectIdOrHexString(req.params.orderId))return res.sendStatus(400)
 const parsed=z.object({status:z.enum(['confirmed','fulfilled','cancelled'])}).strict().safeParse(req.body)
 if(!parsed.success)return res.sendStatus(400)
 const target=parsed.data.status
 const session=await mongoose.startSession()
 let order
 try{
  await session.withTransaction(async()=>{
   const current=await StoreOrder.findOne({...req.pageScope,_id:req.params.orderId}).session(session)
   if(!current)throw new Error('STORE_NOT_FOUND')
   if(current.status===target){order=current;return}
   if(!canTransitionOrder(current,target))throw new Error('STORE_TRANSITION')
   if(target==='cancelled'){
    for(const item of current.items){
     const restored=await StoreProduct.findOneAndUpdate({...req.pageScope,_id:item.productId,stock:{$lte:1000000-item.quantity}},{$inc:{stock:item.quantity}},{session,returnDocument:'after'})
     if(!restored)throw new Error('STORE_RESTORE')
     await recordStock(restored,'Cancellation',item.quantity,session,req.user._id)
    }
   }
   current.status=target
   if(target==='fulfilled')current.fulfilledAt=new Date()
   order=await current.save({session})
  })
  res.json({data:order})
 }catch(e){
  if(e.message==='STORE_NOT_FOUND')return res.sendStatus(404)
  if(['STORE_TRANSITION','STORE_RESTORE'].includes(e.message))return res.status(409).json({message:'Order cannot be changed safely. Check payment and inventory first.'})
  throw e
 }finally{await session.endSession()}
})
router.get('/manage/:id/store-insights',storeAllowed,async(req,res)=>{
 const days=Number(req.query.days||30)
 if(![7,30,90].includes(days))return res.sendStatus(400)
 const since=new Date(Date.now()-days*86400000)
 const scope={workspaceId:new mongoose.Types.ObjectId(req.pageScope.workspaceId),businessId:new mongoose.Types.ObjectId(req.pageScope.businessId)}
 const midnightIST=new Date(Math.floor((Date.now()+19800000)/86400000)*86400000-19800000)
 const [inventory,orders,today,segments]=await Promise.all([
  StoreProduct.aggregate([{$match:scope},{$group:{_id:null,products:{$sum:1},active:{$sum:{$cond:['$active',1,0]}},stock:{$sum:'$stock'},lowStock:{$sum:{$cond:[{$and:['$active',{$lte:['$stock',5]}]},1,0]}}}}]),
  StoreOrder.aggregate([{$match:{...scope,testOrder:{$ne:true},paymentMode:{$ne:'test'},createdAt:{$gte:since}}},{$group:{_id:null,orders:{$sum:1},pending:{$sum:{$cond:[{$eq:['$status','pending']},1,0]}},fulfilled:{$sum:{$cond:[{$eq:['$status','fulfilled']},1,0]}},cancelled:{$sum:{$cond:[{$eq:['$status','cancelled']},1,0]}},...paymentTotals}}]),
  StoreOrder.aggregate([{$match:{...scope,testOrder:{$ne:true},paymentMode:{$ne:'test'},createdAt:{$gte:midnightIST}}},{$group:{_id:null,orders:{$sum:1},...paymentTotals}}]),
  StoreOrder.aggregate([
   {$match:{...scope,buyerId:{$type:'objectId'},testOrder:{$ne:true},paymentMode:{$ne:'test'},status:'fulfilled',paymentStatus:'paid','returnRequest.status':{$nin:['requested','approved','received']}}},
   {$group:{_id:'$buyerId',count:{$sum:1},net:{$sum:{$subtract:['$totalMinor',{$ifNull:['$refundedMinor',0]}]}}}},
   {$group:{_id:{$cond:[{$gt:['$count',1]},'repeat','first']},buyers:{$sum:1},net:{$sum:'$net'}}}
  ])
 ])
 res.json({data:{segments,today:today[0]||{orders:0,paidMinor:0},days,since,currency:'INR',inventory:inventory[0]||{products:0,active:0,stock:0,lowStock:0},orders:orders[0]||{orders:0,pending:0,fulfilled:0,cancelled:0,paidMinor:0,unpaidMinor:0}}})
})
router.get('/manage/:id/payment-connection',roles('owner'),storeAllowed,async(req,res)=>{
 const connections=await StorePaymentConnection.find(req.pageScope).select('mode verifiedAt webhookId webhookVerifiedAt enabledAt').lean()
 const test=connections.find(c=>c.mode==='test'),live=connections.find(c=>c.mode==='live')
 res.json({data:{test:safeMerchantView(test),live:safeMerchantView(live),encryptionReady:merchantEncryptionReady(),testCheckoutEnabled:testCheckoutEnabled(),liveCheckoutEnabled:liveCheckoutEnabled(),testVerified:testEvidence(test)}})
})
router.post('/manage/:id/payment-connection',roles('owner'),storeAllowed,rateLimit({windowMs:60000,limit:5}),async(req,res)=>{
 const parsed=z.object({keyId:z.string().regex(/^rzp_(test|live)_[A-Za-z0-9]+$/).max(100),keySecret:z.string().min(8).max(200),ownerConfirmed:z.literal(true)}).strict().safeParse(req.body)
 if(!parsed.success)return res.status(400).json({message:'Provide valid merchant keys and confirm that the account belongs to this business.'})
 const {keyId,keySecret}=parsed.data,mode=merchantMode(keyId)
 if(isPlatformKey(keyId))return res.status(400).json({message:'Growbhaya subscription credentials cannot be used for merchant checkout.'})
 if(mode==='live'){
  if(!liveCheckoutEnabled())return res.status(503).json({message:'Live merchant setup is not enabled by the operator.'})
  const test=await StorePaymentConnection.findOne({...req.pageScope,mode:'test'}).select('mode verifiedAt webhookVerifiedAt').lean()
  if(!testEvidence(test))return res.status(409).json({message:'Complete a test checkout and signed test webhook before connecting live keys.'})
  if(!await Presence.exists({...req.pageScope,live:{$ne:null}}))return res.status(409).json({message:'Publish your website first, then complete merchant onboarding with Razorpay.'})
 }
 const previous=await StorePaymentConnection.findOne({...req.pageScope,mode}).select('keyId').lean()
 if(previous&&previous.keyId!==keyId)return res.status(409).json({message:'Replacing a merchant key or account requires support. Existing orders must remain linked to their original account.'})
 let encryptedSecret
 try{encryptedSecret=sealMerchantSecret(keySecret,req.pageScope)}catch{return res.status(503).json({message:'Merchant encryption is not configured.'})}
 try{
  const response=await fetch('https://api.razorpay.com/v1/orders?count=1',{headers:{Authorization:'Basic '+Buffer.from(keyId+':'+keySecret).toString('base64')},signal:AbortSignal.timeout(10000),redirect:'error'})
  if(!response.ok)return res.status(422).json({message:'Merchant credentials could not be verified.'})
 }catch{return res.status(502).json({message:'Merchant verification unavailable.'})}
 try{
  const connection=await StorePaymentConnection.findOneAndUpdate({...req.pageScope,mode,keyId},{$set:{keyId,encryptedSecret,mode,provider:'razorpay',verifiedAt:new Date()},$setOnInsert:{createdBy:req.user._id||req.user.id}},{upsert:true,returnDocument:'after',runValidators:true})
  res.json({data:safeMerchantView(connection)})
 }catch(e){if(e.code===11000)return res.status(409).json({message:'A merchant connection already exists for this mode. Reload before editing.'});throw e}
})
router.post('/manage/:id/payment-activation',roles('owner'),rateLimit({windowMs:60000,limit:6}),async(req,res)=>{
 const parsed=z.object({enabled:z.boolean(),ownerConfirmed:z.boolean().optional()}).strict().safeParse(req.body)
 if(!parsed.success)return res.sendStatus(400)
 // Disabling is available even after a subscription downgrade.
 if(!parsed.data.enabled){
  await StorePaymentConnection.updateOne({...req.pageScope,mode:'live'},{$unset:{enabledAt:1}})
  return res.json({data:{enabled:false}})
 }
 if(websiteTier(req.workspace)!=='advanced'||!liveCheckoutEnabled()||parsed.data.ownerConfirmed!==true)
  return res.status(403).json({message:'Live activation requires an eligible plan, operator enablement and owner confirmation.'})
 const [test,live,page]=await Promise.all([
  StorePaymentConnection.findOne({...req.pageScope,mode:'test'}).select('mode verifiedAt webhookVerifiedAt').lean(),
  StorePaymentConnection.findOne({...req.pageScope,mode:'live'}).select('mode keyId verifiedAt webhookId').lean(),
  Presence.findOne(req.pageScope).select('live').lean()
 ])
 if(!testEvidence(test)||!live?.verifiedAt||!live.webhookId||merchantMode(live.keyId)!=='live'||!page?.live)
  return res.status(409).json({message:'Publish your site, complete the merchant test checkout and webhook, and connect verified live keys plus their webhook.'})
 const updated=await StorePaymentConnection.findOneAndUpdate({...req.pageScope,mode:'live',keyId:live.keyId,webhookId:live.webhookId},{$set:{enabledAt:new Date()}},{returnDocument:'after'}).lean()
 if(!updated)return res.status(409).json({message:'Payment setup changed. Refresh before enabling.'})
 res.json({data:{enabled:true}})
})
export default router
