import mongoose from 'mongoose'
import StoreOrder from '../models/StoreOrder.js'
import {Lead} from '../routes/leads.js'
import {SiteVisit} from '../routes/siteStats.js'
import {paymentTotals} from './storeFulfilment.js'

// Calendar days in India, labelled as such in all three languages. Same
// creation-date and refund basis as the existing shop insights.
export async function shopResults(scope,commerce,days,now=Date.now()) {
  const day=86400000,offset=19800000
  const since=new Date(Math.floor((now+offset)/day)*day-offset-(days-1)*day)
  const window={$gte:since,$lte:new Date(now)}
  const match={workspaceId:new mongoose.Types.ObjectId(scope.workspaceId),businessId:new mongoose.Types.ObjectId(scope.businessId)}
  const [channels,enquiries,rows]=await Promise.all([
    SiteVisit.aggregate([{$match:{...match,started:window}},
      {$group:{_id:'$marketChannel',total:{$sum:1}}}]),
    Lead.countDocuments({...match,source:'Website',createdAt:window}),
    commerce?StoreOrder.aggregate([
      {$match:{...match,createdAt:window,testOrder:{$ne:true},paymentMode:{$ne:'test'}}},
      {$group:{_id:null,orders:{$sum:1},...paymentTotals}}
    ]):[],
  ])
  const visits=channels.reduce((n,c)=>n+c.total,0)
  const byChannel=id=>channels.find(c=>c._id===id)?.total||0
  const qr=byChannel('qr'),store=byChannel('link')+qr
  return {days,since,visits,enquiries,...(store?{views:{site:visits-store,store,qr}}:{}),...(commerce?{orders:rows[0]?.orders||0,netMinor:rows[0]?.paidMinor||0}:{})}
}
