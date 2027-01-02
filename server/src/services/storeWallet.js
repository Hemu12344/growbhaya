import StoreOrder from '../models/StoreOrder.js'

// Derive balances from immutable per-order earn/spend terms and verified
// settlement state. Cancellation and refunds cannot post a second reversal.
export function walletView(orders){
 let balance=0
 const entries=[]
 for(const o of orders){
  if(o.testOrder||o.paymentMode==='test')continue
  const debit=o.pointsUsed||0
  const refund=o.paymentStatus==='refunded'||o.status==='cancelled'
  const hold=['requested','approved','received'].includes(o.returnRequest?.status)
  const credit=o.status==='fulfilled'&&o.paymentStatus==='paid'&&!o.refundPending&&!o.refundedMinor&&!hold?o.pointsEarned||0:0
  const restored=refund?debit:0
  balance+=credit+restored-debit
  if(entries.length<30)entries.push({reference:o.reference,createdAt:o.createdAt,credit,debit,restored,hold})
 }
 return {balance,entries}
}

export async function walletFor(scope,buyer,session=null){
 const rows=await StoreOrder.find({...scope,buyerId:buyer._id,pointsEarned:{$exists:true}})
  .select('reference createdAt pointsEarned pointsUsed status paymentStatus testOrder paymentMode refundPending refundedMinor returnRequest.status')
  .sort({createdAt:-1}).session(session).lean()
 return walletView(rows)
}

export async function applyPoints(totals,{pricing,scope,buyer,session,input}){
 const {joinRewards,pointsUsed=0,testOrder}=input
 if(!joinRewards&&!pointsUsed)return
 if(!buyer||!joinRewards||!pricing?.earnPercent||testOrder)throw Error('STORE_POINTS')
 const goods=totals.subtotalMinor-totals.discountMinor
 if(pointsUsed){
  const wallet=await walletFor(scope,buyer,session)
  if(pointsUsed>wallet.balance||pointsUsed*100>goods||totals.totalMinor-pointsUsed*100<100)throw Error('STORE_POINTS')
 }
 totals.pointsUsed=pointsUsed
 totals.totalMinor-=pointsUsed*100
 totals.discountMinor+=pointsUsed*100
 totals.pointsEarned=Math.floor((goods-pointsUsed*100)*pricing.earnPercent/10000)
}
