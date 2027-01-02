import {storeDesigner} from './actionDesign.js'
import {presentation,presentationEnabled} from './presentation.js'
import {firstChannelAllowed,firstWebsiteAllowed,activity} from './firstWebsite.js'
import {studioMark,shopIndustry} from './businessStudio.js'
import {privateNumber} from './shopBrief.js'
import {enrollLocalOwner} from './dashboardAccess.js'
import {createHash} from 'node:crypto'
import mongoose from 'mongoose'
import {z} from 'zod'
import Business from '../models/Business.js'
import PlatformAudit from '../models/PlatformAudit.js'
import {homepage} from './homepageSetup.js'
import {setupAllowed} from '../config/guidedRegistration.js'

const text = limit => z.string().trim().min(1).max(limit).regex(/[^\s]/).refine(v=>!privateNumber.test(v))
export const confirmation = z.object({
  approved: z.literal(true),
  language: z.enum(['en','hi','hinglish']),
  name: text(120),
  city: text(100).refine(value=>/\p{L}/u.test(value)),
  offer: text(180),
  category: text(180),
  about: text(500).optional(),
  entryChannel:z.enum(['store','website','work']).optional(),
  startWith:z.enum(['store','website']).optional(),
  firstPresentation:presentation.optional(),
  firstMark:studioMark.optional(),
  firstIndustry:shopIndustry.optional(),
  preferredDesign:z.enum(['Modern','Editorial','Elegant']).optional(),
  siteChoices:z.array(z.enum(['items','gallery','booking','orders'])).max(4)
    .refine(picks=>new Set(picks).size===picks.length).optional(),
}).strict()

export const businessConfirmation=confirmation.omit({entryChannel:true,firstPresentation:true,startWith:true,firstMark:true,firstIndustry:true,offer:true,siteChoices:true,preferredDesign:true}).extend({
  intent:z.enum(['web','team']),
  objective:text(160).optional(),
  agencyBrief:z.object({organization:text(160),role:text(160),count:z.number().int().min(1).max(99999)}).strict().optional(),
  website:z.string().transform(homepage).refine(Boolean).optional(),
  country:text(80),
}).strict().refine(data=>data.intent==='team'||Boolean(data.website))

// One first shop per workspace. Reuse the receipt after an ambiguous network
// failure. No changes to the existing Business collection or paid plan.
const objectId = mongoose.Schema.Types.ObjectId
const Receipt = mongoose.model('SimpleSetupReceipt', new mongoose.Schema({
  _id: objectId,
  owner: {type:objectId,required:true},
  business: {type:objectId,required:true},
  digest: {type:String,required:true},
}, {timestamps:true}))

