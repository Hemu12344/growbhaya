// Validate the quote supplied by the server. No client pricing or payment authority.
export function consistentEstimate(q,revision){
 if(!q||q.sandbox!==true||q.autoRenew!==false||q.currency!=='INR'||q.revision!==revision||
    !Number.isFinite(Date.parse(q.expiresAt))||!Number.isSafeInteger(q.taxBps)||q.taxBps<0||q.taxBps>10000)return false
 const nonnegative=v=>Number.isSafeInteger(v)&&v>=0
 const lines=['hosting','domain','search','setup','management']
 const amounts=['netMinor','taxMinor','totalMinor']
 const valid=(invoice,combined=false)=>{
  if(!invoice?.lines||Object.keys(invoice.lines).length!==lines.length||!lines.every(k=>nonnegative(invoice.lines[k]))||
     !amounts.every(k=>nonnegative(invoice[k])))return false
  return lines.reduce((n,k)=>n+invoice.lines[k],0)===invoice.netMinor&&
   (combined||Math.ceil(invoice.netMinor*q.taxBps/10000)===invoice.taxMinor)&&
   invoice.netMinor+invoice.taxMinor===invoice.totalMinor
 }
 if(q.months===12)return !q.billing&&q.termsVersion===1&&valid(q.year)&&valid(q.renewal)
 if(q.billing!=='monthly'||q.months!==1||q.termsVersion!==2||![q.first,q.regular,q.anniversary].every(row=>valid(row)))return false
 return [[q.first,q.year],[q.anniversary,q.renewal]].every(([initial,annual])=>valid(annual,true)&&
  amounts.every(k=>annual[k]===initial[k]+11*q.regular[k])&&
  lines.every(k=>annual.lines[k]===initial.lines[k]+11*q.regular.lines[k]))
}
