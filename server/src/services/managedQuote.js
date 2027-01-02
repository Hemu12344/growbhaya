import {pendingChecks,rejectLaunch} from './managedVerification.js'
import {rehearsalEnabled,rehearse,reverseTestLaunch} from './managedRehearsal.js'
import {randomUUID} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import mongoose from 'mongoose'
import {rateLimit} from 'express-rate-limit'
import {z} from 'zod'
import {monthlyQuoteEnabled,quoteEnabled} from '../config/merchantPilot.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'
import PlatformAudit from '../models/PlatformAudit.js'
import {storeMode} from './storeCommerce.js'
import {premiumError,websiteTier} from './premiumWebsite.js'

// INR paise. Planning assumptions only. The simulated registrar never uses the network.
const taxBps=1800,feeAndLossBps=336,targetBps=3000
const charge=(amount,bps)=>Math.ceil(amount*bps/10000)
function annualCost({custom,store,renewal}){
  return {
    domain:custom?(renewal?110000:90000):0,
    hosting:store?96000:60000,
    support:store?90000:54000,
    search:store?60000:36000,
    setup:renewal?0:store?75000:40000,
    acquisition:renewal?0:24103
  }
}
export function annualPrice(input){
  return invoice(annualCost(input))
}
function invoice(cost){
  const fixed=Object.values(cost).reduce((a,b)=>a+b,0)
  const retained=1-targetBps/10000-(1+taxBps/10000)*feeAndLossBps/10000
  let netMinor=Math.ceil(fixed/retained/100)*100
  while(true){
    const taxMinor=charge(netMinor,taxBps)
    const totalMinor=netMinor+taxMinor
    const reserve=charge(totalMinor,feeAndLossBps)
    const contribution=netMinor-fixed-reserve
    if(contribution>=charge(netMinor,targetBps)){
      const {domain,hosting,search,setup}=cost
      // Customer sees the complete service price including support and management.
      const lines={domain,hosting,search,setup,management:netMinor-domain-hosting-search-setup}
      return {customer:{netMinor,taxMinor,totalMinor,lines},internal:{cost,reserve,contribution,targetBps}}
    }
    netMinor+=100
  }
}

export function addresses(page){
  const stem=page.draft.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,30)||'shop'+page.slug.slice(-6)
  const place=page.draft.location.toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,18)||'local'
  return ['/p/'+(page.handle||page.slug),stem+'.test',stem+'-'+place+'.test','my-'+stem+'.test']
}

// A monthly customer may stop after month one. Domain, setup and acquisition
// must be funded when incurred. Never finance them from assumed future renewals.
function monthPrice(custom,store,period){
  const cost=annualCost({custom:custom&&period!=='regular',store,renewal:period!=='first'})
  for(const key of ['hosting','support','search'])cost[key]=Math.ceil(cost[key]/12)
  return invoice(cost)
}
function twelveMonths(initial,regular){
  const sum=field=>initial[field]+11*regular[field]
  return {netMinor:sum('netMinor'),taxMinor:sum('taxMinor'),totalMinor:sum('totalMinor'),
    lines:Object.fromEntries(Object.keys(initial.lines).map(key=>[key,initial.lines[key]+11*regular.lines[key]]))}
}
export function quoteTerms(page,address,plan,billing='annual'){
  const store=storeMode(page.draft.website)!=='enquiry'
  const custom=address.endsWith('.test')
  if(billing==='monthly'){
    const first=monthPrice(custom,store,'first')
    const regular=monthPrice(custom,store,'regular')
    const anniversary=monthPrice(custom,store,'anniversary')
    return {
      customer:{address,revision:page.revision,plan,store,custom,currency:'INR',months:1,taxBps,termsVersion:2,billing,
        first:first.customer,regular:regular.customer,anniversary:anniversary.customer,
        year:twelveMonths(first.customer,regular.customer),renewal:twelveMonths(anniversary.customer,regular.customer),
        autoRenew:false,sandbox:true},
      internal:{first:first.internal,regular:regular.internal,anniversary:anniversary.internal,feeAndLossBps}
    }
  }
  if(billing!=='annual')throw Error('Unknown billing period')
  const year=annualPrice({custom,store,renewal:false})
  const renewal=annualPrice({custom,store,renewal:true})
  return {
    customer:{address,revision:page.revision,plan,store,custom,currency:'INR',months:12,taxBps,termsVersion:1,
      year:year.customer,renewal:renewal.customer,autoRenew:false,sandbox:true},
    internal:{year:year.internal,renewal:renewal.internal,feeAndLossBps}
  }
}

