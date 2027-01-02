// Isolated test adapter. No outbound fallback, key from the environment or real buyer.
import assert from 'node:assert/strict'
import {createHmac,randomBytes} from 'node:crypto'
import request from 'supertest'
import mongoose from 'mongoose'

const sign=(key,value)=>createHmac('sha256',key).update(value).digest('hex')
export async function withShopCheckout({api,auth,path,url},run){
 assert.equal(process.env.NODE_ENV,'test')
 assert.match(mongoose.connection.name,/^verify_/)
 const original=globalThis.fetch
 const keyId='rzp_test_SyntheticShop',keySecret=randomBytes(24).toString('hex')
 const hookKey=randomBytes(24).toString('hex')
 const payment={id:'pay_Pilot',order_id:'order_Pilot',amount:65000,currency:'INR',status:'captured',captured:true}
 const refund={entity:'refund',id:'rfnd_Pilot',payment_id:payment.id,amount:payment.amount,currency:'INR',status:'pending'}
 const credentials='Basic '+Buffer.from(keyId+':'+keySecret).toString('base64')
 const env={STORE_TEST_CHECKOUT:'true',STORE_LIVE_CHECKOUT:'false',STORE_PAYMENT_ENCRYPTION_KEY:randomBytes(32).toString('hex')}
 const prior=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]))
 Object.assign(process.env,env)
 let created=0
 try{
  globalThis.fetch=async (target,options)=>{
   assert.equal(options.headers.Authorization,credentials)
   const base='https://api.razorpay.com/v1/'
   if(target===base+'orders?count=1')return Response.json({items:[]})
   if(target===base+'orders'&&options.method==='POST'){
    const {amount,currency}=JSON.parse(options.body)
    assert.equal(amount,payment.amount)
    assert.equal(currency,payment.currency)
    created++
    return Response.json({id:payment.order_id,amount,currency})
   }
   if(target===base+'payments/'+payment.id+'/refunds?count=100&skip=0')return Response.json({count:1,items:[refund]})
   if(target===base+'payments/'+payment.id)return Response.json(payment)
   if(target===base+'orders/'+payment.order_id+'/payments')return Response.json({items:[payment]})
   throw Error('Unexpected shop test request')
  }
  const post=(key,body)=>request(api).post(path+'/'+key).set('Authorization',auth).send(body)
  await post('payment-connection',{keyId,keySecret,ownerConfirmed:true}).expect(200)
  const link=await post('payment-webhook',{mode:'test',secret:hookKey}).expect(200)
  const receipt={razorpay_order_id:payment.order_id,razorpay_payment_id:payment.id,
   razorpay_signature:sign(keySecret,payment.order_id+'|'+payment.id)}
  await run(receipt)
  const merchantOrders=await request(api).get(path+'/orders').set('Authorization',auth).expect(200)
  const sales=merchantOrders.body.data.filter(o=>o.items.some(i=>i.sku==='CUPS'))
  assert.equal(sales.length,1)
  const [order]=sales
  assert.ok(order.testOrder)
  assert.equal(order.paymentStatus,'paid')
  const retry=await request(api).post(url+'/payment/start').send({reference:order.reference}).expect(200)
  assert.equal(retry.body.checkout,undefined)
  assert.equal(created,1)
  const callback=(event,signature)=>{
   const payload=event.startsWith('refund.')?{refund:{entity:{id:refund.id,payment_id:payment.id}}}:{payment:{entity:{order_id:payment.order_id}}}
   const raw=JSON.stringify({event,payload})
   return request(api).post('/api/store-webhook/'+link.body.data.webhookId)
    .type('json').set('X-Razorpay-Signature',signature||sign(hookKey,raw)).send(raw)
  }
  await callback('payment.captured','0'.repeat(64)).expect(401)
  await callback('payment.captured').expect(204)
  await callback('payment.captured').expect(204)
  const verified=await request(api).get(path+'/payment-connection').set('Authorization',auth).expect(200)
  assert.equal(verified.body.data.testVerified,true)
  assert.equal(verified.body.data.liveCheckoutEnabled,false)
  payment.status='refunded'
  payment.amount_refunded=payment.amount
  const read=async()=>(await request(api).post(url+'/orders/status').send({reference:order.reference}).expect(200)).body.data
  await callback('refund.created').expect(204)
  await callback('refund.processed').expect(503)
  assert.equal((await read()).refundPending,true)
  assert.equal((await read()).refundedMinor,0)
  assert.equal((await read()).pendingRefundIds,undefined)
  assert.equal((await read()).paymentStatus,'paid')
  refund.status='failed'
  payment.status='captured'
  payment.amount_refunded=0
  await callback('refund.failed').expect(204)
  assert(!(await read()).refundPending)
  assert.equal((await read()).refundedMinor,0)
  refund.id='rfnd_Replacement'
  refund.status='pending'
  await callback('refund.created').expect(204)
  assert.equal((await read()).refundPending,true)
  payment.status='refunded'
  payment.amount_refunded=payment.amount
  refund.status='processed'
  await callback('refund.processed').expect(204)
  await callback('refund.processed').expect(204)
  assert.equal((await read()).refundedMinor,payment.amount)
  assert(!((await read()).refundPending))
  payment.amount_refunded=0
  payment.status='captured'
  await callback('payment.captured').expect(204)
  const status=await request(api).post(url+'/orders/status').send({reference:order.reference}).expect(200)
  assert.equal(status.body.data.paymentStatus,'refunded')
  console.log('PASS: simulated single checkout, signed callbacks, pending, failed and processed refunds, replay and stale capture')
 }finally{
  globalThis.fetch=original
  for(const [k,v] of Object.entries(prior)){
   if(v===undefined)delete process.env[k]
   else process.env[k]=v
  }
 }
}
