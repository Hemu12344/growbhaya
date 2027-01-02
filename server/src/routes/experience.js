import workflows from './workflows.js'
import {trialSite} from '../services/trialSite.js'
import {nearby} from '../services/nearby.js'
import {actionDesign} from '../services/actionDesign.js'
import {firstDesign} from '../services/firstWebsite.js'
import {designStudio,studioOffer} from '../services/designStudio.js'
import {previewHomepage} from '../services/homepageSetup.js'
import {shopBalance} from '../services/shopCredits.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import {shopBrief,recommendStyles} from '../services/shopBrief.js'
import {dashboardLocked,requestDashboard} from '../services/dashboardAccess.js'
import {confirmFirstShop} from '../services/simpleSetup.js'
import requireWorkspaceRole from '../middleware/requireWorkspaceRole.js'
import {requireActivePlan} from '../middleware/requireEntitlement.js'
import {Router} from 'express'
import mongoose from 'mongoose'
import {z} from 'zod'
import auth from '../middleware/requireAuth.js'

const schema=new mongoose.Schema({
 userId:{type:mongoose.Schema.Types.ObjectId,required:true},
 workspaceId:{type:mongoose.Schema.Types.ObjectId,required:true},
 businessType:{type:String,enum:['small','medium','large','agency'],default:'small'},
 language:{type:String,enum:['en','hi','hinglish'],default:'en'},
 mode:{type:String,enum:['simple','advanced'],default:'simple'},
 goal:{type:String,enum:['customers','sales','visibility','marketing'],default:'customers'}
},{timestamps:true})
schema.index({userId:1,workspaceId:1},{unique:true})
export const ExperiencePreference=mongoose.model('ExperiencePreference',schema)
const input=z.object({businessType:z.enum(['small','medium','large','agency']),language:z.enum(['en','hi','hinglish']),mode:z.enum(['simple','advanced']),goal:z.enum(['customers','sales','visibility','marketing'])}).partial().strict()
const router=Router()
const scope=req=>({userId:req.user._id,workspaceId:req.workspaceId})
const publicValues=(p,access)=>p?{businessType:p.businessType,language:p.language,mode:dashboardLocked(access)?'simple':p.mode,goal:p.goal}:null
router.use(auth)
router.use('/work',requireWorkspaceRole('owner'),workflows)
router.post('/nearby',requireWorkspaceRole('owner'),requireActivePlan,nearby)
router.post('/advanced-request',requireWorkspaceRole('owner'),requestDashboard)
router.get('/simple/credits',requireWorkspaceRole('owner'),async(req,res)=>{
 if(!simpleSetupEnabled(req.workspaceId))return res.sendStatus(404)
 res.set('Cache-Control','no-store').json(await shopBalance(req.workspace))
})
router.post('/simple/action-design',requireWorkspaceRole('owner'),requireActivePlan,actionDesign)
router.post('/simple/trial-site',requireWorkspaceRole('owner'),requireActivePlan,trialSite)
router.post('/simple/first-design',requireWorkspaceRole('owner'),requireActivePlan,firstDesign)
router.post('/simple/designs',requireWorkspaceRole('owner'),requireActivePlan,designStudio)
router.post('/simple/styles',requireWorkspaceRole('owner'),requireActivePlan,(req,res)=>studioOffer(req)?res.sendStatus(409):recommendStyles(req,res))
router.post('/simple/brief',requireWorkspaceRole('owner'),requireActivePlan,shopBrief)
router.post('/entry/preview',requireWorkspaceRole('owner'),requireActivePlan,previewHomepage)
router.post('/entry/confirm',requireWorkspaceRole('owner'),requireActivePlan,confirmFirstShop(ExperiencePreference,true))
router.post('/simple/confirm',requireWorkspaceRole('owner'),requireActivePlan,confirmFirstShop(ExperiencePreference))
router.get('/',async(req,res)=>{
 res.set('Cache-Control','no-store')
 res.json({data:publicValues(await ExperiencePreference.findOne(scope(req)).lean(),req.dashboardAccess)})
})
router.patch('/',async(req,res)=>{
 const parsed=input.safeParse(req.body)
 if(!parsed.success||!Object.keys(parsed.data).length)return res.sendStatus(400)
 if (parsed.data.mode==='advanced' && dashboardLocked(req.dashboardAccess)) {
   return res.status(403).json({code:'APPROVAL_REQUIRED',message:'Request advanced dashboard access from Settings.'})
 }
 const p=await ExperiencePreference.findOneAndUpdate(scope(req),{$set:parsed.data},{upsert:true,returnDocument:'after',runValidators:true})
 res.json({data:publicValues(p,req.dashboardAccess)})
})
export default router
