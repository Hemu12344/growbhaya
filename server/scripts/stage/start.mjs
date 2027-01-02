// Disposable staging only. Neither production bootstrap nor workers run here.
import {randomBytes} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import express from 'express'
import mongoose from 'mongoose'
import {bundledStage,pilotStaging} from '../../src/config/pilotStaging.js'
import {gate,accessSettings,profiles} from './gate.mjs'
import {startDatabase,uri} from './database.mjs'

const key=()=>randomBytes(32).toString('hex')
const env=process.env
const settings=accessSettings(env)
const port=Number(env.PORT)
const dist=fileURLToPath(new URL('../../../client/dist/',import.meta.url))
const html=await readFile(dist+'index.html','utf8')
const config={
  ...Object.fromEntries(['PATH','TMPDIR','RENDER','RENDER_SERVICE_NAME','RENDER_GIT_BRANCH',
    'RENDER_GIT_COMMIT','PILOT_APPROVED_REVISION','RENDER_EXTERNAL_URL'].filter(k=>env[k]).map(k=>[k,env[k]])),
  STAGE_BUNDLE:'true',NODE_ENV:'staging',GROWBHAYA_PILOT_STAGING:'true',
  CLIENT_URL:settings.origin,JWT_SECRET:key(),JWT_EXPIRES_IN:'6h',MFA_ENCRYPTION_KEY:key(),
  MONGO_URL:uri,RANKAI_BILLING_MODE:'test',LOCAL_FIRST_WEBSITE:'true',
  AI_PROVIDER_MODE:'hold',LOCAL_COVER_PREVIEW:'true',LOCAL_QUICK_ENQUIRY:'true'
}
if(!bundledStage(config)||!pilotStaging(config)||!Number.isInteger(port)||port<1024||port>65535||
   !html.includes('name="growbhaya-revision" content="'+config.RENDER_GIT_COMMIT+'"')||
   !html.includes('name="growbhaya-preview-api" content="'+settings.origin+'/api"'))
  throw Error('Unapproved or unpaired staging build.')
// Only the reviewed configuration is inherited by application code.
for(const k of Object.keys(env))delete env[k]
Object.assign(env,config)
const stop=await startDatabase().catch(error=>{
  console.error('Database startup failed.',error.name,Number(error.code)||'')
  process.exit(1)
})
for(const sig of ['SIGTERM','SIGINT'])process.once(sig,async()=>{await stop();process.exit(0)})
const {default:api}=await import('../../src/app.js')
const {default:User}=await import('../../src/models/user.js')
const {default:Workspace}=await import('../../src/models/workspace.js')
const {ownerMembership}=await import('../../src/config/guidedRegistration.js')
await Promise.all(Object.values(mongoose.models).map(m=>m.init()))

async function profile(id){
  const uid=new mongoose.Types.ObjectId()
  const guidedStart=['store','website'].includes(id)?'local':id
  const credentials={email:key().slice(0,20)+'@example.invalid',password:key()}
  const workspace=await mongoose.connection.transaction(async session=>{
    const ws=new Workspace({name:profiles[id],owner:uid,guidedStart,guidedLanguage:'en',trialVersion:'verified-v2',
      plan:id==='team'?'agency':'growth',billingMode:'manual',paidEndsAt:new Date(settings.until)})
    await ws.save({session})
    await new User({_id:uid,name:'Review owner',...credentials,emailVerified:true,
      memberships:[ownerMembership(ws)]}).save({session})
    return ws
  })
  for(const flag of ['SIMPLE_SETUP','ADAPTIVE_ENTRY','LOCAL_START_CHOICE','MERCHANT_HOME','LOCAL_ACTION_DESIGN']){
    const name=flag+'_WORKSPACES'
    env[name]=[env[name],workspace.id].filter(Boolean).join(',')
  }
  return credentials
}

const app=gate(settings,profile)
const readDraft=express.json({limit:'1500kb'})
const read=/^\/api\/(health\/(ready|live)|site|insights|auth\/(me|workspaces|mfa)|businesses(\/[a-f0-9]{24})?|notifications(\/unread-count)?|experience(\/simple\/credits)?|presence\/manage\/[a-f0-9]{24}(\/(today|market|stats|products))?|subscriptions\/(plans|current)|workspaces\/current)$/
const write=/^\/api\/(auth\/(login|logout-all|switch-workspace)|experience\/(entry|simple)\/confirm)$/
app.use((req,res,next)=>{
  if(!/^\/api(\/|$)/i.test(req.path))return next()
  const ok=(['GET','OPTIONS'].includes(req.method)&&read.test(req.path))||
    (['POST','OPTIONS'].includes(req.method)&&write.test(req.path))||
    (req.method==='PATCH'&&req.path==='/api/experience')||
    (req.method==='PUT'&&/^\/api\/presence\/manage\/[a-f0-9]{24}(\/market)?$/.test(req.path)&&req.is('application/json'))
  if(!ok)return res.status(403).json({success:false,message:'Unavailable in private preview.'})
  if(req.method==='PUT')return readDraft(req,res,error=>{
    if(error)return next(error)
    const action=req.path.endsWith('/market')?'save':'draft'
    if(req.body?.action!==action)return res.status(403).json({message:'Only private drafts can be saved in this preview.'})
    return api(req,res,next)
  })
  return api(req,res,next)
})
app.use(express.static(dist,{index:false,redirect:false,cacheControl:false}))
app.use((req,res)=>{
  if(req.method!=='GET')return res.sendStatus(404)
  res.type('html').send(html.replace('<body>','<body><a style="display:block;text-align:center;padding:6px;background:#155641;color:#fff;font:13px system-ui" href="/_stage">Test data only · Switch workspace</a>'))
})
app.use((_error,_req,res,_next)=>res.status(400).json({success:false,message:'Preview request failed.'}))
app.listen(port,'0.0.0.0',()=>console.log('Isolated review ready',config.RENDER_GIT_COMMIT))
