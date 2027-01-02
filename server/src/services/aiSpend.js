import {AsyncLocalStorage} from 'node:async_hooks'
import {randomUUID} from 'node:crypto'
import mongoose from 'mongoose'
import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import Workspace from '../models/workspace.js'
import PlatformAudit from '../models/PlatformAudit.js'
import {getPlanStatus} from '../config/entitlements.js'

const context=new AsyncLocalStorage()
const providers=['gemini','openai','claude','perplexity']
const Bucket=mongoose.model('AiSpendBucket',new mongoose.Schema({
  _id:String,tokens:{type:Number,default:0},used:{type:Number,default:0},held:{type:Number,default:0},calls:{type:Number,default:0}
}))
const Gate=mongoose.model('AiSpendGate',new mongoose.Schema({
  _id:String,paused:{type:Boolean,default:false},revision:{type:Number,default:0},sequence:{type:Number,default:0}
}))
const entrySchema=new mongoose.Schema({
  _id:String,workspace:mongoose.Schema.Types.ObjectId,provider:String,model:String,action:String,
  month:String,state:String,reserve:Number,tokenHold:Number,used:Number,input:Number,output:Number,rateVersion:String,
},{timestamps:true})
entrySchema.index({workspace:1,month:1,createdAt:-1})
entrySchema.index({state:1,createdAt:1})
const Entry=mongoose.model('AiSpendEntry',entrySchema)
const month=()=>new Date().toISOString().slice(0,7)
export const withSpendWorkspace=(id,run)=>context.run(String(id),run)
export const metering=()=>enrolled(context.getStore(),process.env.AI_SPEND_WORKSPACES)
// Keep older installations unchanged until the explicit deployment switch is set.
export const providerHold=(env=process.env)=>env.AI_PROVIDER_MODE!==undefined&&env.AI_PROVIDER_MODE!=='metered'
const money=z.number().int().min(1).max(1e9)
const config=z.object({
  version:z.string().trim().min(1).max(60),
  planTokens:z.record(z.string(),money),providerTokens:z.partialRecord(z.enum(providers),money),
  plans:z.record(z.string(),money),
  providers:z.partialRecord(z.enum(providers),money),
  rates:z.record(z.string(),z.object({input:money,output:money,fixed:money})),
})
function policy(){
  try{return config.parse(JSON.parse(process.env.AI_SPEND_POLICY))}catch{return null}
}
function blocked(){
  throw Object.assign(new Error('AI budget unavailable. Continue manually or contact support.'),{status:429,code:'AI_BUDGET'})
}
const cost=(r,input,output)=>r.fixed+Math.ceil((r.input*input+r.output*output)/1e6)
async function ensure(model,_id){
  try{await model.updateOne({_id},{$setOnInsert:{_id}},{upsert:true})}
  catch(e){if(e.code!==11000)throw e}
}
function tokens(response){
  const u=response?.usageMetadata||response?.usage
  const input=u?.promptTokenCount??u?.input_tokens??u?.prompt_tokens
  const total=u?.totalTokenCount??u?.total_tokens
  const completion=u?.output_tokens??u?.completion_tokens??u?.candidatesTokenCount
  const output=Number.isSafeInteger(total)?Math.max(total-input,completion??0):completion
  if(!Number.isSafeInteger(input)||input<=0||!Number.isSafeInteger(output)||output<0)return null
  return {input,output}
}

// Reserve on every transport attempt, including worker retries. Never persist
// prompts or replies. Unknown outcomes keep their full hold until reconciliation.
export async function budgeted({provider,model,prompt,maxOutput,action,grounded=false},run){
  if(providerHold()||(process.env.AI_PROVIDER_MODE==='metered'&&!metering()))blocked()
  if(!metering())return run()
  const workspace=context.getStore()
  const p=policy()
  const rate=p?.rates[provider+'/'+model]
  if(!rate||!p.providers[provider]||grounded||!providers.includes(provider))blocked()
  const period=month()
  const inputBudget=Buffer.byteLength(prompt,'utf8')+512
  const tokenHold=inputBudget+maxOutput
  const reserve=cost(rate,inputBudget,maxOutput)
  if(!Number.isSafeInteger(reserve)||reserve<1||reserve>1e9)blocked()
  const id=randomUUID()
  const keys=[workspace+':'+period,provider+':'+period]
  await Promise.all([ensure(Gate,provider),...keys.map(k=>ensure(Bucket,k))])
  await mongoose.connection.transaction(async session=>{
    const w=await Workspace.findOne({_id:workspace,status:'active'}).session(session).lean()
    if(!w||!getPlanStatus(w).allowed||!p.plans[w.plan])blocked()
    const gate=await Gate.updateOne({_id:provider,paused:false},{$inc:{sequence:1}},{session})
    if(!gate.modifiedCount)blocked()
    const caps=[p.plans[w.plan],p.providers[provider]]
    const budgets=[p.planTokens[w.plan],p.providerTokens[provider]]
    if(!budgets.every(Boolean))blocked()
    for(const [i,_id] of keys.entries()){
      const hold=await Bucket.updateOne({_id,$expr:{$and:[
        {$lte:[{$add:['$used','$held',reserve]},caps[i]]},
        {$lte:[{$add:[{$ifNull:['$tokens',0]},tokenHold]},budgets[i]]}
      ]}},{$inc:{held:reserve,tokens:tokenHold,calls:1}},{session})
      if(!hold.modifiedCount)blocked()
    }
    await Entry.create([{_id:id,workspace,provider,model,month:period,action,reserve,tokenHold,state:'held',rateVersion:p.version}],{session})
  })
  const result=await run()
  const counts=tokens(result)
  if(!counts)return result
  const used=cost(rate,counts.input,counts.output)
  if(!Number.isSafeInteger(used)||used<1)return result
  await mongoose.connection.transaction(async session=>{
    const changed=await Entry.updateOne({_id:id,state:'held'},{$set:{...counts,used,state:'settled'}},{session})
    if(!changed.modifiedCount)blocked()
    const total=counts.input+counts.output
    const updated=await Bucket.updateMany({_id:{$in:keys}},{$inc:{held:-reserve,used,tokens:total-tokenHold}},{session})
    if(updated.modifiedCount!==2)blocked()
    if(used>reserve||total>tokenHold)await Gate.updateOne({_id:provider},{$set:{paused:true},$inc:{revision:1}},{session})
  })
  return result
}

