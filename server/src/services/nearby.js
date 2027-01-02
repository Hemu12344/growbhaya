import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import SetupBudget from '../models/SetupBudget.js'
const term=z.string().trim().min(2).max(120).regex(/^[\p{L}\p{M}\p{N} .,()&'’-]+$/u)
const schema=z.object({name:term,city:term,token:z.uuid(),point:z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)}).strict().optional()}).strict()
export function nearbyEnabled(req){
 return Boolean(process.env.GOOGLE_PLACES_API_KEY&&req.workspace?.guidedStart==='local'&&req.workspaceRole==='owner'&&
  String(req.user?._id)===String(req.workspace.owner)&&enrolled(req.workspaceId,process.env.PLACES_AUTOCOMPLETE_WORKSPACES))
}
export async function suggestions(values,request=fetch){
 const {name,city,token,point}=schema.parse(values)
 const res=await request('https://places.googleapis.com/v1/places:autocomplete',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(4800),
  headers:{'Content-Type':'application/json','X-Goog-Api-Key':process.env.GOOGLE_PLACES_API_KEY,
   'X-Goog-FieldMask':'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat.mainText.text,suggestions.placePrediction.structuredFormat.secondaryText.text'},
  body:JSON.stringify({input:name+', '+city,sessionToken:token,includeQueryPredictions:false,
   ...(point?{locationBias:{circle:{center:point,radius:12000}}}:{})})
 })
 if(!res.ok)throw Error('Places unavailable')
 const {suggestions=[]}=await res.json()
 return suggestions.slice(0,5).map(({placePrediction:p})=>({id:p?.placeId,name:p?.structuredFormat?.mainText?.text,area:p?.structuredFormat?.secondaryText?.text})).filter(p=>p.id&&p.name&&p.area)
}
export async function nearby(req,res){
 res.set('Cache-Control','no-store')
 if(!nearbyEnabled(req))return res.sendStatus(404)
 if(!schema.safeParse(req.body).success)return res.sendStatus(400)
 try{
  if(!await SetupBudget.reserve(req.workspaceId,'places')||!await SetupBudget.reserve('all-workspaces','places'))return res.sendStatus(429)
  res.json({items:await suggestions(req.body)})
 }catch{res.sendStatus(503)}
}
