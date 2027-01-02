import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import request from 'supertest'
import {pilotStaging} from '../src/config/pilotStaging.js'
import {gate,accessSettings} from '../scripts/stage/gate.mjs'
import {providerProof} from '../scripts/provider-proof.mjs'

const origin='https://growbhaya-stage-v2.onrender.com'
const env={STAGE_BUNDLE:'true',GROWBHAYA_PILOT_STAGING:'true',NODE_ENV:'staging',RENDER:'true',
  RENDER_SERVICE_NAME:'growbhaya-stage-v2',RENDER_EXTERNAL_URL:origin,CLIENT_URL:origin,
  RENDER_GIT_BRANCH:'feature/isolated-v2-stage',RENDER_GIT_COMMIT:'a'.repeat(40),PILOT_APPROVED_REVISION:'a'.repeat(40),
  RANKAI_BILLING_MODE:'test',MONGO_URL:'mongodb://127.0.0.1/growbhaya_pilot_demo',
  MFA_ENCRYPTION_KEY:'b'.repeat(64),JWT_SECRET:'x'.repeat(40)}
test('review bundle requires exact origin, branch, revision, local database and disabled providers',()=>{
  assert(pilotStaging(env))
  for(const change of [{CLIENT_URL:'https://growbhaya.com'},{RENDER_GIT_BRANCH:'main'},
    {PILOT_APPROVED_REVISION:'b'.repeat(40)},{MONGO_URL:'mongodb+srv://cluster.example/growbhaya_pilot_demo'},
    {GROWBHAYA_PILOT_STAGING:''},{OPENAI_API_KEY:'unsafe'},{SHIPROCKET_TOKEN:'unsafe'},
    {RENDER_SERVICE_NAME:'ranker-ai-backend'},{STORE_LIVE_CHECKOUT:'true'},{STAGE_BUNDLE:''}])
    assert.throws(()=>pilotStaging({...env,...change}))
})
test('private review rejects foreign origins, rate-limits entry and expires independently of app sessions',async()=>{
  const now=Date.now()
  let clock=now
  const settings={...env,STAGE_DIGEST:createHash('sha256').update('local-test').digest('hex'),
    STAGE_UNTIL:new Date(now+86400000).toISOString()}
  assert.throws(()=>accessSettings({...settings,STAGE_DIGEST:''}))
  assert.throws(()=>accessSettings({...settings,STAGE_UNTIL:new Date(now+9*86400000).toISOString()}))
  let count=0
  const app=gate(accessSettings(settings),async()=>({id:++count}),()=>clock)
  const open=code=>request(app).post('/_stage/open').set('Origin',origin).type('form').send({code})
  await request(app).post('/_stage/open').set('Origin','https://growbhaya.com').expect(403)
  await request(app).get('/api/site').expect(401)
  await open('wrong').expect(403)
  const enter=async()=> (await open('local-test').expect(303)).headers['set-cookie'][0].split(';')[0]
  const session=await enter()
  const profile=(cookie,profile='store')=>request(app).post('/_stage/profile').set('Origin',origin).set('Cookie',cookie).send({profile})
  await profile(session,'admin').expect(400)
  await profile(session).expect(200,{id:1})
  await profile(session).expect(200,{id:1})
  await profile(await enter()).expect(200,{id:2})
  for(let n=0;n<9;n++)await open('wrong').expect(403)
  await open('local-test').expect(429)
  clock+=6*3600000
  await profile(session).expect(401)
  clock+=18*3600000
  await request(app).get('/').expect(410)
})
test('provider checks ignore production key names, disallow live checkout and never follow discovery redirects',async()=>{
  const seen=[]
  const results=await providerProof({NODE_ENV:'test',OPENAI_API_KEY:'ignore-this',
    PROOF_RAZORPAY_KEY_ID:'rzp_live_no',PROOF_RAZORPAY_KEY_SECRET:'not-a-secret'},async(url,options)=>{
    seen.push([url,options.redirect])
    return Response.json({issuer:'https://accounts.google.com',jwks_uri:'https://unlisted.invalid'})
  })
  assert.deepEqual(seen,[['https://accounts.google.com/.well-known/openid-configuration','error']])
  assert.equal(results[0].result,'unverified')
  assert(results.slice(1).every(r=>r.result==='missing test configuration'))
  await assert.rejects(providerProof({NODE_ENV:'production'}))
})
test('provider reads verify the specific model and AWB, hide provider data and reject mismatches',async()=>{
  const config={NODE_ENV:'test',PROOF_OPENAI_API_KEY:'test-only',PROOF_OPENAI_MODEL:'configured',
    PROOF_SHIPROCKET_TOKEN:'test-only',PROOF_SHIPROCKET_TEST_AWB:'test-awb',
    PROOF_RAZORPAY_KEY_ID:'rzp_test_test',PROOF_RAZORPAY_KEY_SECRET:'test-only'}
  const seen=[]
  const check=async(url,options)=>{
    seen.push([options.method||'GET',options.redirect])
    if(url.includes('shiprocket'))return Response.json({tracking_data:{shipment_track:[{awb_code:'other',current_status:'hidden'}]}})
    if(url.includes('razorpay'))return Response.json({entity:'collection',items:[{email:'hidden'}]})
    if(url.includes('openai'))return Response.json({data:[{id:'configured'}]})
    throw Error('hidden')
  }
  const results=await providerProof(config,check)
  assert.deepEqual(results.filter(r=>r.result==='verified').map(r=>r.name),['OPENAI model listing','Razorpay test account read'])
  assert.equal(results.at(-1).result,'unverified')
  assert(seen.every(([method,redirect])=>method==='GET'&&redirect==='error'))
  assert(!/test-only|hidden|test-awb/.test(JSON.stringify(results)))
})
