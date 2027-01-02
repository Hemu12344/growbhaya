import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

const id = v => typeof v === 'string' && /^\d{5,30}$/.test(v)
const objectId = v => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v)
const number = v => typeof v === 'string' && /^[1-9]\d{6,14}$/.test(v)
const messageId = v => typeof v === 'string' && /^wamid\.[A-Za-z0-9_+=/.-]{1,240}$/.test(v)
export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000

export function pilotConfig(env = process.env) {
  if (env.WHATSAPP_API_ENABLED !== 'true') return null
  const { WHATSAPP_APP_SECRET: secret, WHATSAPP_VERIFY_TOKEN: verifyToken, WHATSAPP_GRAPH_VERSION: version } = env
  if (!secret || secret.length < 16 || !verifyToken || verifyToken.length < 32 || !/^v\d+\.\d+$/.test(version || '')) return null
  try {
    const supplied = JSON.parse(env.WHATSAPP_PILOT_CONNECTIONS || '[]')
    if (!Array.isArray(supplied) || supplied.length > 100) return null
    const connections = [], phones = new Set(), scopes = new Set()
    for (const item of supplied) {
      if (!objectId(item.workspaceId) || !objectId(item.businessId) || !id(item.wabaId) || !id(item.phoneNumberId)
        || typeof item.accessToken !== 'string' || !item.accessToken || item.accessToken.length > 4096 || /\s/.test(item.accessToken)) return null
      const workspaceId = item.workspaceId.toLowerCase(), businessId = item.businessId.toLowerCase()
      const scope = workspaceId + ':' + businessId
      if (phones.has(item.phoneNumberId) || scopes.has(scope)) return null
      phones.add(item.phoneNumberId); scopes.add(scope)
      const binding = createHash('sha256').update(scope + ':' + item.wabaId + ':' + item.phoneNumberId).digest('hex')
      connections.push({workspaceId,businessId,wabaId:item.wabaId,phoneNumberId:item.phoneNumberId,accessToken:item.accessToken,binding})
    }
    return {secret,verifyToken,version,connections,sending:env.WHATSAPP_SEND_ENABLED === 'true'}
  } catch { return null }
}
export const forBusiness = (config, workspaceId, businessId) =>
  config?.connections.find(c => c.workspaceId === String(workspaceId) && c.businessId === String(businessId))
export const forSender = (config, wabaId, phoneNumberId) =>
  config?.connections.find(c => c.wabaId === wabaId && c.phoneNumberId === phoneNumberId)

