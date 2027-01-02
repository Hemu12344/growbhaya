import {presentationEnabled} from './presentation.js'
import {firstWebsiteAllowed} from './firstWebsite.js'
import {isDeepStrictEqual} from 'node:util'
import {enrolled} from '../config/merchantPilot.js'
import {hasMarket,marketPlan,initialListing} from './localMarket.js'
import StoreOrder from '../models/StoreOrder.js'
import StoreProduct from '../models/StoreProduct.js'
import {Lead} from '../routes/leads.js'

export const merchantHomeEnabled=req=>Boolean(req.dashboardAccess&&req.workspaceRole==='owner'&&
  String(req.workspace.owner)===String(req.user._id)&&hasMarket(req.workspace)&&
  enrolled(req.workspaceId,process.env.MERCHANT_HOME_WORKSPACES))

export function catalogueStatus(row,workspace,offer){
  const plan=marketPlan(workspace)
  const draftCount=row?.draft?.items.length||0
  const liveCount=row?.live?.items.length||0
  const publicLink=liveCount>0&&liveCount<=plan.limit&&/^[a-f0-9]{32}$/.test(row.slug)
  const status=!plan.active?'expired':liveCount>plan.limit?'over':publicLink?
    (isDeepStrictEqual(row.live,row.draft)?'shared':'changes'):draftCount?'draft':'new'
  const suggestedCount=!row&&offer?initialListing({localOffer:offer},workspace.guidedLanguage).items.length:0
  return {status,draftCount,suggestedCount,limit:plan.limit,tracking:process.env.MARKET_VISITS_ENABLED==='true',
    ...(publicLink?{slug:row.slug,liveCount}:{})}
}

// Keep private customer, payment, order, phone and inventory records out of the home payload.
export async function merchantWork(req,market,page,commerce){
  const scope=req.pageScope
  const actual={...scope,testOrder:{$ne:true},paymentMode:{$ne:'test'}}
  const [enquiries,returns,orders,outOfStock,activeItems]=await Promise.all([
    Lead.countDocuments({...scope,stage:'New'}),
    commerce?StoreOrder.countDocuments({...actual,'returnRequest.status':'requested'}):0,
    commerce?StoreOrder.countDocuments({...actual,status:'pending',paymentStatus:{$ne:'refunded'},
      'returnRequest.status':{$ne:'requested'},$or:[{paymentMode:{$ne:'live'}},{paymentStatus:'paid'}]}):0,
    commerce?StoreProduct.countDocuments({...scope,active:true,stock:0}):0,
    commerce?StoreProduct.countDocuments({...scope,active:true}):0,
  ])
  const store=commerce&&[page?.draft,page?.live].some(p=>['manual','online'].includes(p?.website?.commerce?.mode))
  const website=Boolean(page?.draft?.name||page?.live?.name)
  const channel=website||!market&&req.shopStart!=='store'?'website':'store'
  const style=(channel==='website'?page?.draft:market?.draft)?.presentation||req.firstPresentation
  const design=style&&firstWebsiteAllowed(req)&&presentationEnabled(req.workspaceId)?
    {style,channel,booking:commerce&&Boolean(page?.draft?.website?.booking||page?.live?.website?.booking)}:undefined
  return {commerce,...(design?{design}:{}),...(req.shopStart?{startWith:req.shopStart}:{}),plan:marketPlan(req.workspace).name,store,...(commerce?{activeItems}:{}),catalogue:catalogueStatus(market,req.workspace,req.shopOffer),enquiries,returns,orders,outOfStock,
    site:page?.live?.name?'live':page?.draft?.name?'draft':'new'}
}
