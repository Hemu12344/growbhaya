import {createHash,randomBytes} from 'node:crypto'
import {z} from 'zod'
import {enrolled} from '../config/merchantPilot.js'
import Scan from '../models/Scan.js'

export const agencyEnabled=id=>enrolled(id,process.env.AGENCY_REVIEW_WORKSPACES)
export const studioEnabled=id=>agencyEnabled(id)&&enrolled(id,process.env.OUTCOME_DESK_WORKSPACES)&&
  enrolled(id,process.env.AGENCY_STUDIO_WORKSPACES)
const day=86400000
export function reviewRange(days,now=Date.now()){
  if(days!==7&&days!==28)throw new RangeError('Unsupported reporting window')
  const end=new Date(Math.floor(now/day)*day)
  return {end,current:new Date(+end-days*day),previous:new Date(+end-2*days*day)}
}

// Only count completed, classifiable AI observations. No prompts, answers, domains, model keys,
// contacts or other clients' data enter the approval or the recipient response.
export async function observations(workspaceId,ids,range,session){
  const rows=await Scan.aggregate([
    {$match:{workspaceId,businessId:{$in:ids},status:'completed',completedAt:{$gte:range.current,$lt:range.end}}},
    {$project:{businessId:1,completedAt:1,results:1}},
    {$unwind:'$results'},
    {$match:{'results.provider':{$in:['gemini','openai','claude','perplexity']},
      'results.status':'completed','results.rawResponse':{$type:'string',$regex:/\S/},
      'results.evidenceType':{$in:['ai_generated','search_grounded']},
      'results.geoAnalysis.mentionStatus':{$in:['mentioned','not_mentioned']}}},
    {$group:{_id:{business:'$businessId',provider:'$results.provider'},answers:{$sum:1},latest:{$max:'$completedAt'},
      hits:{$sum:{$cond:[{$eq:['$results.geoAnalysis.mentionStatus','mentioned']},1,0]}},
      grounded:{$sum:{$cond:[{$eq:['$results.evidenceType','search_grounded']},1,0]}}}},
  ]).session(session||null)
  // Mongo group order is arbitrary. Keep signatures stable when the same
  // report is recomputed for approval, export and a later client visit.
  const result=new Map()
  rows.sort((a,b)=>a._id.provider.localeCompare(b._id.provider,'en'))
  for(const {_id,answers,latest,hits,grounded} of rows){
    const id=String(_id.business)
    const row=result.get(id)||{answers:0,hits:0,grounded:0,latest:'',providers:[]}
    const date=latest.toISOString().slice(0,10)
    row.providers.push({provider:_id.provider,answers,hits,grounded,latest:date})
    row.answers+=answers
    row.hits+=hits
    row.grounded+=grounded
    if(date>row.latest)row.latest=date
    result.set(id,row)
  }
  return result
}

export const decision=z.object({
  revision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),
  digest:z.string().regex(/^[a-f0-9]{64}$/),approved:z.literal(true),
})
export const shareCommand=decision.extend({
  action:z.literal('share'),email:z.email().trim().max(254).toLowerCase(),
}).strict()
export const receipt=z.object({key:z.string().regex(/^[0-9a-f]{64}$/)}).strict()
export const shareProof=(key,email)=>createHash('sha256').update(JSON.stringify([key,email.trim().toLowerCase()])).digest('hex')
export function grant(email){
  const key=randomBytes(32).toString('hex')
  return {key,proof:shareProof(key,email),expires:new Date(Date.now()+7*day)}
}
