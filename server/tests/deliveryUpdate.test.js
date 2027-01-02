import test from 'node:test'
import assert from 'node:assert/strict'
import {checkpoint,updateInput,inTransit} from '../src/services/deliveryUpdate.js'
import {deliveryUpdatesEnabled} from '../src/config/merchantPilot.js'

const share={action:'share',approved:true,minutes:30,version:0}
const active={status:'confirmed',deliveryProgress:'dispatched',fulfillmentMethod:'delivery'}
test('delivery maps are off by default and strict per workspace',()=>{
 const id='b'.repeat(24)
 assert.equal(deliveryUpdatesEnabled(id,{}),false)
 assert.equal(deliveryUpdatesEnabled(id,{STORE_DELIVERY_UPDATES_WORKSPACES:'*'}),false)
 assert.equal(deliveryUpdatesEnabled(id,{STORE_DELIVERY_UPDATES_WORKSPACES:id}),true)
})
test('only outbound active deliveries qualify',()=>{
 assert.ok(inTransit(active))
 assert.ok(inTransit({...active,paymentMode:'live',paymentStatus:'paid'}))
 for(const change of [{status:'fulfilled'},{status:'cancelled'},{paymentMode:'live'},{paymentStatus:'refunded'},
  {paymentMode:'test'},{testOrder:true},{refundedMinor:1},{fulfillmentMethod:'pickup'},{deliveryProgress:'preparing'}])
   assert.equal(inTransit({...active,...change}),false)
})
test('timing is server dated and short-lived, coordinates optional and rounded',()=>{
 const now=new Date()
 assert.deepEqual(checkpoint(share,now),{sharedAt:now,arrivesAt:new Date(+now+1800000),expiresAt:new Date(+now+2700000)})
 const result=checkpoint({...share,minutes:180,area:{lat:12.3245,lng:-34.678}},now)
 assert.equal(+result.expiresAt-+now,10800000)
 assert.deepEqual(result.area,{lat:12.32,lng:-34.68})
 assert.ok(updateInput.safeParse(share).success)
 for(const change of [{minutes:1},{minutes:200},{approved:false},{area:{lat:90,lng:0}},{url:'http://example.invalid'},{version:-1}])
   assert.ok(!updateInput.safeParse({...share,...change}).success)
})
test('area refresh requires a location and consent and does not invent an arrival time',()=>{
 const body={action:'refresh',version:1,approved:true,area:{lat:22.542817,lng:78.25391}}
 assert.ok(updateInput.safeParse(body).success)
 for(const change of [{area:undefined},{approved:false},{minutes:60}])assert.equal(updateInput.safeParse({...body,...change}).success,false)
 const now=new Date()
 assert.deepEqual(checkpoint(body,now),{area:{lat:22.54,lng:78.25},refreshing:true,sharedAt:now,expiresAt:new Date(+now+90000)})
})
