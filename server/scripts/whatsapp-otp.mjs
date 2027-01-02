// Isolated auth clinic. No provider credentials or external transport.
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mock} from 'node:test'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import mongoose from 'mongoose'
import request from 'supertest'
import express from 'express'
import nodemailer from 'nodemailer'
assert.equal(process.env.NODE_ENV,'test')
Object.assign(process.env,{JWT_SECRET:randomUUID(),MOBILE_OTP_SECRET:randomUUID(),OTP_ENROLLMENT:'new',
  LOGIN_MOBILE_ENABLED:'true',WHATSAPP_OTP_ENABLED:'false',WHATSAPP_OTP_LIVE_APPROVED:'false',
  MAIL_PROVIDER:'smtp',SMTP_HOST:'fixture.invalid',SMTP_PORT:'2525',SMTP_USER:'fake',SMTP_PASS:'fake',
  GOOGLE_CLIENT_ID:'browser',GUIDED_REGISTRATION:'true',SIGNUP_EMAIL_OTP:'true'})
const {default:api}=await import('../src/app.js')
const db='wa_verify_'+randomUUID()
await mongoose.connect('mongodb://127.0.0.1:27017/'+db+'?replicaSet=rs0')
const post=(path,body,token)=>request(api).post('/api/'+path).set('Authorization',token?'Bearer '+token:'').send(body)
const first='auth/mobile/first/'
const phone={phone:'9000000041',delivery:'whatsapp',language:'hi',consent:true}
const identity={name:'Local owner',password:randomUUID(),email:'localWA@example.invalid',signup:{intent:'local',language:'hi'}}
let server,wa,email,sends=0
try{
  mock.method(nodemailer,'createTransport',()=>({sendMail:async message=>{
    assert.match(message.to.address,/@example\.invalid$/)
    email=message.text.match(/(\d{6})/)[1]
  }}))
  api.locals.sendWhatsAppCode=async details=>{
    assert.match(details.destination,/^\+9190000000\d{2}$/)
    wa=details.code
    sends++
  }
  await post(first+'send',phone).expect(503)
  process.env.WHATSAPP_OTP_ENABLED='true'
  await post(first+'send',{...phone,consent:false}).expect(400)
  await post(first+'send',{...phone,delivery:'sms'}).expect(503)
  await post(first+'send',{...phone,template:'custom'}).expect(400)
  const received=(await post(first+'send',phone).expect(200)).body
  assert.deepEqual(Object.keys(received).sort(),['challenge','wait'])
  const answer={challenge:received.challenge,code:wa}
  await post(first+'send',phone).expect(429)
  process.env.WHATSAPP_OTP_ENABLED='false'
  await post(first+'verify',answer).expect(503)
  process.env.WHATSAPP_OTP_ENABLED='true'
  await post(first+'verify',answer).expect(200)
  await post(first+'verify',answer).expect(400)
  const later=(await post('auth/register',{...identity,verifyPhoneAfterEmail:true}).expect(201)).body.data.token
  const account=path=>token=>request(api).get('/api/'+path).set('Authorization','Bearer '+token)
  const current=account('auth/workspaces')
  assert.equal((await current(later).expect(403)).body.code,'EMAIL_REQUIRED')
  await post('account/verify',{},later).expect(200)
  const next=(await post('account/otp',{code:email},later).expect(200)).body.token
  assert.equal((await current(next).expect(403)).body.code,'MOBILE_REQUIRED')
  const linked=(await post('auth/mobile/member/send',{...phone,phone:'9000000042'},next).expect(200)).body
  const done=await post('auth/mobile/member/verify',{challenge:linked.challenge,code:wa},next).expect(200)
  await current(next).expect(401)
  await current(done.body.data.token).expect(200)
  await post('auth/login/code/send',{identifier:identity.email,language:'en',delivery:'whatsapp',consent:true}).expect(400)
  assert.equal(sends,2)
  const site=express()
  const dist=resolve(process.env.ENTRY_DIST||fileURLToPath(new URL('../../client/dist/',import.meta.url)))
  site.get('/fixture/wa',(_req,res)=>res.json({code:wa}))
  site.get('/fixture/email',(_req,res)=>res.json({code:email}))
  site.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
  site.use(express.static(dist))
  site.get('/*path',(_,res)=>res.sendFile(dist+'/index.html'))
  server=site.listen(0,'127.0.0.1')
  await once(server,'listening')
  const child=spawn('python3',['-B',fileURLToPath(new URL('../../client/scripts/whatsapp-otp.py',import.meta.url)),
    'http://127.0.0.1:'+server.address().port],{stdio:'inherit'})
  assert.equal((await once(child,'exit'))[0],0)
  assert.equal(sends,4)
  assert.equal(await mongoose.model('PlatformAudit').countDocuments({reason:'Verified WhatsApp sign-in code'}),1)
  console.log('PASS WhatsApp-only delivery, local signup, mandatory inbox/mobile, sign-in, anti-replay, no SMS fallback')
}finally{
  server?.close()
  assert.equal(mongoose.connection.name,db)
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
