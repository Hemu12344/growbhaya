// One read-only model metadata lookup at startup. Never send prompts, generate
// tokens, change readiness, store response bodies or log URLs, headers or keys.
import {providerHold} from './aiSpend.js'
const availability=new Map()
export const writerStatus=provider=>availability.get(provider)||'unchecked'
export async function modelCheck({provider,model},request=fetch){
 const google=provider==='gemini'
 if(!['gemini','openai'].includes(provider)||!model)return 'unchecked'
 const url=(google?'https://generativelanguage.googleapis.com/v1beta/models/':'https://api.openai.com/v1/models/')+encodeURIComponent(model)
 const headers=google?{'x-goog-api-key':process.env.GEMINI_API_KEY}:{Authorization:'Bearer '+process.env.OPENAI_API_KEY}
 try{
  const response=await request(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(7500),headers})
  if(!response.ok){
   await response.body?.cancel()
   return response.status===401?'credentials':response.status===404?'unknown-model':'unchecked'
  }
  const metadata=await response.json()
  if(google)return metadata.supportedGenerationMethods?.includes('generateContent')?'available':'unchecked'
  return metadata?.id?'available':'unchecked'
 }catch{return 'unchecked'}
}
export async function checkWriters(configs){
 if(providerHold()||process.env.STUDIO_AGENT_ENABLED==='false'||process.env.NODE_ENV==='test')return
 await Promise.all(configs.map(async cfg=>{
  const status=await modelCheck(cfg)
  availability.set(cfg.provider,status)
  console.log('Studio model check',cfg.provider,status)
 }))
}
