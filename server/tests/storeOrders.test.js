import test from 'node:test'
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {orderRequestHash,publicOrder,testCheckoutEnabled,canTransitionOrder,nextDeliveryProgress,canLeaveFeedback} from '../src/services/storeOrders.js'
import {sealMerchantSecret,openMerchantSecret} from '../src/services/storePaymentCrypto.js'
import {paymentState,verifyMerchantPayment,createMerchantOrder,reconcileMerchantOrder} from '../src/services/storeRazorpay.js'
const scope={workspaceId:'workspace-a',businessId:'business-a'}
const env={STORE_PAYMENT_ENCRYPTION_KEY:'ab'.repeat(32),STORE_TEST_CHECKOUT:'true'}
const items=[{productId:'abc',quantity:2},{productId:'def',quantity:1}]
test('order hash is stable across item order, rejects changed amount/name/mode',()=>{
 const order={name:'Buyer',phone:'+919876543210',items,testOrder:false}
 assert.equal(orderRequestHash(order),orderRequestHash({...order,items:[...items].reverse()}))
 assert.notEqual(orderRequestHash(order),orderRequestHash({...order,items:[{...items[0],quantity:3},items[1]]}))
 assert.notEqual(orderRequestHash(order),orderRequestHash({...order,testOrder:true}))
 assert.notEqual(orderRequestHash(order),orderRequestHash({...order,onlinePayment:true}))
 assert.notEqual(orderRequestHash(order),orderRequestHash({...order,phone:'+919876543211'}))
})
test('test orders cannot be fulfilled, paid orders cannot be cancelled, and checkout defaults off',()=>{
 assert.equal(testCheckoutEnabled({}),false)
 assert.equal(testCheckoutEnabled(env),true)
 assert.equal(testCheckoutEnabled({...env,STORE_PAYMENT_ENCRYPTION_KEY:'bad'}),false)
 assert.equal(canTransitionOrder({testOrder:true,status:'pending'},'confirmed'),false)
 assert.equal(canTransitionOrder({status:'pending',paymentStatus:'paid'},'cancelled'),false)
 assert.equal(canTransitionOrder({status:'pending',paymentStatus:'unpaid'},'cancelled'),true)
 assert.equal(canTransitionOrder({status:'cancelled'},'confirmed'),false)
 assert.equal(publicOrder({customerPhone:'secret',customerName:'private',merchantKeyId:'secret',testOrder:true}).customerPhone,undefined)
})
test('merchant credentials are bound to workspace and business',()=>{
 const sealed=sealMerchantSecret('test-secret',scope,env)
 assert.equal(openMerchantSecret(sealed,scope,env),'test-secret')
 assert.throws(()=>openMerchantSecret(sealed,{...scope,businessId:'other'},env))
 assert.throws(()=>openMerchantSecret(sealed,{...scope,workspaceId:'other'},env))
})
const order={paymentMode:'test',testOrder:true,_id:'id',totalMinor:1000,currency:'INR',paymentStatus:'unpaid',status:'pending',gatewayOrderId:'order_abc',merchantKeyId:'rzp_test_abc'}
const payment={id:'pay_abc',order_id:'order_abc',amount:1000,currency:'INR',status:'captured',captured:true,amount_refunded:0}
test('payment state refuses mismatches, authorizations and invalid refunds',()=>{
 assert.deepEqual(paymentState(payment,order),{paymentId:'pay_abc',status:'paid',refundedMinor:0})
 for(const changed of [{amount:999},{currency:'USD'},{order_id:'order_other'},{status:'authorized'},{captured:false},{amount_refunded:1001}])assert.equal(paymentState({...payment,...changed},order),null)
 assert.equal(paymentState({...payment,status:'refunded',amount_refunded:1000},order).status,'refunded')
})
test('merchant API requests use merchant credentials, captured proof and safe receipt',async()=>{
 const previous=process.env.STORE_PAYMENT_ENCRYPTION_KEY
 const original=globalThis.fetch
 process.env.STORE_PAYMENT_ENCRYPTION_KEY=env.STORE_PAYMENT_ENCRYPTION_KEY
 const secret='merchant-test-secret'
 const conn={mode:'test',keyId:'rzp_test_abc',encryptedSecret:sealMerchantSecret(secret,scope)}
 let calls=0
 try{
  globalThis.fetch=async(url,options)=>{
   calls++
   assert.equal(options.headers.Authorization,'Basic '+Buffer.from(conn.keyId+':'+secret).toString('base64'))
   assert.ok(url.startsWith('https://api.razorpay.com/v1/'))
   if(url.endsWith('/orders')){assert.equal(JSON.parse(options.body).amount,1000);return new Response(JSON.stringify({id:'order_abc',amount:1000,currency:'INR'}))}
   if(url.endsWith('/payments/pay_abc'))return new Response(JSON.stringify(payment))
   if(url.endsWith('/orders/order_abc/payments'))return new Response(JSON.stringify({items:[payment]}))
   throw Error('Unexpected URL')
  }
  assert.equal((await createMerchantOrder(conn,scope,order)).gatewayOrderId,'order_abc')
  const proof={gatewayOrderId:'order_abc',paymentId:'pay_abc',signature:createHmac('sha256',secret).update('order_abc|pay_abc').digest('hex')}
  await assert.rejects(verifyMerchantPayment(conn,scope,order,{...proof,signature:'0'.repeat(64)}))
  await assert.rejects(verifyMerchantPayment(conn,scope,{...order,merchantKeyId:'rzp_test_other'},proof))
  await assert.rejects(createMerchantOrder({...conn,mode:'live'},scope,order))
  assert.equal(calls,1)
  assert.equal((await verifyMerchantPayment(conn,scope,order,proof)).status,'paid')
  assert.equal((await reconcileMerchantOrder(conn,scope,order)).status,'paid')
  assert.equal(calls,3)
 }finally{
  globalThis.fetch=original
  if(previous===undefined)delete process.env.STORE_PAYMENT_ENCRYPTION_KEY;else process.env.STORE_PAYMENT_ENCRYPTION_KEY=previous
 }
})

