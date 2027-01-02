// CI transport doubles. This file can only report simulated outcomes.
import assert from 'node:assert/strict'
import {mock} from 'node:test'
import {createHmac} from 'node:crypto'
import {OAuth2Client} from 'google-auth-library'
import mongoose from 'mongoose'
import {signIn,checkout,delivery,whatsapp,generation,random} from './actions.mjs'
import {models,plan} from './config.mjs'
import {privateApi} from './app.mjs'

assert.equal(process.env.NODE_ENV,'test')
assert(!process.env.RENDER)
Object.assign(process.env,{JWT_SECRET:random(),SIGNUP_EMAIL_OTP:'true',OTP_ENROLLMENT:'off',AI_PROVIDER_MODE:'hold'})
const db='provider_fixture_'+random().slice(0,16)
const port='127.0.0.1:27017'
await mongoose.connect('mongodb://'+port+'/'+db+'?replicaSet=rs0',{serverSelectionTimeoutMS:10000})
const env={PROOF_TEST_PROJECT:'approved',PROOF_GOOGLE_CLIENT_ID:'12345678-exampletest.apps.googleusercontent.com',
 PROOF_WHATSAPP_PHONE_ID:'12345678',PROOF_WHATSAPP_TEST_PHONE:'+919000000015',PROOF_WHATSAPP_TEST_CONSENT:'approved',
 PROOF_WHATSAPP_ACCESS_TOKEN:random(),PROOF_WHATSAPP_GRAPH_VERSION:'v24.0',PROOF_WHATSAPP_TEMPLATE_EN:'auth_test',
 PROOF_SHIPROCKET_TOKEN:random(),PROOF_SHIPROCKET_TEST_AWB:'test-awb',
 PROOF_RAZORPAY_KEY_ID:'rzp_test_isolated',PROOF_RAZORPAY_KEY_SECRET:random()}
