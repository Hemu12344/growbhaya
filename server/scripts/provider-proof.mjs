// Run only in a separate private test job. No payment creation, OTP, generation or shipment.
import {pathToFileURL} from 'node:url'
import {carrierStatus} from '../src/services/carrierStatus.js'

const models={
  OPENAI:'https://api.openai.com/v1/models',
  GEMINI:'https://generativelanguage.googleapis.com/v1beta/models',
  ANTHROPIC:'https://api.anthropic.com/v1/models',
  PERPLEXITY:'https://api.perplexity.ai/v1/models'
}
const bearer=key=>({Authorization:'Bearer '+key})
const safe=value=>typeof value==='string'&&/^[!-~]{8,4096}$/.test(value)
export async function providerProof(env,request=fetch){
  if(env.NODE_ENV!=='test'||env.RENDER==='true'||env.GROWBHAYA_PILOT_STAGING==='true')
    throw Error('Use a separate test job.')
  const results=[]
  const get=async(url,headers={})=>{
    const r=await request(url,{headers,method:'GET',redirect:'error',signal:AbortSignal.timeout(12000)})
    if(!r.ok)throw Error()
    return r.json()
  }
  async function probe(name,ready,task){
    if(!ready){results.push({name,result:'missing test configuration'});return}
    try{if(await task()){results.push({name,result:'verified'});return}}catch{}
    results.push({name,result:'unverified'})
  }
  await probe('Google public login metadata and signing keys',true,async()=>{
    const config=await get('https://accounts.google.com/.well-known/openid-configuration')
    const uri='https://www.googleapis.com/oauth2/v3/certs'
    if(config.issuer!=='https://accounts.google.com'||config.jwks_uri!==uri)return false
    const {keys}=await get(uri)
    return keys.some(k=>k.kid&&k.use==='sig'&&k.alg==='RS256'&&k.n&&k.e)
  })
  for(const [provider,url] of Object.entries(models)){
    const key=env['PROOF_'+provider+'_API_KEY']
    const model=env['PROOF_'+provider+'_MODEL']
    await probe(provider+' model listing',safe(key)&&model&&model!==key,async()=>{
      const headers=provider==='GEMINI'?{'x-goog-api-key':key}:provider==='ANTHROPIC'?
        {'x-api-key':key,'anthropic-version':'2023-06-01'}:bearer(key)
      const data=await get(url,headers)
      if(provider==='GEMINI')return data.models.some(m=>m.name==='models/'+model&&m.supportedGenerationMethods?.includes('generateContent'))
      return data.data.some(m=>m.id===model)
    })
  }
  const id=env.PROOF_RAZORPAY_KEY_ID,secret=env.PROOF_RAZORPAY_KEY_SECRET
  await probe('Razorpay test account read',/^rzp_test_[a-zA-Z0-9]+$/.test(id||'')&&safe(secret),async()=>{
    const data=await get('https://api.razorpay.com/v1/orders?count=1',
      {Authorization:'Basic '+Buffer.from(id+':'+secret).toString('base64')})
    return data.entity==='collection'&&Array.isArray(data.items)
  })
  const phone=env.PROOF_WHATSAPP_PHONE_ID,version=env.PROOF_WHATSAPP_GRAPH_VERSION,token=env.PROOF_WHATSAPP_ACCESS_TOKEN
  await probe('WhatsApp test sender read',safe(token)&&/^v\d{1,3}\.\d$/.test(version||'')&&/^\d{5,30}$/.test(phone||''),async()=>{
    const data=await get('https://graph.facebook.com/'+version+'/'+phone+'?fields=id',bearer(token))
    return data.id===phone
  })
  const awb=env.PROOF_SHIPROCKET_TEST_AWB
  await probe('Shiprocket matched test tracking status',safe(env.PROOF_SHIPROCKET_TOKEN)&&awb,async()=>
    Boolean(await carrierStatus(awb,env.PROOF_SHIPROCKET_TOKEN,request)))
  return results
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const results=await providerProof(process.env)
  for(const row of results)console.log(row.name+' — '+row.result)
  console.log('Read checks only. Generation, checkout, refund, Google sign-in, OTP receipt and delivery require separate end-to-end evidence.')
  if(results.some(r=>r.result!=='verified'))process.exitCode=2
}
