import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import request from 'supertest'
import {pilotStaging} from '../src/config/pilotStaging.js'
import {accountOrigin,browserOrigins} from '../src/config/clientOrigins.js'

const origin='https://pr-33-example--growbhaya-b9nwrd.amplify.app'
const config={
  GROWBHAYA_PILOT_STAGING:'true', NODE_ENV:'staging', RANKAI_BILLING_MODE:'test',
  RENDER_GIT_COMMIT:'a'.repeat(40), CLIENT_URL:origin,
  JWT_SECRET:randomBytes(32).toString('hex'), MFA_ENCRYPTION_KEY:randomBytes(32).toString('hex'),
  MONGO_URL:'mongodb+srv://fixture:secret@db.invalid/growbhaya_pilot_test?retryWrites=true&w=majority',
}
test('legacy production, test and development keep their existing origin list and health contract',()=>{
  for(const NODE_ENV of ['test','development','production']){
    const env={NODE_ENV}
    assert.equal(pilotStaging(env),false)
    assert.ok(browserOrigins(env).includes('https://www.growbhaya.com'))
  }
})
test('staging isolates browser requests, confirms a non-secret marker and preserves recovery origin',async()=>{
  assert.equal(pilotStaging(config),true)
  assert.equal(accountOrigin(config),origin)
  assert.deepEqual(browserOrigins(config),[origin])
  const previous=process.env
  try{
    process.env={...config,RENDER:'true'}
    const {default:api}=await import('../src/app.js')
    assert.equal(api.get('trust proxy'),1)
    const live=await request(api).get('/api/health/live').set('Origin',origin).expect(200)
    assert.equal(live.body.pilotStaging,true)
    assert.equal(live.headers['access-control-allow-origin'],origin)
    assert.ok(!JSON.stringify(live.body).includes('secret'))
    for(const other of ['https://growbhaya.com','https://www.growbhaya.com','https://unlisted.invalid']){
      const test=await request(api).options('/api/auth/login').set('Origin',other)
        .set('Access-Control-Request-Method','POST').expect(204)
      assert.equal(test.headers['access-control-allow-origin'],undefined)
    }
  }finally{process.env=previous}
})
test('unsafe staging settings stop startup without disclosing credentials',()=>{
  for(const override of [
    {GROWBHAYA_PILOT_STAGING:'1'},{NODE_ENV:'production'},{CLIENT_URL:'https://www.growbhaya.com'},
    {CLIENT_URL:origin+',https://example.org'},{CLIENT_URL:origin+'.example.org'},
    {MONGO_URL:'invalid'},{MONGO_URL:config.MONGO_URL.replace('growbhaya_pilot_test','main')},
    {MONGO_URL:config.MONGO_URL+'&dbName=main'},{RENDER_GIT_COMMIT:''},
    {JWT_SECRET:'abc'},{MFA_ENCRYPTION_KEY:config.JWT_SECRET},{WHATSAPP_SEND_ENABLED:'true'},
    {STORE_LIVE_CHECKOUT:'true'},{SHIPROCKET_TOKEN:'secret'},{RANKAI_BILLING_MODE:'live'},
    {RAZORPAY_KEY_ID:'rzp_live_secret'},{ANTHROPIC_API_KEY:'secret'},{OPENAI_API_KEY:'secret'},
  ])assert.throws(()=>pilotStaging({...config,...override}),err=>err.message.startsWith('Unsafe pilot')&&!err.message.includes('secret'))
})
test('an identified staging service cannot fall back to production CORS or inherit paid delivery keys',()=>{
  for(const field of ['WHATSAPP_OTP_ACCESS_TOKEN','WHATSAPP_PILOT_CONNECTIONS','TWILIO_API_KEY_SECRET',
    'AWS_SECRET_ACCESS_KEY','AWS_SESSION_TOKEN','BREVO_API_KEY','SMTP_PASS','SERPAPI_KEY']){
    assert.throws(()=>pilotStaging({...config,[field]:'private-value'}),
      e=>e.message.includes('Unsafe pilot')&&!e.message.includes('private-value'))
  }
  for(const field of ['WHATSAPP_OTP_ENABLED','WHATSAPP_OTP_LIVE_APPROVED','SMS_LIVE_APPROVED','TWILIO_VERIFY_APPROVED'])
    assert.throws(()=>pilotStaging({...config,[field]:'true'}),/live delivery/)
  for(const flag of ['false',undefined])
    assert.throws(()=>pilotStaging({...config,GROWBHAYA_PILOT_STAGING:flag}),/GROWBHAYA_PILOT_STAGING/)
})
test('dedicated SMTP capture is allowed, ordinary mail delivery is not',()=>{
  const mail={...config,SMTP_HOST:'sandbox.smtp.mailtrap.io',SMTP_PORT:'2525',SMTP_PASS:'fixture'}
  assert.ok(pilotStaging(mail))
  assert.throws(()=>pilotStaging({...mail,SMTP_HOST:mail.SMTP_HOST+'.example.org'}),/SMTP capture/)
  assert.throws(()=>pilotStaging({...mail,SMTP_PORT:'123'}),/SMTP capture/)
})
