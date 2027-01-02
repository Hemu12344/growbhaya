import {createHash} from 'node:crypto'
import {merchantEncryptionReady} from './storeCommerce.js'
export function orderRequestHash({name,phone,items,pointsUsed=0,joinRewards=false,cash=false,slot="",testOrder,onlinePayment=false,fulfillmentMethod='arrange',deliveryAddress='',couponCode='',deliveryPin='',expectedTotalMinor}){
 const canonical=items.map(i=>[i.productId.toLowerCase(),i.quantity]).sort((a,b)=>a[0].localeCompare(b[0]))
 return createHash('sha256').update(JSON.stringify([name,phone,canonical,!!testOrder,...(joinRewards||pointsUsed?[[joinRewards,pointsUsed]]:[]),...(cash||slot?[[cash,slot]]:[]),...(onlinePayment?['live']:[]),...(fulfillmentMethod!=='arrange'?[fulfillmentMethod,deliveryAddress]:[]),...(couponCode||deliveryPin||expectedTotalMinor!==undefined?[['pricing',couponCode,deliveryPin,expectedTotalMinor]]:[])])).digest('hex')
}
export function publicOrder(order){
 return {...(order.refundPending?{refundPending:true}:{}),deliveryEstimate:order.deliveryEstimate,cash:order.cash,slot:order.slot,reference:order.reference,totalMinor:order.totalMinor,subtotalMinor:order.subtotalMinor??order.totalMinor,discountMinor:order.discountMinor||0,shippingMinor:order.shippingMinor||0,couponCode:order.couponCode||'',currency:order.currency,status:order.status,paymentStatus:order.paymentStatus,testOrder:order.testOrder===true,paymentMode:order.paymentMode||null,paymentAttempt:order.paymentAttempt||null,refundedMinor:order.refundedMinor||0,fulfillmentMethod:order.fulfillmentMethod||'arrange',deliveryProgress:order.deliveryProgress||'preparing',feedbackSubmitted:!!order.feedback}
}
export function testCheckoutEnabled(env=process.env){
 return env.STORE_TEST_CHECKOUT==='true'&&merchantEncryptionReady(env)
}
export function canTransitionOrder(order,target){
 if(order.status===target)return true
 if(order.refundPending)return false
 if(order.testOrder)return false
 if(order.cash && (target==='fulfilled'||(target==='cancelled'&&['dispatched','outForDelivery'].includes(order.deliveryProgress))))return false
 if(order.paymentMode==='live'){
  if(target==='cancelled'&&order.paymentStatus==='refunded')return ['pending','confirmed'].includes(order.status)
  if(target==='cancelled')return order.status==='pending'&&order.paymentStatus==='unpaid'&&!order.paymentAttempt&&!order.gatewayOrderId
  if(order.paymentStatus!=='paid'||(order.refundedMinor||0)>0)return false
 }
 const allowed={pending:['confirmed','cancelled'],confirmed:['fulfilled','cancelled'],fulfilled:[],cancelled:[]}
 return !!allowed[order.status]?.includes(target)&&!(target==='cancelled'&&order.paymentStatus==='paid')
}

export function nextDeliveryProgress(order,target){
 if(order.refundPending||order.testOrder||order.status!=='confirmed')return false
 if(order.paymentMode==='live'&&(order.paymentStatus!=='paid'||(order.refundedMinor||0)>0))return false
 const current=order.deliveryProgress||'preparing'
 if(current===target)return true
 const method=order.fulfillmentMethod||'arrange'
 return (current==='preparing'&&((target==='ready'&&method!=='delivery')||(target==='dispatched'&&method!=='pickup')))||(current==='dispatched'&&target==='outForDelivery'&&method!=='pickup')
}
export function canLeaveFeedback(order){
 return !order.testOrder&&order.status==='fulfilled'&&!order.feedback
}
