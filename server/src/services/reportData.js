import {createHash} from 'node:crypto'
import Competitor from '../models/competitor.js'
import Recommendation from '../models/recommendation.js'
import {periods,leadCounts} from './outcomeDesk.js'
import {reviewRange,observations} from './agencyReview.js'

export const reportId=(w,b)=>String(w)+':'+String(b)
// Preserve legacy signatures. Bind enhanced reviews even when several branches have identical counts.
export const digest=(snapshot,id)=>createHash('sha256')
  .update(JSON.stringify(snapshot.days?[id,snapshot]:snapshot)).digest('hex')
function counts(Model,workspaceId,ids,status,session){
  return Model.aggregate([{$match:{workspaceId,businessId:{$in:ids},status}},
    {$group:{_id:'$businessId',total:{$sum:1}}}]).session(session||null)
}
export async function summaries(workspace,items,days,session,now){
  const workspaceId=workspace._id
  const range=days?reviewRange(days,now):periods()
  const ids=items.map(b=>b._id)
  const leads=await leadCounts(workspaceId,ids,range,session)
  const rivals=await counts(Competitor,workspaceId,ids,'approved',session)
  const actions=await counts(Recommendation,workspaceId,ids,'pending',session)
  const ai=days?await observations(workspaceId,ids,range,session):null
  const count=(rows,id)=>rows.find(r=>String(r._id)===String(id))?.total||0
  return items.map(b=>({
    name:b.name,city:b.city,category:b.category,
    from:range.current.toISOString().slice(0,10),through:new Date(+range.end-1).toISOString().slice(0,10),
    leads:leads(b._id),trackedCompetitors:count(rivals,b._id),openActions:count(actions,b._id),
    ...(days?{days,agency:workspace.name,previousFrom:range.previous.toISOString().slice(0,10),
      visibility:ai.get(String(b._id))||null}:{}),
  }))
}
