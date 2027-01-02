import {withShopCheckout} from './shop-checkout-pilot.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'

export async function checkPages({api,server,profile,auth,other,id,business,activate}){
 assert.equal(process.env.NODE_ENV,'test')
 assert.match(mongoose.connection.name,/^verify_/)
 assert.equal(server.address().address,'127.0.0.1')
 const path='/api/presence/manage/'+business.id
 const url='/api/presence/public/'+profile.slug
 const draft=structuredClone(profile.draft)
 let revision=profile.revision
 const save=body=>request(api).put(path).set('Authorization',auth).send({revision,profile:draft,...body})
 const get=()=>request(api).get(path+'/store-preview').set('Authorization',auth)
 const snapshot=(await get().expect(200)).body
 assert.equal(snapshot.products.length,3)
 assert.deepEqual(snapshot.products.filter(p=>p.inStock).map(p=>p.name).sort(),['Gift hamper','Stoneware cups'])
 assert.doesNotMatch(JSON.stringify(snapshot),/"(?:keyId|stock|workspaceId|buyer|secret)":/i)
 assert.equal(snapshot.gateway,false)
 await request(api).get(path+'/store-preview').set('Authorization','Bearer '+other).expect(404)
 await request(api).put(path).set('Authorization','Bearer '+other).send({action:'draft',revision,profile:draft}).expect(404)
 await request(api).get(url).expect(404)
 await save({action:'publish'}).expect(409)
 draft.website.collection='editorial'
 process.env.STORE_COLLECTION_WORKSPACES=''
 await save({action:'draft'}).expect(402)
 process.env.STORE_COLLECTION_WORKSPACES=id
 await save({action:'draft',profile:{...draft,website:{...draft.website,collection:'other'}}}).expect(400)
 const collectionSnapshot=await request(api).get(path+'/store-preview?collection=1').set('Authorization',auth).expect(200)
 assert.doesNotMatch(JSON.stringify(collectionSnapshot.body),/"(?:keyId|stock|workspaceId|buyer|secret)":/i)
 await request(api).get(path+'/store-preview?collection=1').set('Authorization','Bearer '+other).expect(404)
 await save({action:'draft'}).expect(200)
 revision++
 const publish={action:'publish',ownerApproved:true}
 const denied=await save(publish).expect(409)
 assert.equal(denied.body.code,'MANAGED_VERIFICATION_REQUIRED')
 const invalid=structuredClone(draft)
 invalid.website.pages[0].slug='cart'
 await save({action:'draft',profile:invalid}).expect(400)
 for(const visual of [{motion:'url(https://example.invalid)'},{css:'script'},{photo:4}]){
  const payload=structuredClone(draft)
  Object.assign(payload.website.visual,visual)
  await save({action:'draft',profile:payload}).expect(400)
 }
 process.env.BUSINESS_STUDIO_WORKSPACES=''
 await save({action:'draft'}).expect(402)
 process.env.BUSINESS_STUDIO_WORKSPACES=id
 await activate('growth')
 await save({action:'draft',profile:{...draft,website:{...draft.website,finish:undefined}}}).expect(402)
 await activate('agency')
 process.env.STORE_PAGES_WORKSPACES=''
 await get().expect(404)
 await save({action:'draft'}).expect(402)
 process.env.STORE_PAGES_WORKSPACES=id
 await activate('starter')
 const lower={...draft,website:{...draft.website,finish:undefined,commerce:undefined,booking:false,gallery:false}}
 await save({action:'draft',profile:lower}).expect(402)
 await activate('agency')
 const prior=api.locals.pilotVerification
 try{
  api.locals.pilotVerification=async scope=>scope.workspace===id&&scope.business===business.id?
    {...scope,udyam:true,aadhaar:true,gst:true,expiresAt:Date.now()+60000}:null
  const changed=structuredClone(draft)
  changed.website.pages[0].title='Changed after review'
  await save({...publish,profile:changed}).expect(409)
  await save(publish).expect(200)
 }finally{api.locals.pilotVerification=prior}
 process.env.SHOP_HTML_WORKSPACES=id
 const doc=url+'/document/page-catalogue'
 assert.match((await request(api).get(doc).expect(200)).text,/Everyday stoneware/)
 await request(api).get(url+'/document/page-unknown').expect(404)
 assert.match((await request(api).get(url+'/sitemap.xml').expect(200)).text,/page-catalogue-2/)
 const inventory=await request(api).get(url+'/products').expect(200)
 assert.deepEqual(inventory.body.fulfillmentMethods,['pickup'])
 const items=[{productId:snapshot.products.find(row=>row.inStock)._id,quantity:1}]
 const deniedMethod={items,fulfillmentMethod:'delivery'}
 for(const [endpoint,body] of [['quote',deniedMethod],['quote',{items}],['orders',{...deniedMethod,name:'Test',phone:'+919000000001',
   consent:true,reference:'9'.repeat(32),deliveryAddress:'Test street'}]]){
  const denied=await request(api).post(url+'/'+endpoint).send(body).expect(409)
  assert.equal(denied.body.code,'STORE_METHOD')
 }
 await request(api).post(url+'/quote').send({items,fulfillmentMethod:'pickup'}).expect(200)
 console.log('PASS: pickup-only quote, blocked delivery and cross-plan visual enforcement')
 await withShopCheckout({api,path,url,auth},async receipt=>{
  const browser=spawn('python',['scripts/store-pages-pilot.py'],{stdio:['pipe','inherit','inherit']})
  browser.stdin.end(JSON.stringify({receipt,base:'http://127.0.0.1:'+server.address().port,slug:profile.slug}))
  assert.equal((await once(browser,'exit'))[0],0)
 })
 const products=await request(api).get(path+'/products').set('Authorization',auth).expect(200)
 assert.equal(products.body.data.find(p=>p.sku==='CUPS').stock,5)
 const orders=await request(api).get(path+'/orders').set('Authorization',auth).expect(200)
 assert.ok(!orders.body.data.some(o=>!o.testOrder&&o.items.some(i=>i.sku==='CUPS')))
 const changed=structuredClone(draft)
 changed.website.pages[0].title='Private edit'
 await save({action:'draft',revision:revision+1,profile:changed}).expect(200)
 const html=(await request(api).get(doc).expect(200)).text
 assert.doesNotMatch(html,/Private edit/)
 await save({action:'unpublish',revision:revision+2,profile:undefined}).expect(200)
 await request(api).get(doc).expect(404)
 await request(api).get(url+'/sitemap.xml').expect(404)
 console.log('PASS: private preview, store, owner approval, synthetic verification, sitemap and unpublish')
}
