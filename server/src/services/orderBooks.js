// INR payment register, not a substitute for a filed GST invoice. No buyer details leave this module.
import {draftLines} from './storeTax.js'
export function settlement(o){
 const total=o.totalMinor,refund=o.refundedMinor||0
 if(o.testOrder||o.paymentMode==='test'||o.status!=='fulfilled'||!['paid','refunded'].includes(o.paymentStatus)||
  !Number.isSafeInteger(total)||!Number.isSafeInteger(refund)||refund<0||refund>total||
  (o.paymentStatus==='refunded'&&total!==refund))return null
 const id=String(o._id)
 const account=o.cash?'Cash clearing':'Payment clearing'
 const journal=[[account,total,0],['Sales including tax',0,total]]
 if(refund)journal.push(['Sales returns',refund,0],[account,0,refund])
 const record={id,date:o.fulfilledAt||o.paidAt,refundDate:o.refundedAt,total,refund,net:total-refund,journal}
 if(o.invoiceDraft)record.draft=o.invoiceDraft.number
 return record
}
export function invoice(o,destination){
 const summary=settlement(o)
 if(!summary)return null
 const details=o.items.map(i=>({name:i.name,variant:i.variantLabel,quantity:i.quantity,price:i.unitPriceMinor}))
 const info={...summary,details,discount:o.discountMinor||0,shipping:o.shippingMinor||0,points:o.pointsUsed||0}
 if(o.seller&&o.items.every(i=>i.tax)&&/^(0[1-9]|[12]\d|3[0-8]|97)$/.test(destination)){
  const lines=draftLines(o,destination)
  if(lines.reduce((a,b)=>a+b.gross,0)===o.totalMinor)Object.assign(info,{seller:o.seller,lines,destination})
 }
 return info
}
export function csv(rows){
 return ['Posting key,Order,Date,Account,Debit INR,Credit INR',...rows.flatMap(r=>r.journal.map(([account,d,c],i)=>
  ['GB-'+r.id+'-'+i,r.id,journalDate(i>=2?r.refundDate:r.date),account,(d/100).toFixed(2),(c/100).toFixed(2)].join(',')))].join('\r\n')
}

// The Indian register uses the settlement day in IST, including for returns.
function journalDate(value){
 if(!value||!Number.isFinite(+new Date(value)))return ''
 return new Date(+new Date(value)+19800000).toISOString().slice(0,10)
}
// Draft TallyPrime import for a company with these pre-created ledgers.
// Generate from a closed set of account names and object IDs. Never interpolate buyer data.
export function tally(rows){
 const messages=[]
 for(const r of rows){
  if(!/^[a-f0-9]{24}$/.test(r.id))return
  for(const kind of r.refund?['sale','refund']:['sale']){
   const key='gb-'+r.id+'-'+kind
   const day=journalDate(kind==='sale'?r.date:r.refundDate).replaceAll('-','')
   if(!day)return
   const pairs=kind==='sale'?r.journal.slice(0,2):r.journal.slice(2)
   if(pairs.length!==2||pairs.reduce((n,[,d,c])=>n+d-c,0)!==0)return
   let lines=''
   for(const [account,debit,credit] of pairs){
    if(!['Sales returns','Sales including tax','Payment clearing','Cash clearing'].includes(account)||
     !Number.isSafeInteger(debit)||!Number.isSafeInteger(credit)||debit<0||credit<0||!!credit===!!debit)return
    lines+='<ALLLEDGERENTRIES.LIST><LEDGERNAME>'+account+'</LEDGERNAME><ISDEEMEDPOSITIVE>'+(debit?'Yes':'No')+
     '</ISDEEMEDPOSITIVE><AMOUNT>'+((credit-debit)/100).toFixed(2)+'</AMOUNT></ALLLEDGERENTRIES.LIST>'
   }
   messages.push('<TALLYMESSAGE><VOUCHER VCHTYPE="Journal" ACTION="Create" OBJVIEW="Accounting Voucher View">'+
    '<DATE>'+day+'</DATE><VOUCHERTYPENAME>Journal</VOUCHERTYPENAME><REFERENCE>'+key+'</REFERENCE><NARRATION>'+
    key+'</NARRATION>'+lines+'</VOUCHER></TALLYMESSAGE>')
  }
 }
 return '<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA>'+
  '<REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA>'+messages.join('')+
  '</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>'
}
