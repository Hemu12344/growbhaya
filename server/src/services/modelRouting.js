import {createHash} from 'node:crypto'
import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import {getPlanStatus} from '../config/entitlements.js'
import {verificationStep} from './registrationChecks.js'
import {providerHold,fundingSummary,hasDesignBudget,metering,spendWorkspace} from './aiSpend.js'
import {writerStatus} from './studioStatus.js'
import {providerText} from './shopBrief.js'

const names={gemini:'GEMINI',openai:'OPENAI',claude:'ANTHROPIC',perplexity:'PERPLEXITY'}
const scopes={canvas:'AI_CANVAS_WORKSPACES',workflow:'AI_WORKFLOW_WORKSPACES',site:'AI_TRIAL_SITE_WORKSPACES',store:'AI_STORE_WORKSPACES',content:'AI_GROWTH_WORKSPACES',growth:'AI_GROWTH_WORKSPACES',website:'AI_WEBSITE_WORKSPACES',setup:'AI_SETUP_WORKSPACES'}
const tasks={canvas:['canvas',1850],workflow:['workflow',900],sitePair:['site',800],storeDesign:['store',1800],content:['content',1500],advice:['growth',1000],website:['website',4200],setup:['setup',1800]}
const tag=(provider,model,workspace,scope)=>createHash('sha256').update([workspace,scope,provider,model].join('/')).digest('hex').slice(0,20)
export const modelApproval=z.object({
 provider:z.enum(Object.keys(names)),version:z.string().regex(/^[a-f0-9]{20}$/),consent:z.literal(true)
}).strict()
export function providerConfiguration(provider,env=process.env){
 const prefix=names[provider]
 const key=env[prefix+'_API_KEY']
 const model=env[prefix+'_MODEL']
 const credential=!!key&&!/\s/.test(key)
 const identifier=!!model&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,139}$/.test(model)&&!model.includes('..')&&!model.includes('//')&&model!==key
 return {credential,identifier}
}
export function modelChoices(req,scope='growth'){
 const {workspace:w,workspaceId:id,user}=req
 if(!Object.hasOwn(scopes,scope))return []
 const opted=enrolled(id,process.env[scopes[scope]])
 // Keep legacy configuration only for accounts outside V2.
 if(providerHold())return []
 if(!opted&&process.env.AI_PROVIDER_MODE==='metered')return []
 if(!opted&&w?.trialVersion!=='verified-v2')return null
 if(process.env.AI_PROVIDER_MODE!=='metered'||!opted||!w?._id||String(id)!==String(w._id)||!getPlanStatus(w).allowed||
   !user?._id||verificationStep(user)||!['owner','admin','agency_manager'].includes(req.workspaceRole)||
   (req.workspaceRole==='owner'&&String(w.owner)!==String(user._id))||
   (w.plan==='trial'&&req.workspaceRole!=='owner'))return []
 if(scope==='site'&&(w.plan!=='trial'||w.trialVersion!=='verified-v2'))return []
 if(['canvas','workflow','store'].includes(scope)&&req.workspaceRole!=='owner')return []
 if(scope==='website'&&w.plan==='trial')return []
 const limit=scope==='setup'?1:({trial:1,starter:1,growth:2,agency:4,enterprise:4}[w.plan]||0)
 const bucket=scope==='content'?'growth':scope
 const order=process.env['AI_'+bucket.toUpperCase()+'_PROVIDERS']?.split(',').map(v=>v.trim())||Object.keys(names)
 return [...new Set(order)].filter(p=>Object.hasOwn(names,p)).flatMap(provider=>{
  const {credential,identifier}=providerConfiguration(provider)
  const model=process.env[names[provider]+'_MODEL']
  if(!credential||!identifier||['unknown-model','credentials'].includes(writerStatus(provider))||
     !hasDesignBudget(id,w.plan,provider,model))return []
  return [{provider,model,version:tag(provider,model,id,scope),workspace:String(id)}]
 }).slice(0,limit)
}
export const publicChoice=({provider,version})=>({provider,version})
export function choiceDetails(req,legacy,scope){
 const options=modelChoices(req,scope)
 if(options===null)return {configured:Boolean(legacy())}
 return {configured:options.length>0,choices:options.map(publicChoice)}
}
export function decideModel(req,approval,legacy,scope){
 const options=modelChoices(req,scope)
 if(options===null)return approval?null:legacy()
 if(!modelApproval.safeParse(approval).success)return null
 return options.find(x=>x.provider===approval.provider&&x.version===approval.version)||null
}
export async function routedText(config,prompt,action,request=fetch){
 const {workspace,provider,model,version}=config
 if(!Object.hasOwn(tasks,action))throw Error('Unsupported action')
 const [scope,limit]=tasks[action]
 if(process.env.AI_PROVIDER_MODE!=='metered'||!metering()||spendWorkspace()!==workspace||
    !Object.hasOwn(names,provider)||version!==tag(provider,model,workspace,scope)||
    process.env[names[provider]+'_MODEL']!==model||!enrolled(workspace,process.env[scopes[scope]]))throw Error('Model unavailable')
 if(/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\p{N}[ .()+-]*){10,}|sk-[a-z0-9_-]{16,}|AIza[\w-]{20,}|(?:password|token|api[_-]?key)\s*[:=])/iu.test(prompt))
  throw Error('Remove private data before drafting')
 return providerText({provider,model,key:process.env[names[provider]+'_API_KEY']},prompt,request,action,limit)
}

export function modelSetup(scope='growth'){
 const ids=name=>new Set((process.env[name]||'').split(',').map(x=>x.trim()).filter(x=>/^[a-f0-9]{24}$/.test(x)))
 const budgets=ids('AI_SPEND_WORKSPACES'),growth=ids(scopes[scope])
 const choices=process.env['AI_'+scope.toUpperCase()+'_PROVIDERS']?.split(',').map(v=>v.trim())||Object.keys(names)
 return Object.entries(names).map(([provider,prefix])=>{
  const {credential,identifier}=providerConfiguration(provider)
  const {rates,caps,plans}=fundingSummary(provider,process.env[prefix+'_MODEL'])
  const missing=[]
  if(process.env.AI_PROVIDER_MODE!=='metered')missing.push('metered mode')
  if(!credential)missing.push(prefix+'_API_KEY')
  if(!identifier)missing.push(prefix+'_MODEL')
  if(!rates)missing.push('model rates')
  if(!caps)missing.push('provider caps')
  const applicable=scope==='site'?plans.filter(p=>p==='trial'):['canvas','website'].includes(scope)?plans.filter(p=>p!=='trial'):plans
  if(!applicable.length)missing.push('plan caps')
  if(!choices.includes(provider))missing.push('provider selection')
  if(![...budgets].some(id=>growth.has(id)))missing.push('workspace enrollment')
  return {provider,missing,plans:applicable}
 })
}
