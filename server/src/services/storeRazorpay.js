import {createHmac,timingSafeEqual} from 'node:crypto'
import {openMerchantSecret} from './storePaymentCrypto.js'
import {merchantMode} from './storeCommerce.js'
function credentials(connection,scope,order){
 if(!connection)throw Error('Merchant account unavailable')
 if(!order?.paymentMode||connection.mode!==order.paymentMode||merchantMode(connection.keyId)!==order.paymentMode||((order.paymentMode==='test')!==(order.testOrder===true)))throw Error('Merchant payment mode mismatch')
 return {keyId:connection.keyId,secret:openMerchantSecret(connection.encryptedSecret,scope)}
}
async function request(auth,path,body){
 const r=await fetch('https://api.razorpay.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Basic '+Buffer.from(auth.keyId+':'+auth.secret).toString('base64'),'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000),redirect:'error'})
 if(!r.ok)throw Error('Merchant payment provider request failed')
 return r.json()
}
export async function createMerchantOrder(connection,scope,order){
 const auth=credentials(connection,scope,order)
 if(!Number.isSafeInteger(order.totalMinor)||order.totalMinor<100||order.currency!=='INR'||order.paymentStatus!=='unpaid'||order.status==='cancelled')throw Error('Order is not payable')
 const result=await request(auth,'orders',{amount:order.totalMinor,currency:'INR',receipt:String(order._id)})
 if(!/^order_[A-Za-z0-9]+$/.test(result.id)||result.amount!==order.totalMinor||result.currency!=='INR')throw Error('Unexpected merchant order response')
 return {keyId:auth.keyId,gatewayOrderId:result.id,amount:result.amount,currency:result.currency}
}
export async function verifyMerchantPayment(connection,scope,order,{gatewayOrderId,paymentId,signature}){
 const auth=credentials(connection,scope,order)
 if(order.merchantKeyId!==auth.keyId)throw Error('Merchant account changed')
 if(!/^order_[A-Za-z0-9]+$/.test(gatewayOrderId)||!/^pay_[A-Za-z0-9]+$/.test(paymentId)||!(/^[a-f0-9]{64}$/i.test(signature))||order.gatewayOrderId!==gatewayOrderId)throw Error('Invalid payment proof')
 const expected=createHmac('sha256',auth.secret).update(gatewayOrderId+'|'+paymentId).digest()
 if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))throw Error('Invalid payment signature')
 const payment=await request(auth,'payments/'+paymentId)
 if(payment.id!==paymentId||payment.order_id!==gatewayOrderId||payment.amount!==order.totalMinor||payment.currency!==order.currency||payment.status!=='captured'||payment.captured!==true)throw Error('Payment not captured or order mismatch')
 return confirmedRefunds(auth,paymentState(payment,order),order)
}

export function paymentState(payment,order){
 if(!payment||typeof payment.id!=='string'||!/^pay_[A-Za-z0-9]{1,100}$/.test(payment.id)||payment.order_id!==order.gatewayOrderId||payment.amount!==order.totalMinor||payment.currency!==order.currency)return null
 const refunded=payment.amount_refunded===undefined?0:payment.amount_refunded
 if(!Number.isSafeInteger(refunded)||refunded<0||refunded>order.totalMinor)return null
 if(payment.status==='refunded'&&payment.captured===true&&refunded===order.totalMinor)return {paymentId:payment.id,status:'refunded',refundedMinor:refunded}
 if(payment.status==='captured'&&payment.captured===true)return {paymentId:payment.id,status:refunded===order.totalMinor?'refunded':'paid',refundedMinor:refunded}
 return null
}
// Razorpay can report the aggregate before a refund finishes. Do not write
// that aggregate to the buyer view or books without matching processed rows.
async function confirmedRefunds(auth,state,order,expectedRefund,event){
 if(!state)return null
 if(!state.refundedMinor&&!expectedRefund&&!order.refundPending)return state
 const ids=new Set(),pendingIds=[]
 let sum=0,pending=0
 for(let offset=0;offset<500;offset+=100){
  const page=await request(auth,'payments/'+state.paymentId+'/refunds?count=100&skip='+offset)
  if(!Array.isArray(page.items)||page.items.length>100||page.count!==page.items.length)throw Error('Incomplete refund evidence')
  for(const row of page.items){
   if(!row||row.entity!=='refund'||typeof row.id!=='string'||!/^rfnd_[A-Za-z0-9]{1,100}$/.test(row.id)||
      ids.has(row.id)||row.payment_id!==state.paymentId||row.currency!==order.currency||
      !Number.isSafeInteger(row.amount)||row.amount<=0||row.amount>order.totalMinor)
    throw Error('Invalid refund evidence')
   ids.add(row.id)
   if(row.id===expectedRefund&&event!=='refund.created'&&row.status!=='pending'&&
      row.status!==(event==='refund.failed'?'failed':'processed'))throw Error('Refund event mismatch')
   if(row.status==='failed')continue
   if(row.status==='pending'){
    pendingIds.push(row.id)
    pending+=row.amount
    continue
   }
   if(row.status!=='processed')throw Error('Unknown refund status')
   sum+=row.amount
  }
  if(page.items.length<100){
   if(sum+pending>order.totalMinor||![sum,sum+pending].includes(state.refundedMinor)||
      (expectedRefund&&!ids.has(expectedRefund))||order.pendingRefundIds?.some(id=>!ids.has(id)))
    throw Error('Refund total or event mismatch')
   return pending?{...state,refundedMinor:sum,status:'paid',pendingIds}:state
  }
 }
 throw Error('Review refund history manually')
}
// A refund webhook can precede the captured webhook and omit the order ID.
export async function refundOrderId(connection,scope,paymentId){
 if(!/^pay_[A-Za-z0-9]{1,100}$/.test(paymentId))throw Error('Invalid refund payment reference')
 const auth=credentials(connection,scope,{paymentMode:connection.mode,testOrder:connection.mode==='test'})
 const payment=await request(auth,'payments/'+paymentId)
 if(payment.id!==paymentId||!/^order_[A-Za-z0-9]{1,100}$/.test(payment.order_id))throw Error('Unmatched refund payment')
 return payment.order_id
}
export async function reconcileMerchantOrder(connection,scope,order,expectedRefund,event){
 const auth=credentials(connection,scope,order)
 if(order.merchantKeyId!==auth.keyId||!/^order_[A-Za-z0-9]+$/.test(order.gatewayOrderId||''))throw Error('Merchant order unavailable')
 const data=await request(auth,'orders/'+order.gatewayOrderId+'/payments')
 if(!Array.isArray(data.items))throw Error('Unexpected payment response')
 const matches=data.items.filter(p=>['captured','refunded'].includes(p?.status)).map(p=>paymentState(p,order))
 if(matches.includes(null))throw Error('Invalid settlement evidence')
 if(matches.length>1)throw Error('Multiple settled payments require review')
 return confirmedRefunds(auth,matches[0],order,expectedRefund,event)
}
