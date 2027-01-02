// Test-only capabilities. No production or staging credentials are inherited.
export const models={openai:'OPENAI',gemini:'GEMINI',claude:'ANTHROPIC',perplexity:'PERPLEXITY'}
export const languages={hi:'Hindi',en:'English',hinglish:'Hinglish'}
const key=value=>typeof value==='string'&&/^[!-~]{8,4096}$/.test(value)
export function eligible(env){
 return env.NODE_ENV==='test'&&!env.RENDER&&!env.RENDER_SERVICE_ID&&!env.CI&&
   !env.GROWBHAYA_PILOT_STAGING&&!env.MONGO_URL&&!env.MONGODB_URI&&!env.DATABASE_URL&&
   !env.JWT_SECRET&&!env.STORE_PAYMENT_ENCRYPTION_KEY&&!env.RAZORPAY_KEY_SECRET&&
   !env.WHATSAPP_OTP_ACCESS_TOKEN&&!env.SHIPROCKET_TOKEN&&!env.GOOGLE_CLIENT_ID&&
   !Object.values(models).some(p=>env[p+'_API_KEY'])
}

export function plan(name,e){
 if(e.PROOF_TEST_PROJECT!=='approved')return null
 if(name==='google'&&/^\d{4,32}-[a-z0-9_-]{8,128}\.apps\.googleusercontent\.com$/.test(e.PROOF_GOOGLE_CLIENT_ID||''))
   return {name,clientId:e.PROOF_GOOGLE_CLIENT_ID}
 if(name==='delivery'&&key(e.PROOF_SHIPROCKET_TOKEN)&&/^[a-zA-Z0-9_-]{3,80}$/.test(e.PROOF_SHIPROCKET_TEST_AWB||''))
   return {name,token:e.PROOF_SHIPROCKET_TOKEN,awb:e.PROOF_SHIPROCKET_TEST_AWB}
 if(name==='whatsapp'&&e.PROOF_WHATSAPP_TEST_CONSENT==='approved'&&
     /^\+91[6-9]\d{9}$/.test(e.PROOF_WHATSAPP_TEST_PHONE||'')&&/^\d{5,30}$/.test(e.PROOF_WHATSAPP_PHONE_ID||'')&&
     /^[!-~]{32,4096}$/.test(e.PROOF_WHATSAPP_ACCESS_TOKEN||'')&&/^v\d{1,3}\.\d$/.test(e.PROOF_WHATSAPP_GRAPH_VERSION||'')&&
     /^[a-z][a-z0-9_]{1,127}$/.test(e.PROOF_WHATSAPP_TEMPLATE_EN||''))
   return {name,phone:e.PROOF_WHATSAPP_TEST_PHONE,config:{phoneNumberId:e.PROOF_WHATSAPP_PHONE_ID,
     version:e.PROOF_WHATSAPP_GRAPH_VERSION,accessToken:e.PROOF_WHATSAPP_ACCESS_TOKEN,
     templates:{en:{name:e.PROOF_WHATSAPP_TEMPLATE_EN,code:'en_US'}}}}
 if(name==='razorpay'&&/^rzp_test_[a-zA-Z0-9]{3,100}$/.test(e.PROOF_RAZORPAY_KEY_ID||'')&&key(e.PROOF_RAZORPAY_KEY_SECRET))
   return {name,keyId:e.PROOF_RAZORPAY_KEY_ID,secret:e.PROOF_RAZORPAY_KEY_SECRET}
 const [channel,provider,language]=name.split(':')
 if(!['website','store'].includes(channel)||!Object.hasOwn(models,provider)||!Object.hasOwn(languages,language)||
     name!==[channel,provider,language].join(':'))return null
 const prefix=models[provider],model=e['PROOF_'+prefix+'_MODEL'],credential=e['PROOF_'+prefix+'_API_KEY']
 if(!key(credential)||!model||model===credential||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,139}$/.test(model)||
    model.includes('..')||model.includes('//'))return null
 const policy=e.PROOF_AI_SPEND_POLICY
 try{
   const p=JSON.parse(policy)
   if(!p.rates[provider+'/'+model]||!p.plans.enterprise||!p.planTokens.enterprise||
      !p.providers[provider]||!p.providerTokens[provider])return null
 }catch{return null}
 return {name,channel,provider,language,prefix,model,credential,policy}
}

export function inventory(env){
 const names=['google','whatsapp','razorpay','delivery',...Object.keys(models).flatMap(p=>['store:'+p+':en','website:'+p+':en'])]
 return names.map(name=>({name,status:plan(name,env)?'configured, outcome unverified':'missing approved test configuration'}))
}
