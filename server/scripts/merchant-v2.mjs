import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import Order from '../src/models/StoreOrder.js'
import Product from '../src/models/StoreProduct.js'
export async function merchantChecks({workspaceId,businessId,manage,verified,switched,post,get,patch}){
 const scope={workspaceId,businessId}
 const product=await Product.create({...scope,sku:'SAMPLE',name:'Panel',priceMinor:128,stock:5})
 const productId=product.id
 const wholesale=manage+'/wholesale'
 const body={key:randomUUID(),buyer:'North',units:24,minimum:3,packs:4,packMinor:2859,productId}
 await post(wholesale,body,verified).expect(404)
 process.env.WHOLESALE_QUOTE_WORKSPACES=String(workspaceId)
 await post(wholesale,body,switched).expect(404)
 await post(wholesale,{...body,packs:2},verified).expect(400)
 await post(wholesale,{...body,packMinor:1.1},verified).expect(400)
 await post(wholesale,{...body,productId:String(workspaceId)},verified).expect(404)
 await Promise.all([1,2].map(()=>post(wholesale,body,verified).expect(200)))
 await post(wholesale,{...body,packs:6},verified).expect(409)
 const {quotes}= (await get(wholesale,verified).expect(200)).body
 assert.equal(quotes.length,1)
 assert.equal(quotes[0].totalMinor,11436)
 assert.equal(quotes[0].quantity,96)
 const order={...scope,items:[{name:'Panel',sku:'SAMPLE',productId,quantity:2,unitPriceMinor:128}],totalMinor:256,customerName:'Mock',customerPhone:'+12025550101'}
 const [first,second]=await Order.create([{...order,reference:'one'},{...order,reference:'two'},{...order,reference:'unpaid',paymentMode:'live'},{...order,reference:'test',testOrder:true}])
 const inbox=manage+'/order-inbox'
 await get(inbox,switched).expect(404)
 const read=async()=>(await get(inbox,verified).expect(200)).body.orders
 const rows=await read()
 assert.equal(rows.length,2)
 assert(!JSON.stringify(rows).includes('customer'))
 for(const [item,status] of [[first,'confirmed'],[second,'cancelled']]){
  await Promise.all([1,2].map(()=>patch(manage+'/orders/'+item.id+'/status',{status}).expect(200)))
 }
 assert.equal((await read()).length,0)
 assert.equal((await Product.findById(productId)).stock,7)
 console.log('PASS V2 merchant scope, duplicate accept and decline, single stock release, MOQ, unit and money snapshots')
}

export async function contactChecks({businessId,verified,switched,post,get}){
 const url='/api/campaigns/'+businessId+'/leads'
 const body={requestKey:randomUUID(),name:'North',phone:'+12025550109',source:'Offline',nextDate:'',notes:'',campaign:'',stage:'New'}
 const {body:lead}=await post(url,body,verified).expect(201)
 assert.equal((await post(url,body,verified).expect(200)).body._id,lead._id)
 const contact=url+'/'+lead._id+'/contact'
 await post(contact,{action:'stop',revision:0},switched).expect(404)
 await post(contact,{action:'stop',revision:1},verified).expect(409)
 await post(contact,{action:'stop',revision:0},verified).expect(200)
 assert.equal((await post(contact,{action:'check',revision:0},verified)).body.blocked,true)
 assert.equal((await post(url,{...body,requestKey:randomUUID()},verified)).body.blocked,true)
 const {items}=(await get(url,verified)).body
 assert.equal(items.length,2)
 assert(items.every(x=>x.blocked))
 console.log('PASS scoped opt-out, duplicate submissions, revision guard and subsequent enquiries')
}
