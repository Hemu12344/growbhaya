import {modelSetup} from '../services/modelRouting.js'
import {newTrialDays} from '../services/verifiedTrial.js'
import {firstWebsiteEnabled} from '../services/firstWebsite.js'
import {registerPilot} from './pilotObservation.js'
import {pilotContext} from '../services/pilotObservation.js'
import {phoneOptions} from '../services/phoneDelivery.js'
import {loginMethods} from '../services/loginIdentity.js'
import {enrollment} from '../services/registrationChecks.js'
import {spendStatus} from '../services/aiSpend.js'
import {operatorOverview} from '../services/operatorOverview.js'
import mongoose from 'mongoose'
import {Router} from 'express'
import {z} from 'zod'
import User from '../models/user.js'
import Workspace from '../models/workspace.js'
import Scan from '../models/Scan.js'
import Order from '../models/BillingOrder.js'
import Audit from '../models/PlatformAudit.js'
import {PLANS,billingEnabled} from '../config/entitlements.js'
import auth from '../middleware/requireAuth.js'
import role from '../middleware/requirePlatformRole.js'

const pages=['search','overview','businesses','intelligence','tools','scans','analytics','recommendations','reports','team','subscription','notifications','settings','workspace','login','onboarding','invitation','scanDetails']
export const settings=z.object({
 testimonials:z.array(z.object({quote:z.string().trim().min(5).max(300),author:z.string().trim().min(2).max(90),approved:z.literal(true)}).strict()).max(6).default([]),
 headline:z.string().trim().min(2).max(95), description:z.string().trim().min(2).max(320),
 cta:z.string().trim().min(1).max(35),announcement:z.string().trim().max(180),
 maintenance:z.boolean(),pauseSignup:z.boolean(),pauseCheckout:z.boolean(),
 features:z.boolean(),pricing:z.boolean(),faq:z.boolean(),
 pages:z.record(z.enum(pages),z.object({title:z.string().trim().max(50),note:z.string().trim().max(250),hidden:z.boolean()}).strict())
}).strict()
const defaults={testimonials:[],headline:'Where do customers find you?',description:'Track your website on Google and Bing, see who AI recommends, and find the next page worth improving.',cta:'Start free trial',announcement:'',maintenance:false,pauseSignup:false,pauseCheckout:false,features:true,pricing:true,faq:true,pages:Object.fromEntries(pages.map(k=>[k,{title:'',note:'',hidden:false}]))}
const Config=mongoose.model('SiteConfig',new mongoose.Schema({_id:String,revision:Number,content:mongoose.Schema.Types.Mixed}))
let cache,until=0
async function read(){
 if(Date.now()<until&&cache)return cache
 const doc=await Config.findById('public').lean()
 cache=doc?{...doc,content:{...defaults,...doc.content,pages:{...defaults.pages,...doc.content.pages}}}:{content:defaults,revision:0};until=Date.now()+5000;return cache
}
export const control=Router()
control.get('/site',async(req,res)=>{
 const {content,revision}=await read()
 res.set('Cache-Control','no-store').json({content,revision,trialDays:newTrialDays(),dualSignup:enrollment(),...(firstWebsiteEnabled()?{firstWebsite:true}:{}),phoneOptions:phoneOptions(req),loginMethods:loginMethods(req),plans:PLANS,mock:process.env.NODE_ENV!=='production'&&process.env.ALLOW_MOCK_PROVIDER==='true'})
})
control.use(['/platform/pilot','/platform/metrics','/platform/site','/platform/customers','/platform/payments'],auth,role('super_admin'),(req,res,next)=>{res.set('Cache-Control','no-store');next()})
registerPilot(control)
control.put('/platform/site',async(req,res)=>{
 const parsed=settings.safeParse(req.body?.content)
 const revision=req.body?.revision
 if(!parsed.success||!Number.isSafeInteger(revision)||revision<0)return res.status(400).json({message:'Invalid page configuration. Check text lengths.'})
 try{
 await mongoose.connection.transaction(async session=>{
 const before=await Config.findById('public').session(session)
 if((before?.revision??0)!==revision)throw Object.assign(Error('Another edit was published. Refresh first.'),{status:409})
 await Config.replaceOne({_id:'public'},{_id:'public',revision:revision+1,content:parsed.data},{upsert:true,session})
 await Audit.create([{actor:req.user._id,workspace:req.workspaceId,action:'publish_site',reason:'Site revision '+(revision+1),before:before?.content||defaults,after:parsed.data}],{session})
 })
 }catch(e){if(e.code===11000)return res.status(409).json({message:'Refresh to load the latest version.'});throw e}
 until=0;res.json({revision:revision+1})
})
const day={$dateToString:{date:'$createdAt',format:'%Y-%m-%d',timezone:'Asia/Kolkata'}}
control.get('/platform/metrics',async(req,res)=>{
 const since=new Date(Date.now()-30*86400000)
 const [users,spaces,orders,signups,activity,audit,receipts]=await Promise.all([
 User.countDocuments(),Workspace.countDocuments(),
 Order.aggregate([{$match:{mode:'live',status:'paid',paidAt:{$gte:since}}},{$group:{_id:null,total:{$sum:'$amount'},count:{$sum:1}}}]),
 User.aggregate([{$match:{createdAt:{$gte:since}}},{$group:{_id:day,users:{$sum:1}}}]),
 Scan.aggregate([{$match:{createdAt:{$gte:since}}},{$group:{_id:day,scans:{$sum:1},failed:{$sum:{$cond:[{$eq:['$status','failed']},1,0]}}}}]),
 Audit.find().select('action actor workspace reason createdAt').populate('actor','email').sort({createdAt:-1}).limit(25).lean(),
 Order.aggregate([{$match:{mode:'live',status:'paid',paidAt:{$gte:since}}},{$group:{_id:{$dateToString:{date:'$paidAt',format:'%Y-%m-%d',timezone:'Asia/Kolkata'}},rupees:{$sum:{$divide:['$amount',100]}}}}])
 ])
 res.json({...(process.env.AI_SPEND_WORKSPACES?{aiSpend:await spendStatus()}:{}),modelSetup:modelSetup(),operations:operatorOverview(),...(pilotContext(req.workspaceId)?{pilot:true}:{}),users,spaces,paid:orders[0]?.total||0,count:orders[0]?.count||0,signups,activity,audit,receipts,billing:billingEnabled()?process.env.RANKAI_BILLING_MODE:'disabled'})
})
control.get(['/platform/customers','/platform/payments'],async(req,res)=>{
 const customers=req.path.toLowerCase().includes('customers')
 const page=Math.min(100000,Math.max(1,Math.floor(+req.query.page||1)))
 const q=String(req.query.q||'').trim().slice(0,80)
 const like=new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i')
 const filter=q?{$or:(customers?[{email:like},{name:like}]:[{providerOrderId:like},{providerPaymentId:like},{status:like},{plan:like}]).concat(mongoose.isObjectIdOrHexString(q)?[customers?{'memberships.workspace':q}:{workspaceId:q},{_id:q}]:[])}:{}
 const model=customers?User:Order
 const request=customers?User.find(filter).select('name email status platformRole emailVerified createdAt lastLoginAt memberships').populate('memberships.workspace','name plan status usagePeriodKey monthlyScansUsed monthlyResponsesUsed'):Order.find(filter).populate('workspaceId','name')
 const [rows,total]=await Promise.all([request.sort({createdAt:-1,_id:-1}).skip((page-1)*25).limit(25).lean(),model.countDocuments(filter)])
 res.json({rows,total})
})
export async function guard(req,res,next){
 if(mongoose.connection.readyState!==1||!['POST','PATCH','DELETE','PUT'].includes(req.method))return next()
 const path=req.path.toLowerCase().replace(/\/+$/,'')
 if(['/account/otp','/account/verify','/auth/login','/auth/switch-workspace','/subscriptions/verify'].includes(path)||path.startsWith('/platform/')||path.endsWith('/reconcile'))return next()
 const {content:c}=await read()
 if(c.maintenance||(c.pauseSignup&&['/auth/register','/auth/mobile/first/send','/auth/mobile/first/verify','/auth/mobile/register/send','/auth/mobile/register/verify','/auth/google/register','/workspaces/invitations/register'].includes(path))||(c.pauseCheckout&&path==='/subscriptions/orders'))return res.status(503).json({message:'This action is temporarily paused. Please try later.'})
 next()
}
control.patch('/platform/customers/:id',async(req,res)=>{
 const {id}=req.params,{action,reason}=req.body||{}
 if(!mongoose.isObjectIdOrHexString(id)||!['revoke','suspend','restore'].includes(action)||typeof reason!=='string'||reason.trim().length<8||reason.length>500)return res.status(400).json({message:'Enter a reason of 8–500 characters.'})
 await mongoose.connection.transaction(async session=>{
 const user=await User.findOne({_id:id,platformRole:'user'}).session(session)
 if(!user)throw Object.assign(Error('Account not available.'),{status:404})
 const before=user.status
 if(action!=='revoke')user.status=action==='restore'?'active':'suspended'
 user.tokenVersion=(user.tokenVersion||0)+1
 await user.save({session})
 await Audit.create([{actor:req.user._id,workspace:req.workspaceId,action:'account_'+action,reason:reason.trim(),before:{id,status:before},after:{id,status:user.status}}],{session})
 })
 res.json({success:true})
})
control.get('/insights',auth,async(req,res)=>{
 if(req.workspaceRole==='client_viewer')return res.sendStatus(403)
 const providers=await Scan.aggregate([
 {$match:{workspaceId:req.workspaceId,status:'completed',completedAt:{$gte:new Date(Date.now()-30*86400000)}}},
 {$unwind:'$results'},{$match:{'results.status':'completed','results.geoAnalysis.mentionStatus':{$ne:'uncertain'},'results.provider':{$in:['openai','gemini', 'claude', 'perplexity']}}},
 {$group:{_id:'$results.provider',answers:{$sum:1},mentions:{$sum:{$cond:['$results.mentioned',1,0]}},grounded:{$sum:{$cond:[{$eq:['$results.evidenceType','search_grounded']},1,0]}}}}
 ])
 res.json({providers,answers:providers.reduce((a,r)=>a+r.answers,0),mentions:providers.reduce((a,r)=>a+r.mentions,0)})
})
