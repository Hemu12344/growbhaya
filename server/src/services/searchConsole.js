import {enrolled} from '../config/merchantPilot.js'
import {searchDay,searchTerm,reportData,shift,normalize} from './searchInsights.js'
export const readScope='https://www.googleapis.com/auth/webmasters.readonly'
export function googleEnabled(id,env=process.env){
 const origin=URL.parse(env.SEARCH_CONSOLE_ORIGIN||'')
 return env.GROWBHAYA_PILOT_STAGING!=='true'&&enrolled(id,env.SEARCH_CONSOLE_WORKSPACES,env)&&
  origin?.protocol==='https:'&&origin.origin===env.SEARCH_CONSOLE_ORIGIN&&
  /^[\w-]+\.apps\.googleusercontent\.com$/.test(env.SEARCH_CONSOLE_CLIENT_ID||'')&&
  !!env.SEARCH_CONSOLE_CLIENT_SECRET
}
async function requestJSON(http,url,opts){
 const res=await http(url,{...opts,redirect:'error',signal:AbortSignal.timeout(9500)})
 if(!res.ok)throw Error('Search authorization or property unavailable')
 return res.json()
}
// One use only. Never persist a Google authorization code, access token or refresh token.
export async function googleSearch({workspaceId,code,property,days,end,includeTerms=false},http=fetch,env=process.env){
 if(!googleEnabled(workspaceId,env))throw Error('Connection unavailable')
 const token=await requestJSON(http,'https://oauth2.googleapis.com/token',{method:'POST',
  body:new URLSearchParams({grant_type:'authorization_code',code,redirect_uri:env.SEARCH_CONSOLE_ORIGIN,
   client_id:env.SEARCH_CONSOLE_CLIENT_ID,client_secret:env.SEARCH_CONSOLE_CLIENT_SECRET})})
 if(token.token_type!=='Bearer'||!token.access_token||token.scope!==readScope)throw Error('Review consent scope')
 const headers={Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'}
 const endpoint='https://www.googleapis.com/webmasters/v3/sites/'+encodeURIComponent(property)
 const site=await requestJSON(http,endpoint,{headers})
 if(site.siteUrl!==property||!['siteOwner','siteFullUser','siteRestrictedUser'].includes(site.permissionLevel))throw Error('Property unavailable')
 const query=async(dimension,startDate,rowLimit)=>{
  const body=await requestJSON(http,endpoint+'/searchAnalytics/query',{method:'POST',headers,
   body:JSON.stringify({type:'web',dataState:'final',startDate,endDate:end,dimensions:[dimension],rowLimit})})
  if(body.rows!==undefined&&(!Array.isArray(body.rows)||body.rows.length>rowLimit))throw Error('Invalid rows')
  return body.rows||[]
 }
 const [dateRows,terms]=await Promise.all([query('date',shift(end,1-2*days),2*days),includeTerms?query('query',shift(end,1-days),100):[]])
 const toRow=({keys,clicks,impressions,position},k)=>({[k]:keys?.length===1?keys[0]:null,clicks,impressions,position:impressions?position:null})
 const dates=dateRows.map(r=>searchDay.parse(toRow(r,'date')))
 const seen=new Set(),queries=[]
 for(const term of terms){
  const parsed=searchTerm.safeParse(toRow(term,'term'))
  if(!parsed.success||seen.has(normalize(parsed.data.term)))continue
  seen.add(normalize(parsed.data.term))
  queries.push(parsed.data)
  if(queries.length===20)break
 }
 return reportData.parse({days,end,dates,queries})
}