const conflict = res => res.status(409).json({code:'EXISTING_BUSINESS'})
export function confirmFirstShop(Preference, adaptive=false) {
  return async (req,res) => {
    const {workspaceId, user} = req
    if (!setupAllowed(req,adaptive)) return res.sendStatus(404)
    if (adaptive && (req.dashboardAccess||req.workspace?.mobileLocal)) return res.sendStatus(403)
    const parsed = (adaptive?businessConfirmation:confirmation).safeParse(req.body)
    if (!parsed.success) return res.status(400).json({code:'INVALID_SETUP'})
    const {name,city,offer,category,language,about,intent,website,country,siteChoices,preferredDesign} = parsed.data
    const {firstIndustry,firstMark,startWith,firstPresentation,entryChannel}=parsed.data
    if(adaptive&&((req.workspace.guidedStart&&intent!==req.workspace.guidedStart)||
      (parsed.data.agencyBrief&&intent!=='team')))return res.sendStatus(400)
    if(entryChannel==='work'&&(preferredDesign||firstPresentation||firstMark||siteChoices?.length))return res.sendStatus(400)
    if(entryChannel&&(req.workspace?.guidedStart!=='local'||startWith||firstIndustry||
      (entryChannel==='website'&&(firstPresentation||siteChoices?.includes('orders')))))return res.sendStatus(400)
    if(firstPresentation&&entryChannel==='store'){
      if(!storeDesigner(req))return res.sendStatus(403)
      if(preferredDesign!==firstPresentation.design||!activity.safeParse(offer).success)return res.sendStatus(400)
    }else if(firstPresentation){
      if(!(presentationEnabled(workspaceId)||(startWith==='store'&&storeDesigner(req)))||!firstWebsiteAllowed(req))return res.sendStatus(403)
      if(startWith!=='store'&&(!firstIndustry||preferredDesign!==firstPresentation.design))return res.sendStatus(400)
    }
    if(startWith&&!firstChannelAllowed(req))return res.sendStatus(403)
    if(startWith&&(category!==offer||about||siteChoices||!activity.safeParse(offer).success||
      (startWith==='store'?Boolean(firstIndustry||preferredDesign||firstMark):!firstIndustry)))return res.sendStatus(400)
    if(firstMark&&firstIndustry!=='other')return res.sendStatus(400)
    if(firstIndustry&&(!firstWebsiteAllowed(req)||!preferredDesign||!activity.safeParse(offer).success||category!==offer||
      siteChoices?.length||about))return res.sendStatus(400)
    const digest = createHash('sha256').update(JSON.stringify(parsed.data)).digest('hex')
    const scope = {userId:user._id,workspaceId}
    const preferences = adaptive
      ? {mode:'advanced',businessType:intent==='web'?'medium':'agency',goal:'visibility',language}
      : {mode:'simple',businessType:'small',goal:'sales',language}
    async function replay() {
      const prior = await Receipt.findOne({_id:workspaceId,owner:user._id,digest}).lean()
      if (!prior || !await Business.exists({_id:prior.business,workspaceId,isActive:true})) return conflict(res)
      return res.json({businessId:prior.business,replayed:true})
    }
    try {
      const id = await mongoose.connection.transaction(async session => {
        if (await Business.exists({workspaceId}).session(session)) return null
        const businessId = new mongoose.Types.ObjectId()
        await Receipt.create([{_id:workspaceId,owner:user._id,business:businessId,digest}],{session})
        if (!adaptive && !((req.workspace?.mobileLocal||req.workspace?.guidedStart==='local') && req.dashboardAccess)) await enrollLocalOwner(user._id,workspaceId,session)
        // A V2 owner choosing a website through the short design path has
        // the same intent as one arriving with a reviewed website brief.
        // Preserve the design and the legacy opt-in conversion path separately.
        const channel=entryChannel||(startWith==='website'&&req.workspace.trialVersion==='verified-v2'?'website':undefined)
        const profile=adaptive ? {country,website:website||'',description:about||'',
          ...(parsed.data.objective?{onboarding:{objective:parsed.data.objective,agency:parsed.data.agencyBrief}}:{})} :
          {country:'India',localOffer:offer,...(channel?{entryChannel:channel}:{}),...(firstPresentation?{firstPresentation}:{}),description:about || offer,...(startWith?{startWith}:{}),...(firstIndustry?{firstIndustry,firstMark}:{}),...(preferredDesign?{preferredDesign}:{}),...(siteChoices?{siteChoices}:{})}
        await Business.create([{_id:businessId,workspaceId,name,city,category,...profile}],{session})
        await Preference.updateOne(scope,{$set:preferences},{session,upsert:true,runValidators:true})
        await PlatformAudit.create([{workspace:workspaceId,actor:user._id,action:adaptive?'confirm_first_'+intent:'confirm_first_shop',
          reason:'Owner confirmed private business profile',after:{businessId,...(startWith?{startWith}:{})}}],{session})
        return businessId
      })
      if (!id) return replay()
      return res.status(201).json({businessId:id,replayed:false})
    } catch (err) {
      if (err.code===11000) return replay()
      throw err
    }
  }
}
