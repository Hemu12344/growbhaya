import test from 'node:test'
import assert from 'node:assert/strict'
import {whatsappScope} from '../src/services/phoneDelivery.js'
import {sendAuthentication} from '../src/services/whatsappPilot.js'
const env={NODE_ENV:'production',WHATSAPP_OTP_ENABLED:'true',WHATSAPP_OTP_LIVE_APPROVED:'true',
  WHATSAPP_OTP_TEMPLATES_APPROVED:'true',WHATSAPP_OTP_PHONE_ID:'12345678',MOBILE_OTP_SECRET:'s'.repeat(44),
  WHATSAPP_OTP_TEMPLATE_EN:'auth_en',WHATSAPP_OTP_TEMPLATE_HI:'auth_hi',WHATSAPP_OTP_TEMPLATE_HINGLISH:'auth_hinglish',
  WHATSAPP_GRAPH_VERSION:'v24.0',WHATSAPP_OTP_DAILY_LIMIT:'8',WHATSAPP_OTP_ACCESS_TOKEN:'t'.repeat(48)}
const origin='https://growbhaya.com'
test('WhatsApp delivery needs separate platform approval, exact host, budgets and templates',()=>{
  for(const k of Object.keys(env))assert.equal(whatsappScope(origin,{...env,[k]:''}),null,k)
  for(const patch of [{WHATSAPP_OTP_DAILY_LIMIT:'51'},{NODE_ENV:'staging'},{GROWBHAYA_PILOT_STAGING:'true'},
    {WHATSAPP_OTP_PHONE_ID:'123/456'},{JWT_SECRET:env.MOBILE_OTP_SECRET},{WHATSAPP_GRAPH_VERSION:'../'}]){
    assert.equal(whatsappScope(origin,{...env,...patch}),null)
  }
  for(const host of ['https://preview.growbhaya.com','http://growbhaya.com',origin+'.example.invalid',undefined])
    assert.equal(whatsappScope(host,env),null)
  assert.equal(whatsappScope('https://www.growbhaya.com',env).limit,8)
})
test('Meta receives only an authentication template and matching copy-code parameters',async()=>{
  const config=whatsappScope(origin,env)
  for(const language of ['en','hi','hinglish']){
    const details={destination:'+919000000013',language,code:'012345'}
    await sendAuthentication(config,details,async(url,options)=>{
      assert.equal(url,'https://graph.facebook.com/v24.0/12345678/messages')
      assert.equal(options.redirect,'error')
      assert.equal(options.headers.Authorization,'Bearer '+env.WHATSAPP_OTP_ACCESS_TOKEN)
      const {template,to,type}=JSON.parse(options.body)
      assert.equal(type,'template')
      assert.equal(to,'919000000013')
      assert.equal(template.name,'auth_'+language)
      assert.equal(template.language.code,language==='hi'?'hi':'en_US')
      assert.deepEqual(template.components.map(c=>c.parameters[0].text),['012345','012345'])
      assert.equal(template.components[1].sub_type,'url')
      return {ok:true,json:async()=>({messages:[{id:'wamid.fixture',message_status:'accepted'}]})}
    })
    await assert.rejects(sendAuthentication(config,details,async()=>({ok:true,json:async()=>({messages:[{id:'wamid.fake',message_status:'held_for_quality_assessment'}]})})))
    const accepted={id:'wamid.fixture',message_status:'accepted'}
    for(const data of [{messages:[accepted,accepted]},{messages:[accepted],contacts:[{wa_id:'wrong'}]},{messages:[accepted],contacts:[]}]){
      await assert.rejects(sendAuthentication(config,details,async()=>Response.json(data)))
    }
    await sendAuthentication(config,details,async()=>Response.json({messages:[accepted],contacts:[{wa_id:details.destination.slice(1)}]}))
    await assert.rejects(sendAuthentication(config,details,async()=>({ok:false,json:async()=>({error:'private'})})),/Meta rejected/)
  }
})
