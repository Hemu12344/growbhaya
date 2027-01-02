import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shopAction,shopLinks} from '../src/simple/merchantHome.mjs'

const all=()=>true
const home={commerce:true,site:'draft',catalogue:{status:'changes'},returns:1,orders:1,enquiries:2,outOfStock:1}

test('shop counter works through attention items before suggesting catalogue changes',()=>{
  const sample={...home}
  for(const key of ['returns','orders','enquiries','outOfStock']){
    assert.equal(shopAction(sample,all),key)
    sample[key]=0
  }
  assert.equal(shopAction(sample,all),'changes')
  assert.equal(shopAction({...sample,catalogue:{status:'shared'}},all),'shared')
})
test('trial and access limits remove inapplicable actions and links',()=>{
  const trial={...home,commerce:false}
  const keys=shopLinks(trial,all).map(([key])=>key)
  assert.ok(keys.includes('viewWebsite')&&keys.includes('market'))
  assert.ok(!keys.includes('orders')&&!keys.includes('products'))
  assert.equal(shopAction(trial,all),'enquiries')
  assert.equal(shopAction(home,page=>page==='leads'),'enquiries')
  assert.equal(shopAction(home,()=>false),'')
  assert.deepEqual(shopLinks(home,page=>page==='leads'),[['customers','leads']])
})

test('an existing website takes priority over a new optional catalogue on every plan',()=>{
 const state={catalogue:{status:'new'},site:'new'}
 assert.equal(shopAction({...state,plan:'Trial'},all),'new')
 for(const plan of ['Starter','Growth','Max','Enterprise']){
  assert.equal(shopAction({...state,plan},all),'buildSite')
  assert.equal(shopAction({...state,plan,site:'draft'},all),'resumeSite')
  assert.equal(shopAction({...state,plan,site:'live'},all),'liveSite')
 }
 const shop={...state,site:'draft',store:true,commerce:true,activeItems:0}
 assert.equal(shopAction(shop,all),'stock')
 assert.equal(shopAction({...shop,orders:2},all),'orders')
 assert.equal(shopAction({...shop,activeItems:1},all),'resumeSite')
 assert.equal(shopAction(shop,()=>false),'')
})
