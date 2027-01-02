// Exercise the public build with the private mobile transport off and the owner shop counter enabled.
import assert from 'node:assert/strict'
import {installBusinessSandbox} from './business-check-sandbox.mjs'
import {randomBytes} from 'node:crypto'
import {mock} from 'node:test'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import express from 'express'
import mongoose from 'mongoose'
import nodemailer from 'nodemailer'

assert.equal(process.env.NODE_ENV,'test')
Object.assign(process.env,{JWT_SECRET:randomBytes(48).toString('hex'),MOBILE_SIGNUP_PILOT:'false',
  MERCHANT_HOME_WORKSPACES:'*',MARKET_VISITS_ENABLED:'true',
  GUIDED_REGISTRATION:'true',SIMPLE_SETUP_WORKSPACES:'',ADAPTIVE_ENTRY_WORKSPACES:'',
  MANAGED_QUOTE_WORKSPACES:'',MANAGED_LAUNCH_WORKSPACES:'',GOOGLE_CLIENT_ID:'',
  STORE_LIVE_CHECKOUT:'false',RANKAI_BILLING_MODE:'test',SETUP_AI_PROVIDER:'',
  MAIL_PROVIDER:'smtp',SMTP_HOST:'fixture.invalid',SMTP_PORT:'2525',SMTP_USER:'fake',SMTP_PASS:'fake'})
const {default:api}=await import('../src/app.js')
const {default:Business}=await import('../src/models/Business.js')
const {default:User}=await import('../src/models/user.js')
const {default:Audit}=await import('../src/models/PlatformAudit.js')
const db='guided_'+randomBytes(12).toString('hex')
await mongoose.connect('mongodb://127.0.0.1:27017/'+db+'?replicaSet=rs0')
let server,code
try{
  mock.method(nodemailer,'createTransport',()=>({sendMail:async message=>{
    assert.match(message.to.address,/^(local|team|web)@example\.invalid$/)
    code=message.text.match(/(?:code is|code hai|कोड है) (\d{6})/)[1]
  }}))
  installBusinessSandbox(api)
  const site=express()
  site.get('/fixture/email',(_req,res)=>res.json({code}))
  const dist=resolve(process.env.ENTRY_DIST||fileURLToPath(new URL('../../client/dist/',import.meta.url)))
  site.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
  site.use(express.static(dist))
  site.get('/*path',(_req,res)=>res.sendFile(dist+'/index.html'))
  server=site.listen(0,'127.0.0.1')
  await once(server,'listening')
  const script=fileURLToPath(new URL('../../client/scripts/guided-registration.py',import.meta.url))
  const child=spawn('python3',['-B',script,'http://127.0.0.1:'+server.address().port],{stdio:'inherit'})
  assert.equal((await once(child,'exit'))[0],0)
  const owner=await User.findOne({email:'local@example.invalid'})
  assert.equal(owner.emailVerified,true)
  assert.equal(owner.memberships[0].advancedDashboard.status,'locked')
  const workspaceId=owner.memberships[0].workspace
  const shops=await Business.find({workspaceId})
  assert.equal(shops.length,1)
  assert.equal(shops[0].preferredDesign,'Modern')
  assert.deepEqual([...shops[0].siteChoices],['gallery','booking'])
  assert.equal(await Audit.countDocuments({workspace:workspaceId,action:'confirm_first_shop'}),1)
  assert.equal(await mongoose.model('Presence').countDocuments({workspaceId,live:{$ne:null}}),0)
  assert.equal(await mongoose.model('Lead').countDocuments({workspaceId,businessId:shops[0]._id,stage:'New'}),1)
  assert.equal(await Audit.countDocuments({workspace:workspaceId,action:'market_share'}),1)
  assert.equal(await Audit.countDocuments({workspace:workspaceId,action:'market_hide'}),1)
  assert.equal(await Audit.countDocuments({workspace:workspaceId,action:/^sandbox_business_/}),4)
  console.log('PASS owner lock, choices, single approval audit and private website')
}finally{
  server?.close()
  assert.equal(mongoose.connection.name,db)
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