export async function spendStatus(){
  const now=month()
  const p=policy()
  const [settings,rows]=await Promise.all([Gate.find().lean(),Bucket.find({_id:{$in:providers.map(k=>k+':'+now)}}).lean()])
  const holds=await Entry.find({state:'held',createdAt:{$lte:stale()}})
    .select('workspace provider model createdAt reserve').sort({createdAt:1}).limit(25).lean()
  return {period:now,holds,providers:providers.map(provider=>{
    const gate=settings.find(g=>g._id===provider)
    const row=rows.find(b=>b._id===provider+':'+now)
    return {provider,revision:gate?.revision||0,paused:!!gate?.paused,limit:p?.providers[provider]||0,
      tokens:row?.tokens||0,tokenLimit:p?.providerTokens[provider]||0,used:row?.used||0,held:row?.held||0,calls:row?.calls||0}
  })}
}
const change=z.object({provider:z.enum(providers),revision:z.number().int().nonnegative(),
  paused:z.boolean(),reason:z.string().trim().min(8).max(300)}).strict()
export async function setSpendGate(req,res){
  const input=change.safeParse(req.body)
  if(!input.success)return res.sendStatus(400)
  const {provider,paused,revision,reason}=input.data
  await ensure(Gate,provider)
  const changed=await mongoose.connection.transaction(async session=>{
    const row=await Gate.updateOne({_id:provider,revision,paused:!paused},{$set:{paused},$inc:{revision:1}},{session})
    if(!row.modifiedCount)return false
    await PlatformAudit.create([{actor:req.user._id,workspace:req.workspaceId,action:'ai_provider_control',
      reason,before:{provider,paused:!paused,revision},after:{provider,paused,revision:revision+1}}],{session})
    return true
  })
  return res.sendStatus(changed?200:409)
}

// Reconcile only abandoned attempts. Current work is never released by a timer.
const stale=()=>new Date(Date.now()-5*60*1000)
const resolution=z.object({id:z.uuid(),used:z.number().int().min(0).max(1e9),reason:z.string().trim().min(8).max(300)}).strict()
export async function reconcileSpend(req,res){
  const input=resolution.safeParse(req.body)
  if(!input.success)return res.sendStatus(400)
  const {id,used,reason}=input.data
  const ok=await mongoose.connection.transaction(async session=>{
    const receipt=await Entry.findOneAndUpdate({_id:id,state:'held',createdAt:{$lte:stale()}},
      {$set:{state:'reviewed',used}},{session})
    if(!receipt)return false
    const {workspace,month,provider,reserve}=receipt
    const keys=[workspace+':'+month,provider+':'+month]
    const result=await Bucket.updateMany({_id:{$in:keys},held:{$gte:reserve}},{$inc:{held:-reserve,used,tokens:used===0?-(receipt.tokenHold||0):0}},{session})
    if(result.modifiedCount!==2)throw Error('Review reservation balances')
    if(used>reserve)await Gate.updateOne({_id:provider},{$set:{paused:true},$inc:{revision:1}},{session})
    await PlatformAudit.create([{actor:req.user._id,workspace,action:'ai_cost_review',reason,
      before:{id,provider,reserve},after:{used}}],{session})
    return true
  })
  return res.sendStatus(ok?200:409)
}

export const spendWorkspace=()=>context.getStore()
export function extendedScanProviders(id){
  if(!enrolled(id,process.env.AI_SCAN_EXTENSIONS_WORKSPACES)||!enrolled(id,process.env.AI_SPEND_WORKSPACES))return []
  const p=policy()
  return [['claude','ANTHROPIC'],['perplexity','PERPLEXITY']].filter(([provider,prefix])=>{
    const model=process.env[prefix+'_MODEL']
    return process.env[prefix+'_API_KEY']&&model&&p?.providers[provider]&&p.providerTokens[provider]&&p.rates[provider+'/'+model]
  }).map(([provider])=>provider)
}

// Publishing a list of providers in the design studio requires a priced model
// and both spend and token ceilings. Each transport still reserves atomically.
export function hasDesignBudget(id,plan,provider,model){
  if(providerHold()||!enrolled(id,process.env.AI_SPEND_WORKSPACES))return false
  const p=policy()
  return Boolean(p?.plans[plan]&&p.planTokens[plan]&&p.providers[provider]&&
    p.providerTokens[provider]&&p.rates[provider+'/'+model])
}

// No network, no credentials returned and no customer data in setup diagnostics.
export function fundingSummary(provider,model){
  const p=policy()
  const rates=!!p?.rates[provider+'/'+model]
  const caps=!!(p?.providers[provider]&&p?.providerTokens[provider])
  const plans=['trial','starter','growth','agency','enterprise'].filter(k=>p?.plans[k]&&p?.planTokens[k])
  return {rates,caps,plans}
}
