import assert from 'node:assert/strict'
import test from 'node:test'
import request from 'supertest'
import {eligible,inventory,plan} from '../scripts/proof/config.mjs'
import {origin,widget} from '../scripts/proof/browser.mjs'
import {providerProof} from '../scripts/provider-proof.mjs'

test('no inherited deployment credentials, implicit opt-in or live payments',()=>{
 const env={NODE_ENV:'test',PROOF_TEST_PROJECT:'approved',PROOF_RAZORPAY_KEY_ID:'rzp_test_fixture',
   PROOF_RAZORPAY_KEY_SECRET:'private-test'}
 assert(eligible(env))
 for(const k of ['CI','RENDER','GOOGLE_CLIENT_ID','GROWBHAYA_PILOT_STAGING','MONGO_URL','JWT_SECRET','GEMINI_API_KEY','RAZORPAY_KEY_SECRET'])
  assert(!eligible({...env,[k]:'configured'}))
 assert(!eligible({...env,NODE_ENV:'production'}))
 assert(plan('razorpay',env))
 assert(!plan('razorpay',{...env,PROOF_TEST_PROJECT:''}))
 assert(!plan('razorpay',{...env,PROOF_RAZORPAY_KEY_ID:'rzp_live_fixture'}))
 assert(!plan('store:openai:en',{...env,PROOF_OPENAI_MODEL:'sample',PROOF_OPENAI_API_KEY:'private-test'}))
 assert(!plan('website:constructor:en',env))
 assert(!JSON.stringify(inventory(env)).includes('private-test'))
 assert(inventory(env).every(v=>!v.status.startsWith('verified')))
})

test('a WhatsApp sender alone cannot start authentication',()=>{
 const e={PROOF_TEST_PROJECT:'approved',PROOF_WHATSAPP_TEST_PHONE:'+919000000015',
   PROOF_WHATSAPP_PHONE_ID:'12345678',PROOF_WHATSAPP_GRAPH_VERSION:'v24.0',PROOF_WHATSAPP_ACCESS_TOKEN:'a'.repeat(40),
   PROOF_WHATSAPP_TEMPLATE_EN:'otp_test',PROOF_WHATSAPP_TEST_CONSENT:'approved'}
 assert(plan('whatsapp',e))
 for(const k of Object.keys(e))assert(!plan('whatsapp',{...e,[k]:''}))
 assert(!plan('whatsapp',{...e,PROOF_WHATSAPP_TEST_PHONE:'unbound'}))
})

test('each local widget rejects cross-site posts, wrong hosts, missing nonce, wrong order and replay',async()=>{
 for(const kind of ['google','razorpay']){
  const options={gatewayOrderId:'order_fixture',amount:1000,keyId:'rzp_test_sample',nonce:'a'.repeat(64),
    clientId:'1234-exampletest.apps.googleusercontent.com',action:'register'}
  const calls=[]
  const app=widget(kind,options,body=>calls.push(body))
  const host=new URL(origin).host
  const get=()=>request(app).get('/').set('Host',host).set('Sec-Fetch-Site','none')
  await get().set('Host','untrusted.example').expect(403)
  await get().set('Sec-Fetch-Site','cross-site').expect(403)
  const page=await get().expect(200)
  assert.equal(page.headers['cache-control'],'no-store')
  assert.match(page.headers['content-security-policy'],/frame-ancestors 'none'/)
  assert(!page.text.includes('<input'))
  assert(page.text.includes(kind==='google'?'accounts.google.com/gsi/client':'checkout.razorpay.com/v1/checkout.js'))
  const token=page.text.match(/"X-Check":"([0-9a-f]{48})"/)[1]
  const body=kind==='google'?{credential:'synthetic'}:{gatewayOrderId:'order_fixture',paymentId:'pay_example',signature:'b'.repeat(64)}
  const post=()=>request(app).post('/result').set('Host',host).set('Sec-Fetch-Site','same-origin').set('Origin',origin).set('X-Check',token)
  await post().set('Origin','https://example.invalid').send(body).expect(403)
  await post().set('X-Check','wrong').send(body).expect(403)
  await post().send({...body,credential:'',gatewayOrderId:'order_other'}).expect(400)
  assert.equal(calls.length,0)
  await post().send(body).expect(202)
  await post().send(body).expect(403)
  assert.deepEqual(calls,[body])
 }
})

test('model reads check later pages without following provider links or cursor loops',async()=>{
 const env={NODE_ENV:'test',PROOF_GEMINI_API_KEY:'test-credential',PROOF_GEMINI_MODEL:'second',
  PROOF_ANTHROPIC_API_KEY:'test-credential',PROOF_ANTHROPIC_MODEL:'missing'}
 const seen=[]
 const results=await providerProof(env,async(url,opts)=>{
   const parsed=new URL(url)
   if(parsed.hostname==='accounts.google.com')throw Error()
   seen.push(parsed.hostname)
   assert.equal(opts.redirect,'error')
   if(parsed.hostname==='generativelanguage.googleapis.com'){
    if(!parsed.search)return Response.json({models:[],nextPageToken:'https://untrusted.invalid/'})
    assert.equal(parsed.searchParams.get('pageToken'),'https://untrusted.invalid/')
    return Response.json({models:[{name:'models/second',supportedGenerationMethods:['generateContent']}]})
   }
   assert.equal(parsed.hostname,'api.anthropic.com')
   return Response.json({data:[],has_more:true,last_id:'same'})
 })
 assert.equal(seen.length,4)
 assert.deepEqual(results.filter(r=>r.result==='verified').map(r=>r.name),['GEMINI model listing'])
})
