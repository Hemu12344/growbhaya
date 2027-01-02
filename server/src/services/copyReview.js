import {z} from 'zod'
import {modelApproval} from './modelRouting.js'
import {setupAllowed} from '../config/guidedRegistration.js'
import {enrolled} from '../config/merchantPilot.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import {paidActive} from '../config/entitlements.js'
import {hasDesignBudget,spendWorkspace} from './aiSpend.js'

export const reviewPilot=id=>enrolled(id,process.env.SHOP_COPY_REVIEW_WORKSPACES)
export function reviewAvailable(req,config){
 const {workspace:w,workspaceId:id}=req
 return Boolean(reviewPilot(id)&&simpleSetupEnabled(id)&&req.dashboardAccess&&req.workspaceRole==='owner'&&
   req.user?._id&&String(w.owner)===String(req.user._id)&&String(w._id)===String(id)&&setupAllowed(req)&&
   paidActive(w)&&config&&hasDesignBudget(id,w.plan,config.provider,config.model))
}

const safe=s=>!/[<>@\p{Cc}\p{Cf}]|(?:\p{N}[ .()+-]*){8,}|(?:https?:|www\.)|(?:password|token|api[_-]?key)\s*[:=]/iu.test(s)
const fact=n=>z.string().min(1).max(n).refine(s=>s.trim()&&safe(s))
const facts=z.object({name:fact(200),category:fact(100),city:fact(100),localOffer:fact(180)}).strict()
export const copyRequest=z.object({
 language:z.enum(['English','Hindi','Hinglish']),style:z.enum(['Editorial','Modern','Elegant','Explore']),
 requirements:z.string().trim().max(500),
 approval:modelApproval.optional(),
 review:z.object({consent:z.literal(true),provider:z.enum(['openai','gemini','claude','perplexity']),facts}).strict().optional()
}).strict()

// Bind the disclosed fields to this business at the instant of approval. Do
// not include its free-form description, documents, photos or contact fields.
export function reviewedSource(req,config,input){
 const {review,requirements}=input
 if(!reviewAvailable(req,config)||spendWorkspace()!==String(req.workspaceId)||review?.consent!==true||
   review.provider!==config.provider||requirements.length>180||!safe(requirements))return null
 const b=req.growthBusiness
 if(String(b.workspaceId)!==String(req.workspaceId)||Object.entries(review.facts).some(([k,v])=>b[k]!==v))return null
 const {name,category,city,localOffer}=review.facts
 const items=localOffer.split(/[,،;]+|\s+(?:aur|और|and)\s+/i).map(v=>v.trim()).filter(v=>v&&v.length<=150)
 return {name,category,city,description:localOffer,services:items.slice(0,20)}
}

export function checkReviewedText(draft){
 const values=[draft.headline,draft.tagline,draft.cta,draft.aboutTitle,draft.about||'',
  ...(draft.services||[]).map(s=>s.description),...(draft.faq||[]).flatMap(s=>[s.question,s.answer])]
 if(!values.every(s=>typeof s==='string'&&safe(s)&&!/[₹$€£]|\b(?:rs\.?|inr)\s*\d/iu.test(s)))throw Error('Unsafe suggestion')
 return draft
}