test('live merchant uses its own live keys and refuses test/live mixing',async()=>{
 const previous=process.env.STORE_PAYMENT_ENCRYPTION_KEY,original=globalThis.fetch
 process.env.STORE_PAYMENT_ENCRYPTION_KEY=env.STORE_PAYMENT_ENCRYPTION_KEY
 const conn={mode:'live',keyId:'rzp_live_xyz',encryptedSecret:sealMerchantSecret('live-merchant-secret',scope)}
 const liveOrder={...order,paymentMode:'live',testOrder:false,merchantKeyId:conn.keyId}
 let calls=0
 try{
  globalThis.fetch=async(url,options)=>{calls++;assert.equal(options.headers.Authorization,'Basic '+Buffer.from(conn.keyId+':live-merchant-secret').toString('base64'));return new Response(JSON.stringify(payment))}
  const signature=createHmac('sha256','live-merchant-secret').update('order_abc|pay_abc').digest('hex')
  const proof={gatewayOrderId:'order_abc',paymentId:'pay_abc',signature}
  await assert.rejects(verifyMerchantPayment(conn,scope,order,proof))
  await assert.rejects(verifyMerchantPayment({...conn,keyId:'rzp_test_xyz'},scope,liveOrder,proof))
  assert.equal(calls,0)
  assert.equal((await verifyMerchantPayment(conn,scope,liveOrder,proof)).status,'paid')
  assert.equal(calls,1)
 }finally{globalThis.fetch=original;if(previous===undefined)delete process.env.STORE_PAYMENT_ENCRYPTION_KEY;else process.env.STORE_PAYMENT_ENCRYPTION_KEY=previous}
})
test('live orders require verified captured payment and preserve stock after gateway attempt',()=>{
 const pending={status:'pending',paymentMode:'live',paymentStatus:'unpaid'}
 assert.equal(canTransitionOrder(pending,'confirmed'),false)
 assert.equal(canTransitionOrder(pending,'cancelled'),true)
 assert.equal(canTransitionOrder({...pending,paymentAttempt:'creating'},'cancelled'),false)
 assert.equal(canTransitionOrder({...pending,paymentAttempt:'ready',gatewayOrderId:'order_a'},'cancelled'),false)
 assert.equal(canTransitionOrder({...pending,paymentStatus:'paid'},'confirmed'),true)
 assert.equal(canTransitionOrder({...pending,paymentStatus:'paid',refundedMinor:10},'confirmed'),false)
 assert.equal(canTransitionOrder({...pending,paymentStatus:'refunded'},'cancelled'),true)
})

