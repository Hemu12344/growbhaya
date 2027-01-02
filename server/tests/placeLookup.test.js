import SetupBudget from '../src/models/SetupBudget.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {lookup} from '../src/services/placeLookup.js'
function response(){
 return {code:200,set(){},status(n){this.code=n;return this},json(value){this.value=value}}
}
test('public place search returns editable branch data, omits closed listings and protects the key',async t=>{
 const old=process.env.GOOGLE_PLACES_API_KEY
 t.after(()=>{if(old===undefined)delete process.env.GOOGLE_PLACES_API_KEY;else process.env.GOOGLE_PLACES_API_KEY=old})
 t.mock.method(SetupBudget,'reserve',async (id,tool)=>id==='shop'&&tool==='places')
 const req={workspaceId:'shop',body:{query:'Kirana',location:'Mathura'}}
 const res=response()
 delete process.env.GOOGLE_PLACES_API_KEY
 await lookup(req,res)
 assert.equal(res.code,503)
 process.env.GOOGLE_PLACES_API_KEY='private-fixture'
 const mock=t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(url,'https://places.googleapis.com/v1/places:searchText')
  assert.equal(JSON.parse(options.body).textQuery,'Kirana, Mathura')
  return Response.json({places:[{id:'1',displayName:{text:'Shop'},addressComponents:[{types:['postal_code'],longText:'281001'},{types:['locality'],longText:'Mathura'}]},{id:'2',displayName:{text:'Closed'},businessStatus:'CLOSED_PERMANENTLY'}]})
 })
 await lookup(req,res)
 assert.equal(res.value.data.length,1)
 assert.equal(res.value.data[0].postalCode,'281001')
 assert.equal(res.value.data[0].city,'Mathura')
 assert.ok(!JSON.stringify(res.value).includes('private-fixture'))
 mock.mock.mockImplementation(async()=>new Response('private-fixture',{status:403}))
 const failure=response()
 await lookup(req,failure)
 assert.equal(failure.code,503)
 assert.ok(!JSON.stringify(failure.value).includes('private-fixture'))
})

import {connected,carrierStatus} from '../src/services/carrierStatus.js'
test('carrier lookup requires the configured tenant and exact AWB',async()=>{
 const env={SHIPROCKET_TOKEN:'fixture',SHIPROCKET_WORKSPACE_ID:'a',SHIPROCKET_BUSINESS_ID:'b'}
 assert.equal(connected({workspaceId:'a',businessId:'b'},env),true)
 assert.equal(connected({workspaceId:'a',businessId:'c'},env),false)
 const request=async()=>Response.json({tracking_data:{shipment_track:[{awb_code:'ABC',current_status:'Delivered'}]}})
 assert.equal(await carrierStatus('ABC','fixture',request),'Delivered')
 await assert.rejects(carrierStatus('XYZ','fixture',request))
})

import {checkRegistration} from '../src/services/businessCheck.js'
test('GST check requires active matching provider record and stores only suffix',async()=>{
 const id='09ABCDE1234F1Z1'
 const env={CASHFREE_VERIFICATION_ID:'test',CASHFREE_VERIFICATION_SECRET:'test'}
 const check=(patch={})=>checkRegistration('Demo Market',id,env,async()=>Response.json({
  gst_in:id,valid:true,gst_in_status:'Active',trade_name_of_business:'DEMO MARKET',...patch
 }))
 assert.deepEqual(await check(),{kind:'gst',suffix:'F1Z1'})
 for(const patch of [{valid:false},{gst_in_status:'Cancelled'},{trade_name_of_business:'Other'},{gst_in:'wrong'}])
  assert.equal((await check(patch)).status,422)
 assert.equal((await checkRegistration('Demo',id,{})).status,503)
 assert.equal((await checkRegistration('Demo','123',env)).status,400)
})

test('provider credentials alone never activate a real verification request', async t=>{
 const network=t.mock.method(globalThis,'fetch',async()=>{throw Error('unexpected network')})
 const result=await checkRegistration('Demo','09ABCDE1234F1Z1',{CASHFREE_VERIFICATION_ID:'fixture',CASHFREE_VERIFICATION_SECRET:'fixture'})
 assert.equal(result.status,503)
 assert.equal(network.mock.callCount(),0)
})

test('tracking rejects duplicate matches and contradictory failure states',async()=>{
 const row={awb_code:'ABC',current_status:'Delivered'}
 for(const patch of [{track_status:0},{error:'no tracking'}, {shipment_track:[row,row]},{shipment_track:[null]}]){
  await assert.rejects(carrierStatus('ABC','fixture',async()=>Response.json({tracking_data:{shipment_track:[row],...patch}})))
 }
})
