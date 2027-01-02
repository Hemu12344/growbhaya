import test from 'node:test'
import assert from 'node:assert/strict'
import {packingList,followUp,opportunities} from '../src/merchantTasks.mjs'
test('pack only confirmed preparing orders with eligible payments',()=>{
 const order={status:'confirmed',items:[{name:'Rice',sku:'A',quantity:2},{name:'Rice',sku:'B',quantity:1}]}
 const rows=packingList([order,...[{paymentMode:'live',paymentStatus:'paid'},{paymentMode:'live'},{paymentMode:'live',paymentStatus:'paid',refundPending:true},{paymentMode:'live',paymentStatus:'paid',refundedMinor:1},{paymentStatus:'refunded'},{status:'pending'},{deliveryProgress:'ready'},{testOrder:true}].map(x=>({...order,...x}))])
 assert.deepEqual(rows.map(x=>x.quantity),[4,2])
 assert.equal(order.items[0].quantity,2)
})
test('ignore won and lost leads and separate missing dates',()=>{
 assert.deepEqual(['Won','Lost','New'].map(stage=>followUp({stage},'2026-12-30')),['','','Unscheduled'])
 assert.deepEqual(['29','30','31'].map(d=>followUp({nextDate:'2026-12-'+d},'2026-12-30')),['Overdue','Today','Upcoming'])
})
test('action search and priority sorting leave input intact',()=>{
 const items=[{title:'Page'},{priority:'high',actionItems:['Add canonical']}]
 assert.equal(opportunities(items,'all','')[0],items[1])
 assert.deepEqual(opportunities(items,'high','CANONICAL'),[items[1]])
 assert.equal(items[0].title,'Page')
})