export function safeEqual(a,b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const x=Buffer.from(a), y=Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x,y)
}
export function verifySignature(raw, signature, secret) {
  if (!Buffer.isBuffer(raw) || typeof signature !== 'string' || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false
  return safeEqual('sha256='+createHmac('sha256',secret).update(raw).digest('hex'), signature.toLowerCase())
}
export const canReply = (timestamp, now=Date.now()) => Number.isFinite(+timestamp) && +timestamp <= now && now - +timestamp < REPLY_WINDOW_MS

// Never trust identifiers outside the signed WABA/phone-number combination.
export function incomingTexts(payload, config, now=Date.now()) {
  if (payload?.object !== 'whatsapp_business_account' || !Array.isArray(payload.entry)) return []
  const result=[]
  for (const entry of payload.entry) {
    for (const change of Array.isArray(entry?.changes) ? entry.changes : []) {
      if (change?.field !== 'messages') continue
      const value=change.value
      const connection=forSender(config,entry.id,value?.metadata?.phone_number_id)
      if (!connection || !Array.isArray(value?.messages)) continue
      for (const msg of value.messages) {
        const timestamp=Number(msg?.timestamp)*1000
        if (msg?.type !== 'text' || !messageId(msg.id) || !number(msg.from) || typeof msg.text?.body !== 'string' || !msg.text.body.trim()
          || msg.text.body.length > 4096 || !Number.isSafeInteger(timestamp) || timestamp<=0 || timestamp>now+60_000) continue
        result.push({connection,providerId:msg.id,peer:msg.from,text:msg.text.body,occurredAt:new Date(timestamp)})
      }
    }
  }
  return result
}

async function graph(config, connection, path, body, fetcher=fetch) {
  const options={headers:{Authorization:'Bearer '+connection.accessToken},signal:AbortSignal.timeout(15000),redirect:'error'}
  if (body) {options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify(body)}
  let response, data
  try {
    response=await fetcher('https://graph.facebook.com/'+config.version+'/'+path,options)
    data=await response.json()
  } catch { throw Error('Meta request outcome unavailable.') }
  if (!response.ok || data?.error) throw Error('Meta rejected the request. Check the business connection and permissions.')
  return data
}
export async function verifyNumber(config, connection, fetcher=fetch) {
  // Pilot supports WABAs with up to 100 numbers; no token-bearing pagination URLs are followed.
  const data=await graph(config,connection,connection.wabaId+'/phone_numbers?fields=id,display_phone_number,verified_name&limit=100',undefined,fetcher)
  const item=Array.isArray(data?.data) && data.data.find(x=>x.id===connection.phoneNumberId)
  if (!item || typeof item.display_phone_number !== 'string' || !number(item.display_phone_number.replace(/[^\d]/g,''))) throw Error('Business number could not be verified.')
  return {displayNumber:item.display_phone_number,verifiedName:typeof item.verified_name==='string'?item.verified_name.slice(0,120):''}
}
export async function sendText(config, connection, peer, text, fetcher=fetch) {
  if (!config.sending || !number(peer) || typeof text!=='string' || !text.trim() || text.length>1000) throw Error('Reply is unavailable.')
  const data=await graph(config,connection,connection.phoneNumberId+'/messages',{messaging_product:'whatsapp',recipient_type:'individual',to:peer,type:'text',text:{body:text,preview_url:false}},fetcher)
  if (!messageId(data?.messages?.[0]?.id)) throw Error('Meta did not return a message reference.')
  return data.messages[0].id
}

// Approved Meta authentication template with a COPY_CODE button. Identical
// values in the body and button, no free-form text and no automatic retries.
export async function sendAuthentication(config,{destination,language,code},fetcher=fetch){
  const template=config.templates?.[language]
  if(!/^\+91[6-9]\d{9}$/.test(destination)||!/^\d{6}$/.test(code)||!template||
    !['en','hi','hinglish'].includes(language)||!id(config.phoneNumberId))throw Error('Invalid authentication delivery')
  const parameters=[{type:'text',text:code}]
  const result=await graph(config,config,config.phoneNumberId+'/messages',{
    messaging_product:'whatsapp',to:destination.slice(1),type:'template',
    template:{name:template.name,language:{code:template.code},components:[
      {type:'body',parameters},{type:'button',sub_type:'url',index:'0',parameters},
    ]},
  },fetcher)
  if(!Array.isArray(result.messages)||result.messages.length!==1||!messageId(result.messages[0]?.id)||
    (result.messages[0].message_status!==undefined&&result.messages[0].message_status!=='accepted')||
    (result.contacts!==undefined&&(!Array.isArray(result.contacts)||result.contacts.length!==1||
      result.contacts[0]?.wa_id!==destination.slice(1))))
    throw Error('WhatsApp delivery not accepted')
}

export async function sendOrderTemplate({config,connection,name,language},peer,status,transport){
 if(!config.sending||!number(peer))throw Error('Order alerts unavailable')
 const result=await graph(config,connection,connection.phoneNumberId+'/messages',{
  messaging_product:'whatsapp',to:peer,type:'template',
  template:{name,language:{code:language},components:[{type:'body',parameters:[{type:'text',text:status}]}]}
 },transport)
 if(!messageId(result?.messages?.[0]?.id))throw Error('Unconfirmed delivery')
}
