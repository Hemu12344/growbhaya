import {randomBytes} from 'node:crypto'
import mongoose from 'mongoose'
import {languages} from './config.mjs'
import {carrierStatus} from '../../src/services/carrierStatus.js'
import {sendAuthentication} from '../../src/services/whatsappPilot.js'
import {sealMerchantSecret} from '../../src/services/storePaymentCrypto.js'
import {createMerchantOrder,verifyMerchantPayment,reconcileMerchantOrder} from '../../src/services/storeRazorpay.js'

const check=value=>{if(!value)throw Error('Outcome not verified')}
export const random=()=>randomBytes(32).toString('hex')

// Use the actual owner endpoints. Authorization, model version, response schema,
// usage reporting and settlement must all pass for the same single request.
export async function generation(cfg,api){
 const {provider,model,channel,language,prefix,policy,credential}=cfg
 const {default:Workspace}=await import('../../src/models/workspace.js')
 const {default:User}=await import('../../src/models/user.js')
 const {default:Business}=await import('../../src/models/Business.js')
 const {createToken}=await import('../../src/controllers/auth.controller.js')
 const store=channel==='store'
 const uid=new mongoose.Types.ObjectId()
 const w=await Workspace.create({owner:uid,name:'Sample',guidedStart:store?'local':'web',
   plan:'enterprise',billingMode:'manual',paidEndsAt:new Date(Date.now()+3600000)})
 const owner=await User.create({_id:uid,name:'Sample Owner',email:random()+'@example.invalid',emailVerified:true,
   password:random(),memberships:[{workspace:w._id,role:'owner',status:'active'}]})
 const shop=await Business.create({workspaceId:w.id,city:'Jaipur',entryChannel:channel,
   name:store?'Paper Studio':'Portrait Studio',category:store?'Art':'Photography',
   ...(store?{localOffer:'Handmade notebooks and art prints'}:{})})
 Object.assign(process.env,{AI_SPEND_WORKSPACES:w.id,AI_PROVIDER_MODE:'metered',AI_SPEND_POLICY:policy,
   ['AI_'+channel.toUpperCase()+'_WORKSPACES']:w.id,['AI_'+channel.toUpperCase()+'_PROVIDERS']:provider,
   [prefix+'_MODEL']:model,[prefix+'_API_KEY']:credential})
 const auth='Bearer '+createToken(owner,w.id)
 const url='/api/growth/'+shop.id+'/website-draft'
 const info=(await api.get(store?'/api/auth/me':url).set('Authorization',auth).expect(200)).body.data
 const options=store?info.workspace.simpleSetup.storeDesign.options:info.choices
 check(options.length===1&&options[0].provider===provider)
 const approval={...options[0],consent:true}
 const body=store?{channel,language,work:shop.localOffer,products:['Notebooks','Art prints'],businessId:shop.id,approval}:
   {language:languages[language],style:'Modern',requirements:'Showcase portrait photography sessions and invite enquiries',approval}
 const result=await api.post(store?'/api/experience/simple/action-design':url).set('Authorization',auth).send(body).expect(200)
 const data=result.body.data
 check(store?data.choices?.length===3:data.provider===provider&&data.model===model&&data.layouts?.length>=2)
 const entries=await mongoose.model('AiSpendEntry').find({workspace:w._id}).lean()
 const [bill]=entries
 check(entries.length===1&&bill.provider===provider&&bill.model===model&&bill.state==='settled'&&
   bill.action===(store?'storeDesign':'website')&&bill.input>0&&bill.output>0&&
   bill.used>0&&bill.used<=bill.reserve&&bill.input+bill.output<=bill.tokenHold)
 return {layouts:store?data.choices.length:data.layouts.length,inputTokens:bill.input,outputTokens:bill.output,
   policyUnits:bill.used}
}

