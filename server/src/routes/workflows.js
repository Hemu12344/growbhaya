import {Router} from 'express'
import mongoose from 'mongoose'
import {rateLimit} from 'express-rate-limit'
import {getPlanStatus} from '../config/entitlements.js'
import {verificationStep} from '../services/registrationChecks.js'
import {mutation,revise,workRequest,proposeWorkflow} from '../services/workflows.js'
import {modelChoices,decideModel,publicChoice} from '../services/modelRouting.js'
import {spendWorkspace} from '../services/aiSpend.js'
import {meteredDraft,shopBalance} from '../services/shopCredits.js'
import {Lead} from './leads.js'
import Audit from '../models/PlatformAudit.js'
import Business from '../models/Business.js'
import SetupBudget from '../models/SetupBudget.js'

const {ObjectId,Mixed}=mongoose.Schema.Types
const schema=new mongoose.Schema({
 workspaceId:ObjectId,businessId:ObjectId,owner:ObjectId,boardId:String,revision:Number,
 design:Mixed,rows:[Mixed]
},{timestamps:true,versionKey:false})
schema.index({workspaceId:1,businessId:1,owner:1,boardId:1},{unique:true})
export const WorkBoard=mongoose.model('WorkBoard',schema)
const limits={trial:1,starter:2,growth:5,agency:10,enterprise:20}
const router=Router()
const validId=s=>/^[a-f0-9]{24}$/.test(s)
const active=req=>getPlanStatus(req.workspace).allowed
const ai=req=>(modelChoices(req,'workflow')||[]).map(publicChoice)
const publicBoard=b=>({boardId:b.boardId,revision:b.revision,design:b.design,rows:b.rows})
router.use('/:business',async(req,res,next)=>{
 res.set('Cache-Control','private, no-store')
 const {workspaceId,workspace,workspaceRole,user}=req
 if(workspaceRole!=='owner'||String(workspace.owner)!==String(user._id)||verificationStep(user)||
    String(workspaceId)!==String(workspace._id)||!validId(req.params.business))return res.sendStatus(403)
 const businessId=req.params.business
 if(!await Business.exists({_id:businessId,workspaceId,isActive:true}))return res.sendStatus(404)
 req.workScope={workspaceId,businessId,owner:user._id}
 if(req.method!=='GET'&&!active(req))return res.sendStatus(402)
 next()
})
router.get('/:business',async(req,res)=>{
 const scope=req.workScope
 const [boards,leads,credits]=await Promise.all([
  WorkBoard.find(scope).sort({createdAt:1}).lean(),
  Lead.find({workspaceId:scope.workspaceId,businessId:scope.businessId}).sort({updatedAt:-1}).limit(500).select('name').lean(),
  shopBalance(req.workspace)
 ])
 res.json({boards:boards.map(publicBoard),leads,credits,active:active(req),limit:limits[req.workspace.plan]||0,options:active(req)?ai(req):[]})
})
router.post('/:business/propose',rateLimit({windowMs:60000,limit:6}),async(req,res)=>{
 const input=workRequest.safeParse(req.body)
 if(!input.success)return res.sendStatus(400)
 const {approval,brief,language}=input.data
 const config=decideModel(req,approval,()=>null,'workflow')
 if(!config||!config.version||spendWorkspace()!==String(req.workspaceId))return res.sendStatus(409)
 if(!await SetupBudget.reserve(String(req.workspaceId),'suggestions'))return res.sendStatus(429)
 try{
  const design=await meteredDraft(req,'workflow',config.provider,[req.workScope.businessId,brief,language],
   ()=>proposeWorkflow(config,{brief,language}))
  if(!design)return res.sendStatus(429)
  res.json({design})
 }catch{res.sendStatus(503)}
})
router.put('/:business/:board',rateLimit({windowMs:60000,limit:60}),async(req,res)=>{
 const parsed=mutation.safeParse(req.body)
 if(!parsed.success||!mongoose.isObjectIdOrHexString(req.params.board))return res.sendStatus(400)
 const scope=req.workScope
 const input=parsed.data
 const filter={...scope,boardId:req.params.board}
 const {workspaceId,businessId,owner}=scope
 try{
  const result=await mongoose.connection.transaction(async session=>{
   // Serialize competing creates on a single business to enforce the plan cap.
   if(input.action==='create'){
    const lock=await Business.updateOne({_id:businessId,workspaceId,isActive:true},{$inc:{workRevision:1}},{session,timestamps:false})
    if(!lock.modifiedCount||input.revision!==0)return 409
    if(await WorkBoard.countDocuments(scope).session(session)>=limits[req.workspace.plan])return 403
   }else if(!await Business.exists({_id:businessId,workspaceId,isActive:true}).session(session))return 404
   if(input.row?.lead&&!await Lead.exists({_id:input.row.lead,workspaceId,businessId}).session(session))return 400
   const board=await WorkBoard.findOne(filter).session(session).lean()
   if((board?.revision||0)!==input.revision||Boolean(board)===(input.action==='create'))return 409
   const next=board?revise(board,input):{design:input.design,rows:[]}
   if(!next)return 400
   const values={design:next.design,rows:next.rows,revision:input.revision+1}
   if(!board)await WorkBoard.create([{...filter,...values}],{session})
   else if(!(await WorkBoard.updateOne({...filter,revision:input.revision},{$set:values},{session})).modifiedCount)return 409
   await Audit.create([{workspace:workspaceId,actor:owner,action:'workflow_'+input.action,reason:'Private work change approved',
    after:{businessId,boardId:filter.boardId,revision:values.revision,record:input.row?.id||input.id}}],{session})
   return {...values,boardId:filter.boardId}
  })
  if(typeof result==='number')return res.sendStatus(result)
  res.json(result)
 }catch(error){if(error.code===11000)return res.sendStatus(409);throw error}
})
export default router
