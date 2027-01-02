// Prioritise a task the owner can actually open. Return no customer fields or generated URLs.
export function shopTask({orders=[],leads=[],page}) {
  const active=orders.filter(o=>!o.testOrder&&o.paymentMode!=='test')
  if(active.some(o=>o.returnRequest?.status==='requested'))return 'returns'
  if(active.some(o=>!o.refundPending&&!o.refundedMinor&&o.status==='pending'&&o.paymentStatus!=='refunded'&&(o.paymentMode!=='live'||o.paymentStatus==='paid')))return 'orderReview'
  if(leads.some(l=>l.stage==='New'))return 'newLead'
  if(!page?.live?.name)return page?.draft?.name?'continueSite':'startSite'
  return 'checkReach'
}
