// Called by the isolated design fixture after its upgrade to an order-enabled plan.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import StoreProduct from '../src/models/StoreProduct.js'
import StoreOrder from '../src/models/StoreOrder.js'

export async function checkMerchantHome(api,auth,workspace,business){
  assert.equal(process.env.NODE_ENV,'test')
  assert.match(mongoose.connection.name,/^verify_/)
  const scope={workspaceId:workspace._id,businessId:business._id}
  const view=()=>request(api).get('/api/presence/manage/'+business.id+'/today?summary=1').set('Authorization',auth)
  process.env.MERCHANT_HOME_WORKSPACES=''
  assert.equal((await view().expect(200)).body.home,undefined)
  process.env.MERCHANT_HOME_WORKSPACES=workspace.id
  const product=await StoreProduct.create({...scope,sku:'CUP',name:'Stoneware cup',priceMinor:32000,stock:0,active:true})
  const order={...scope,items:[{productId:product._id,name:product.name,sku:product.sku,quantity:1,unitPriceMinor:32000}],
    customerName:'Fixture buyer',customerPhone:'+919000000001',totalMinor:32000}
  const paid={paymentMode:'live',paymentStatus:'paid'}
  await StoreOrder.create([
    {testOrder:true},{paymentMode:'test',paymentStatus:'paid'},{paymentMode:'live',paymentStatus:'unpaid'},
    {paymentStatus:'refunded'},{workspaceId:new mongoose.Types.ObjectId()},{businessId:new mongoose.Types.ObjectId()},
    paid,{cash:true},{...paid,status:'fulfilled',returnRequest:{status:'requested',reason:'Fixture',requestedAt:new Date(),updatedAt:new Date()}},
  ].map(fields=>({...order,...fields,reference:randomUUID()})))
  const {body}=await view().expect(200).expect('Cache-Control','no-store')
  assert.equal(body.task,'returns')
  assert.equal(body.home.returns,1)
  assert.equal(body.home.orders,2)
  assert.equal(body.home.outOfStock,1)
  assert.equal(body.home.catalogue.suggestedCount,3)
  assert.doesNotMatch(JSON.stringify(body),/Fixture buyer|919000000001|Stoneware cup/)
}