test('fulfillment information is included in idempotency hash without changing legacy hashes',()=>{
 const base={name:'Buyer',phone:'+919876543210',items,testOrder:false}
 assert.equal(orderRequestHash(base),orderRequestHash({...base,fulfillmentMethod:'arrange',deliveryAddress:''}))
 assert.notEqual(orderRequestHash(base),orderRequestHash({...base,fulfillmentMethod:'pickup'}))
 assert.notEqual(orderRequestHash({...base,fulfillmentMethod:'delivery',deliveryAddress:'A'}),orderRequestHash({...base,fulfillmentMethod:'delivery',deliveryAddress:'B'}))
})
test('only confirmed eligible orders can advance delivery progress',()=>{
 const confirmed={status:'confirmed',paymentStatus:'unpaid',fulfillmentMethod:'delivery'}
 assert.equal(nextDeliveryProgress(confirmed,'dispatched'),true)
 assert.equal(nextDeliveryProgress(confirmed,'ready'),false)
 assert.equal(nextDeliveryProgress({...confirmed,status:'pending'},'dispatched'),false)
 assert.equal(nextDeliveryProgress({...confirmed,testOrder:true},'dispatched'),false)
 assert.equal(nextDeliveryProgress({...confirmed,paymentMode:'live'},'dispatched'),false)
 assert.equal(nextDeliveryProgress({...confirmed,paymentMode:'live',paymentStatus:'paid'},'dispatched'),true)
 assert.equal(nextDeliveryProgress({...confirmed,deliveryProgress:'dispatched'},'outForDelivery'),true)
 assert.equal(nextDeliveryProgress({...confirmed,deliveryProgress:'outForDelivery'},'dispatched'),false)
 assert.equal(nextDeliveryProgress({...confirmed,fulfillmentMethod:'pickup'},'ready'),true)
})
test('feedback requires real fulfilled order and public status excludes sensitive data',()=>{
 assert.equal(canLeaveFeedback({status:'fulfilled'}),true)
 assert.equal(canLeaveFeedback({status:'fulfilled',testOrder:true}),false)
 assert.equal(canLeaveFeedback({status:'confirmed'}),false)
 assert.equal(canLeaveFeedback({status:'fulfilled',feedback:{rating:4}}),false)
 const view=publicOrder({status:'fulfilled',customerName:'private',customerPhone:'private',deliveryAddress:'private',feedback:{rating:4,comment:'private'}})
 assert.equal(view.deliveryAddress,undefined);assert.equal(view.feedback,undefined);assert.equal(view.feedbackSubmitted,true)
})

test('refund evidence must be processed, unique and tied to the same payment, currency, event and total',async t=>{
 const prior=process.env.STORE_PAYMENT_ENCRYPTION_KEY
 process.env.STORE_PAYMENT_ENCRYPTION_KEY=env.STORE_PAYMENT_ENCRYPTION_KEY
 t.after(()=>{if(prior===undefined)delete process.env.STORE_PAYMENT_ENCRYPTION_KEY;else process.env.STORE_PAYMENT_ENCRYPTION_KEY=prior})
 const conn={mode:'test',keyId:order.merchantKeyId,encryptedSecret:sealMerchantSecret('synthetic',scope)}
 const item={entity:'refund',id:'rfnd_abc',payment_id:payment.id,amount:500,currency:'INR',status:'processed'}
 let rows=[item],items=[{...payment,amount_refunded:500}]
 t.mock.method(globalThis,'fetch',async url=>{
  if(url.endsWith('orders/order_abc/payments'))return Response.json({items})
  assert.equal(url,'https://api.razorpay.com/v1/payments/pay_abc/refunds?count=100&skip=0')
  return Response.json({items:rows,count:rows.length})
 })
 const reconcile=(id=item.id)=>reconcileMerchantOrder(conn,scope,order,id)
 assert.equal((await reconcile()).refundedMinor,500)
 await assert.rejects(reconcile('rfnd_other'))
 for(const change of [{amount:499},{amount:'500'},{status:'failed'},{currency:'USD'},{payment_id:'pay_other'},{id:'not-a-refund'}]){
  rows=[{...item,...change}]
  await assert.rejects(reconcile())
 }
 rows=[{...item,status:'pending'}]
 const pending=await reconcile()
 assert.deepEqual(pending.pendingIds,[item.id])
 assert.equal(pending.refundedMinor,0)
 const held={...order,testOrder:false,paymentMode:'live',paymentStatus:'paid',status:'confirmed',refundPending:true,pendingRefundIds:[item.id]}
 assert.equal(canTransitionOrder(held,'fulfilled'),false)
 assert.equal(nextDeliveryProgress(held,'dispatched'),false)
 assert.equal(publicOrder(held).refundPending,true)
 assert.equal(publicOrder(held).pendingRefundIds,undefined)
 rows=[{...item,id:'rfnd_other'}]
 await assert.rejects(reconcileMerchantOrder(conn,scope,{...order,refundPending:true,pendingRefundIds:[item.id]}))
 rows=[item,{...item,id:'rfnd_failed',status:'failed'}]
 assert.equal((await reconcile()).refundedMinor,500)
 await assert.rejects(reconcile('rfnd_failed'))
 items=[{...payment,status:'refunded',amount_refunded:1000}]
 rows=[item,item]
 await assert.rejects(reconcile())
 rows=[item,{...item,id:'rfnd_xyz'}]
 assert.equal((await reconcile()).status,'refunded')
 items.push({...payment,id:'pay_other'})
 await assert.rejects(reconcile())
 for(const value of [null,false,'',NaN])assert.equal(paymentState({...payment,amount_refunded:value},order),null)
})
