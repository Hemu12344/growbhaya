import {smsScope,deliverSMS} from './indiaSMS.js'
import {sendAuthentication} from './whatsappPilot.js'

// OTPs belong to the platform. A merchant's customer support connection
// or marketing template must never be used to authenticate another merchant.
export function whatsappScope(origin,env=process.env){
  if(env.WHATSAPP_OTP_ENABLED!=='true'||!env.MOBILE_OTP_SECRET||env.MOBILE_OTP_SECRET.length<32||
     env.MOBILE_OTP_SECRET===env.JWT_SECRET)return null
  if(env.NODE_ENV==='test')return {test:true,host:'growbhaya.com',limit:50,channel:'whatsapp'}
  if(env.NODE_ENV!=='production'||env.GROWBHAYA_PILOT_STAGING==='true'||
     env.WHATSAPP_OTP_LIVE_APPROVED!=='true'||env.WHATSAPP_OTP_TEMPLATES_APPROVED!=='true'||
     !/^v\d{1,3}\.\d$/.test(env.WHATSAPP_GRAPH_VERSION||'')||
     !/^\d{5,30}$/.test(env.WHATSAPP_OTP_PHONE_ID||'')||
     !/^\S{32,4096}$/.test(env.WHATSAPP_OTP_ACCESS_TOKEN||'')||
     !/^[1-9]\d?$/.test(env.WHATSAPP_OTP_DAILY_LIMIT||'')||Number(env.WHATSAPP_OTP_DAILY_LIMIT)>50)return null
  const host=['growbhaya.com','www.growbhaya.com'].find(h=>origin==='https://'+h)
  if(!host)return null
  const templates={}
  for(const language of ['hi','en','hinglish']){
    const name=env['WHATSAPP_OTP_TEMPLATE_'+language.toUpperCase()]
    if(!/^[a-z][a-z0-9_]{1,127}$/.test(name||''))return null
    templates[language]={name,code:language==='hi'?'hi':'en_US'}
  }
  return {host,channel:'whatsapp',limit:Number(env.WHATSAPP_OTP_DAILY_LIMIT),templates,
    phoneNumberId:env.WHATSAPP_OTP_PHONE_ID,accessToken:env.WHATSAPP_OTP_ACCESS_TOKEN,version:env.WHATSAPP_GRAPH_VERSION}
}

export function phoneChannel(req,channel='sms'){
  if(channel==='whatsapp'){
    const config=whatsappScope(req.headers.origin)
    if(!config||config.test&&typeof req.app.locals.sendWhatsAppCode!=='function')return null
    return config
  }
  if(channel!=='sms')return null
  const config=smsScope(req.headers.origin)
  if(!config||config.test&&typeof req.app.locals.sendDualCode!=='function')return null
  return {...config,channel}
}

export function phoneOptions(req){
  return phoneChannel(req,'whatsapp')?{whatsapp:true,sms:Boolean(phoneChannel(req))}:undefined
}

export async function deliverPhone(req,details,channel){
  const scope=phoneChannel(req,channel)
  if(!scope)throw Error('Delivery unavailable')
  if(scope.channel==='sms')return deliverSMS(req,details)
  if(scope.test)return req.app.locals.sendWhatsAppCode(details)
  return sendAuthentication(scope,details)
}
