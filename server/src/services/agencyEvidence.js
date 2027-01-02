import Scan from '../models/Scan.js'
import Recommendation from '../models/recommendation.js'
import Competitor from '../models/competitor.js'
import {reviewRange} from './agencyReview.js'
import {compareMonitoringScans} from './monitoringEvidence.js'
import {summaries} from './reportData.js'

const scanFields='createdAt completedAt results.provider results.model results.prompt results.rawResponse results.status results.evidenceType results.geoAnalysis.mentionStatus'

// Select the latest completed scan in each window, never hunt for a more
// flattering pair. Require the same model, provider, prompt and evidence type.
export async function periodEvidence(business,range,internal,session){
  const scope={workspaceId:business.workspaceId,businessId:business._id}
  const scan=(start,end)=>Scan.findOne({...scope,status:'completed',completedAt:{$gte:start,$lt:end}})
    .select(scanFields).sort({completedAt:-1,_id:-1}).session(session||null).lean()
  const before=await scan(range.previous,range.current)
  const after=await scan(range.current,range.end)
  if(!before||!after||!after.createdAt||+after.createdAt<=+before.completedAt)return null
  const rivals=internal?await Competitor.find({...scope,status:'approved'}).sort({_id:1})
    .select('name status').limit(101).session(session||null).lean():[]
  const comparison=compareMonitoringScans(before,after,business,rivals.slice(0,100))
  if(!comparison.eligible)return null
  const {pairs,beforeMentions,afterMentions,changes}=comparison
  // The private team panel may identify rivals. Client copies use only counts.
  return {pairs,beforeMentions,afterMentions,beforeAt:before.completedAt.toISOString(),afterAt:after.completedAt.toISOString(),
    ...(internal?{rivals:changes.slice(0,10).map(({name,before,after})=>({name,before,after})),
      limited:rivals.length>100||changes.length>10}:{})}
}

export async function buildEdition(workspace,business,days,brand,end,session){
  const range=reviewRange(days,end)
  const [report]=await summaries(workspace,[business],days,session,end)
  const benchmark=await periodEvidence(business,range,false,session)
  const work=await Recommendation.aggregate([
    {$match:{workspaceId:workspace._id,businessId:business._id,status:'completed',
      completedAt:{$gte:range.current,$lt:range.end}}},
    {$group:{_id:'$category',count:{$sum:1}}},{$sort:{_id:1}},
  ]).session(session||null)
  return {...report,agency:brand.name,brand,benchmark,work:work.map(row=>({category:row._id,count:row.count}))}
}