export async function signIn(cfg,api,interact){
 process.env.GOOGLE_CLIENT_ID=cfg.clientId
 const post=(path,body={})=>api.post('/api/auth/google/'+path).send(body)
 let identity
 for(const action of ['register','login']){
  const {body:{nonce,clientId}}=await post('challenge').expect(200)
  check(clientId===cfg.clientId&&/^[a-f0-9]{64}$/.test(nonce))
  const {credential}=await interact('google',{nonce,clientId,action})
  check(typeof credential==='string'&&credential.length<=12000)
  const {body:{data}}=await post(action,{credential}).expect(action==='register'?201:200)
  check(data.created===(action==='register')&&data.token)
  await post(action,{credential}).expect(401)
  const auth='Bearer '+data.token
  const me=()=>api.get('/api/auth/me').set('Authorization',auth)
  const {body:{data:{user}}}=await me().expect(200)
  check(user.id&&user.emailVerified&&user.verificationStep==='email'&&(!identity||identity===user.id))
  identity=user.id
  await api.get('/api/auth/workspaces').set('Authorization',auth).expect(403)
  await api.post('/api/auth/logout-all').set('Authorization',auth).send({}).expect(200)
  await me().expect(401)
 }
 return {registered:true,returningLogin:true,replayBlocked:true,sessionsRevoked:true,inboxStillRequired:true}
}

export async function whatsapp(cfg,app,api,readCode){
 Object.assign(process.env,{WHATSAPP_OTP_ENABLED:'true',MOBILE_OTP_SECRET:random(),OTP_ENROLLMENT:'new',LOGIN_MOBILE_ENABLED:'true'})
 let sent=false
 app.locals.sendWhatsAppCode=async details=>{
  check(!sent&&details.destination===cfg.phone&&details.language==='en')
  sent=true
  await sendAuthentication(cfg.config,details)
 }
 try{
  const post=(path,body)=>api.post('/api/auth/mobile/first/'+path).send(body)
  const info={phone:cfg.phone.slice(3),delivery:'whatsapp',language:'en',consent:true}
  const {body:{challenge}}=await post('send',info).expect(200)
  check(sent&&challenge)
  const code=await readCode()
  check(typeof code==='string'&&/^\d{6}$/.test(code))
  const result=await post('verify',{challenge,code}).expect(200)
  check(/^[a-f0-9]{64}$/.test(result.body.data?.proof))
  await post('verify',{challenge,code}).expect(400)
  return {possessionVerified:true,replayBlocked:true}
 }finally{delete app.locals.sendWhatsAppCode}
}

export async function delivery(cfg){
 const status=await carrierStatus(cfg.awb,cfg.token)
 check(/^delivered$/i.test(status))
 return {matched:true,carrierReportsDelivered:true}
}

// Exactly one synthetic INR 10 checkout. The operator refunds it in the Test
// dashboard, then explicitly requests a read. This tool never issues refunds.
export async function checkout(cfg,interact,afterCapture){
 check(/^rzp_test_[A-Za-z0-9]+$/.test(cfg.keyId))
 process.env.STORE_PAYMENT_ENCRYPTION_KEY=random()
 const scope={workspaceId:random(),businessId:random()}
 const connection={keyId:cfg.keyId,mode:'test',encryptedSecret:sealMerchantSecret(cfg.secret,scope)}
 const order={_id:random().slice(0,24),totalMinor:1000,currency:'INR',paymentMode:'test',testOrder:true,
   status:'pending',paymentStatus:'unpaid',merchantKeyId:cfg.keyId}
 const info=await createMerchantOrder(connection,scope,order)
 order.gatewayOrderId=info.gatewayOrderId
 const callback=await interact('razorpay',info)
 const state=await verifyMerchantPayment(connection,scope,order,callback)
 check(state?.status==='paid'&&!state.pendingIds&&state.refundedMinor===0)
 const read=()=>reconcileMerchantOrder(connection,scope,order)
 const captured=await read()
 check(captured?.status==='paid'&&!captured.pendingIds&&captured.paymentId===state.paymentId&&captured.refundedMinor===0)
 await afterCapture()
 const final=await read()
 check(final?.status==='refunded'&&final.paymentId===state.paymentId&&final.refundedMinor===order.totalMinor)
 return {signedCheckout:true,captureVerified:true,processedFullRefund:true}
}