const revision=z.number().int().positive()
const billing=z.enum(['annual','monthly']).optional()
const command=z.discriminatedUnion('action',[
  z.object({action:z.literal('rehearse'),billing,revision,id:z.uuid(),approved:z.literal(true)}).strict(),
  z.object({action:z.literal('quote'),billing,revision,address:z.string().max(80)}).strict(),
  z.object({action:z.literal('approve'),billing,revision,id:z.uuid(),approved:z.literal(true)}).strict(),
  z.object({action:z.literal('cancel'),revision,id:z.uuid(),approved:z.literal(true)}).strict()
])
const view=q=>q&&({id:q.id,state:q.state,expiresAt:q.expiresAt,...q.terms.customer,...(q.rehearsal?{rehearsal:q.rehearsal}:{})})
const period=q=>q.terms.customer.billing??'annual'
const valid=(q,page,plan)=>q?.terms?.customer&&['annual','monthly'].includes(period(q))&&+q.expiresAt>Date.now()&&q.revision===page.revision&&
  addresses(page).includes(q.terms.customer.address)&&
  isDeepStrictEqual(q.terms,quoteTerms(page,q.terms.customer.address,plan,period(q)))

export function registerManagedQuotes(router,Presence,roles,active){
  const path='/manage/:id/launch-quote'
  const allowed=(req,res,next)=>req.localShop&&req.dashboardAccess&&simpleSetupEnabled(req.workspaceId)&&
    quoteEnabled(req.workspaceId)?next():res.sendStatus(404)
  const guards=[roles('owner'),active,allowed]
  router.get(path,...guards,async(req,res)=>{
    const page=await Presence.findOne(req.pageScope).select('+launchQuote').lean()
    if(!page?.draft||premiumError(page.draft.website,websiteTier(req.workspace),req.workspace))return res.sendStatus(409)
    const current=page.launchQuote
    const options=addresses(page)
    // Compare quotes without reserving a domain or replacing any approval.
    const estimates=monthlyQuoteEnabled(req.workspaceId)?options.map(address=>{
      const annual=quoteTerms(page,address,req.workspace.plan).customer
      const monthly=quoteTerms(page,address,req.workspace.plan,'monthly').customer
      return {address,annualMinor:annual.year.totalMinor,firstMinor:monthly.first.totalMinor,
        regularMinor:monthly.regular.totalMinor,yearMinor:monthly.year.totalMinor}
    }):undefined
    res.set('Cache-Control','private, no-store').json({revision:page.revision,addresses:options,estimates,rehearsalEnabled:rehearsalEnabled(req.workspaceId),
      quote:valid(current,page,req.workspace.plan)?view(current):null})
  })
  router.post(path,...guards,rateLimit({windowMs:60000,limit:45}),async(req,res)=>{
    const parsed=command.safeParse(req.body)
    if(!parsed.success)return res.sendStatus(400)
    const {action,address,revision,id,billing='annual'}=parsed.data
    if(billing==='monthly'&&!monthlyQuoteEnabled(req.workspaceId))return res.sendStatus(404)
    if(action==='rehearse'&&!rehearsalEnabled(req.workspaceId))return res.sendStatus(404)
    if(action==='rehearse'){
      const pending=await pendingChecks(req)
      if(pending.length)return rejectLaunch(res,pending)
    }
    const result=await mongoose.connection.transaction(async session=>{
      const scope={...req.pageScope,revision}
      const page=await Presence.findOne(scope).select('+launchQuote').session(session).lean()
      if(!page?.draft||premiumError(page.draft.website,websiteTier(req.workspace),req.workspace))return null
      const old=page.launchQuote
      const current=valid(old,page,req.workspace.plan)
      let next
      if(action==='quote'){
        if(!addresses(page).includes(address))return null
        if(current&&old.state!=='cancelled'){
          if(old.terms.customer.address===address&&period(old)===billing)return view(old)
          return null
        }
        if(old?.rehearsal)await reverseTestLaunch(req,session,revision)
        next={id:randomUUID(),revision,state:'ready',expiresAt:new Date(Date.now()+15*60000),
          terms:quoteTerms(page,address,req.workspace.plan,billing)}
      }else{
        if(!current||old.id!==id)return null
        // A legacy client can cancel a quote but cannot accept monthly terms.
        if(action!=='cancel'&&period(old)!==billing)return null
        if(action==='rehearse'){
          next=await rehearse(req,session,old)
          if(!next)return null
          if(next!==old)await Presence.updateOne(scope,{$set:{launchQuote:next}},{session,timestamps:false})
          return view(next)
        }
        if(action==='approve'&&old.state==='cancelled')return null
        const state=action==='approve'?'approved':'cancelled'
        if(state===old.state)return view(old)
        if(old.rehearsal)await reverseTestLaunch(req,session,revision)
        next={...old,state,rehearsal:undefined,decidedAt:new Date(),decidedBy:req.user._id}
      }
      // Write the same document as the private draft. A concurrent edit forces
      // a transaction retry and invalidates the old consent, even across tabs.
      await Presence.updateOne(scope,{$set:{launchQuote:next}},{session,timestamps:false})
      await PlatformAudit.create([{workspace:req.workspaceId,actor:req.user._id,
        action:'sandbox_launch_'+action,reason:'Managed quote rehearsal only',
        after:{businessId:scope.businessId,...view(next)}}],{session})
      return view(next)
    }).catch(error=>{if(error.code===11000)return null;throw error})
    if(!result)return res.status(409).json({message:'Quote changed or expired. Check the latest draft and request a fresh quote.'})
    res.json({quote:result})
  })
}