let transport,requests=0
mock.method(globalThis,'fetch',async(url,opts)=>{
 assert.equal(opts.redirect,'error')
 requests++
 return transport(url,opts)
})
try{
 await privateApi(async(app,api)=>{
  mock.method(OAuth2Client.prototype,'verifyIdToken',async({idToken,audience})=>({getPayload:()=>({
   iss:'accounts.google.com',aud:audience,exp:Date.now()/1000+300,sub:'synthetic',nonce:idToken,
   email_verified:true,email:'sample@example.invalid',hd:'example.invalid',name:'Sample'
  })}))
  const step=async(kind,data)=>{
   assert.equal(kind,'google')
   return {credential:data.nonce}
  }
  assert((await signIn(plan('google',env),api,step)).sessionsRevoked)
  assert.equal(requests,0)
  let code
  transport=async(url,opts)=>{
   assert.equal(url,'https://graph.facebook.com/v24.0/12345678/messages')
   const {template,to}=JSON.parse(opts.body)
   assert.equal(to,env.PROOF_WHATSAPP_TEST_PHONE.slice(1))
   code=template.components[0].parameters[0].text
   return Response.json({contacts:[{wa_id:to}],messages:[{id:'wamid.test',message_status:'accepted'}]})
  }
  assert((await whatsapp(plan('whatsapp',env),app,api,async()=>code)).replayBlocked)
  assert.equal(requests,1)
  console.log('SIMULATED PASS Google registration, login, inbox gate, revocation and WhatsApp challenge replay')

  const choices=['Modern','Editorial','Elegant'].map((design,i)=>({
    design,tone:'pine',intent:'browse',first:'Services',frame:'soft',art:'craft',
    cover:['showcase','monogram','statement'][i],spacing:'airy',grid:['tiles','feature','list'][i],invitation:'Ask about prints'
  }))
  const website={headline:'Portraits',tagline:'View portraits',cta:'Contact us',aboutTitle:'About us',theme:'Forest',design:'Modern',layouts:[
    {design:'Elegant',theme:'Plum',image:'detail',sectionOrder:['Gallery','Services','Reviews','About','Booking','FAQ']},
    {design:'Modern',theme:'Ocean',image:'workspace',sectionOrder:['Services','About','Booking','Gallery','Reviews','FAQ']}
  ]}
  const hosts={openai:'api.openai.com',gemini:'generativelanguage.googleapis.com',perplexity:'api.perplexity.ai',claude:'api.anthropic.com'}
  for(const [provider,prefix] of Object.entries(models)){
   const caps={[provider]:1000000}
   env['PROOF_'+prefix+'_API_KEY']=random()
   env['PROOF_'+prefix+'_MODEL']='sample'
   env.PROOF_AI_SPEND_POLICY=JSON.stringify({version:'synthetic',plans:{enterprise:10000},planTokens:{enterprise:100000},
    providers:caps,providerTokens:caps,rates:{[provider+'/sample']:{input:10,output:10,fixed:2}}})
   for(const channel of ['store','website']){
    const before=requests
    transport=async(url,opts)=>{
     assert.equal(new URL(url).hostname,hosts[provider])
     assert.equal(opts.method,'POST')
     assert(!opts.body.includes('@example.invalid'))
     const text=JSON.stringify(channel==='store'?{choices}:website)
     return Response.json({usage:{input_tokens:60,output_tokens:152},candidates:[{content:{parts:[{text}]}}],
       content:[{type:'text',text}],output:[{type:'message',content:[{type:'output_text',text}]}]})
    }
    const cfg=plan(channel+':'+provider+':hinglish',env)
    const evidence=await generation(cfg,api)
    assert.equal(evidence.layouts,channel==='store'?3:2)
    assert.equal(requests,before+1)
    assert.equal(evidence.outputTokens,152)
   }
  }
  console.log('SIMULATED PASS eight metered drafts across store, website and four AI providers')
 })
 let status='Out For Delivery'
 transport=async url=>{
  assert(url.endsWith('/test-awb'))
  return Response.json({tracking_data:{track_status:1,shipment_track:[{awb_code:'test-awb',current_status:status}]}})
 }
 await assert.rejects(delivery(plan('delivery',env)))
 status='Delivered'
 assert((await delivery(plan('delivery',env))).matched)
 const cfg=plan('razorpay',env)
 const payment={id:'pay_fixture',order_id:'order_fixture',currency:'INR',amount:1000,captured:true,status:'captured'}
 const receipt={gatewayOrderId:payment.order_id,paymentId:payment.id,signature:createHmac('sha256',cfg.secret).update(payment.order_id+'|'+payment.id).digest('hex')}
 let orders=0
 transport=async(url,opts)=>{
  assert.equal(opts.headers.Authorization,'Basic '+Buffer.from(cfg.keyId+':'+cfg.secret).toString('base64'))
  if(opts.method==='POST'){
   assert.equal(url,'https://api.razorpay.com/v1/orders')
   orders++
   return Response.json({...JSON.parse(opts.body),id:payment.order_id})
  }
  if(url.endsWith('/payments/pay_fixture'))return Response.json(payment)
  if(url.endsWith('/orders/order_fixture/payments'))return Response.json({items:[payment]})
  assert(url.endsWith('/payments/pay_fixture/refunds?count=100&skip=0'))
  return Response.json({count:1,items:[{id:'rfnd_fixture',entity:'refund',payment_id:payment.id,amount:1000,currency:'INR',status:'processed'}]})
 }
 const result=await checkout(cfg,async()=>receipt,async()=>Object.assign(payment,{amount_refunded:1000,status:'refunded'}))
 assert(result.processedFullRefund)
 assert.equal(orders,1)
 console.log('SIMULATED PASS single checkout, capture, processed refund and matched delivery. No external transaction.')
}finally{
 mock.restoreAll()
 assert.equal(mongoose.connection.name,db)
 await mongoose.connection.dropDatabase()
 await mongoose.disconnect()
}
