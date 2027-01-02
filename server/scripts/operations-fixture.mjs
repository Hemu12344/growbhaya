// Local replica only. No dependency on a real tenant, provider account or payment.
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import express from 'express'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import request from 'supertest'
import mongoose from 'mongoose'
import webpush from 'web-push'
import api from '../src/app.js'
import Workspace from '../src/models/workspace.js'
import Business from '../src/models/Business.js'
import User from '../src/models/user.js'
import StoreOrder from '../src/models/StoreOrder.js'
import {createToken} from '../src/controllers/auth.controller.js'
import {buyerUpdate} from '../src/services/deliveryUpdate.js'
import {syncLedger,Posting} from '../src/services/ledgerSync.js'
import {pilotConfig} from '../src/services/whatsappPilot.js'
import {alertConsent,flushOrderAlerts,notifyOwner,optIn} from '../src/services/orderAlerts.js'
assert.equal(process.env.NODE_ENV,'test')
const fresh=()=>randomBytes(20).toString('hex')
const oid=()=>new mongoose.Types.ObjectId()
process.env.JWT_SECRET=fresh()
await mongoose.connect('mongodb://127.0.0.1:27017/operations_'+fresh().slice(0,16)+'?replicaSet=rs0')
try{
 const uid=oid()
 const w=await Workspace.create({owner:uid,name:'Studio tests',plan:'growth',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)})
 const b=await Business.create({workspaceId:w.id,name:'Ceramics',city:'Jaipur',category:'Design'})
 const other=await Business.create({workspaceId:w.id,name:'Studio',entryChannel:'website',city:'Jaipur',category:'Art'})
 const scope={workspaceId:w.id,businessId:b.id}
 const path='/api/operations/'+b.id
 async function user(_id,role){
  const u=await User.create({_id,name:'Test',email:fresh()+'@example.invalid',password:fresh(),emailVerified:true,memberships:[{role,workspace:w.id,status:'active'}]})
  const token='Bearer '+createToken(u,w.id)
  const send=(method,uri='',data,base=path)=>request(api)[method](base+uri).set('Authorization',token).send(data)
  send.id=u.id
  send.session=token.slice(7)
  return send
 }
 const owner=await user(uid,'owner'),courier=await user(oid(),'member'),books=await user(oid(),'member'),otherUser=await user(oid(),'member')
 const add=(extra={})=>StoreOrder.create({...scope,customerPhone:'+919000000041',customerName:'Example',totalMinor:62000,cash:true,
  status:'confirmed',items:[{productId:oid(),sku:'AB',name:'Cup',quantity:2,unitPriceMinor:31000}],fulfillmentMethod:'delivery',deliveryAddress:'Example location',
  reference:fresh(),alertCode:fresh().slice(0,24),...extra})
 const o=await add({buyerId:oid()})
 const paid=await add({status:'fulfilled',paymentStatus:'paid',refundedMinor:3000,refundedAt:new Date(),fulfilledAt:new Date()})
 await add({testOrder:true,status:'fulfilled',paymentStatus:'paid'})
 await add({paymentMode:'live',cash:false})
 await owner('get').expect(200)
 await courier('get').expect(403)
 const grant=(who,role,version=0)=>owner('put','/team',{member:who.id,role,version,days:5})
 await grant(courier,'courier').expect(200)
 await grant(books,'accounts').expect(200)
 await grant(courier,'accounts').expect(409)
 await books('get','/books').expect(200)
 await courier('get','/books').expect(403)
 await books('get','/domain').expect(403)
 await books('get','/readiness').expect(403)
 await courier('get','/readiness').expect(403)
 const readiness=(await owner('get','/readiness').expect(200)).body
 assert.equal(readiness.store.checkout,false)
 assert.equal(readiness.sections,10)
 assert.deepEqual(readiness.providers,[])
 const websiteStatus=(await owner('get','/readiness',undefined,'/api/operations/'+other.id).expect(200)).body
 assert.equal(websiteStatus.store,undefined)
 assert.equal(websiteStatus.domain,'off')
 assert.ok(!JSON.stringify(readiness).includes(process.env.JWT_SECRET))
 await otherUser('get').expect(403)
 await owner('get','/books',undefined,'/api/operations/'+other.id).expect(403)
 const view=async who=>(await who('get').expect(200)).body
 assert.equal((await view(courier)).orders.length,0)
 const delivery='/delivery/'+o.id
 const next=async(who,action,data={})=>{
  const rows=(await view(owner)).orders
  assert.equal(rows.length,1)
  return who('post',delivery,{updated:rows[0].updated,action,...data})
 }
 assert.equal((await next(owner,'assign',{member:courier.id})).status,200)
 assert.equal((await view(courier)).orders.length,0)
 assert.equal((await next(owner,'dispatched')).status,200)
 const assignment=(await view(courier)).orders[0]
 assert.equal(assignment.due,62000)
 assert.equal(assignment.address,o.deliveryAddress)
 await courier('post',delivery,{action:'assign',member:otherUser.id,updated:assignment.updated}).expect(403)
 assert.equal((await next(courier,'outForDelivery')).status,200)
 await courier('post',delivery,{action:'outForDelivery',updated:assignment.updated}).expect(409)
 const area='/area/'+o.id
 const point={action:'refresh',version:0,approved:true,area:{lat:26.9123,lng:75.7856}}
 await courier('post',area,point).expect(403)
 process.env.STORE_DELIVERY_UPDATES_WORKSPACES=w.id
 await books('post',area,point).expect(403)
 await owner('post',area,point).expect(403)
 await courier('post',area,{...point,approved:false}).expect(400)
 await courier('post',area,point).expect(200)
 await courier('post',area,point).expect(409)
 const locate=async()=>buyerUpdate(await StoreOrder.findById(o.id).lean(),scope)
 const location=await locate()
 assert.deepEqual(location.area,{lat:26.91,lng:75.79})
 assert.ok(location.expiresAt-location.sharedAt<=90000)
 await courier('post',area,{action:'remove',version:1,approved:true}).expect(200)
 assert.equal(await locate(),undefined)
 await courier('post',area,{...point,version:2}).expect(200)
 assert.equal((await next(courier,'handoff')).status,200)
 assert.equal(await locate(),undefined)
 await courier('post',area,{...point,version:3}).expect(409)
 console.log('PASS courier opt-in, single rounded map point, expiry bound, withdrawal, stale-write rejection and handoff removal')
 assert.equal((await next(courier,'handoff')).status,409)
 assert.ok((await view(owner)).orders[0].handoff)
 await grant(courier,'none',1).expect(200)
 await courier('get').expect(403)
 assert.equal((await StoreOrder.findById(o.id)).paymentStatus,'unpaid')
 await grant(otherUser,'courier').expect(200)
 await mongoose.model('StorePermission').updateOne({member:otherUser.id},{$set:{expires:new Date(0)}})
 await otherUser('get').expect(403)
 assert.equal((await view(books)).orders,undefined)
 const journal=(await books('get','/books').expect(200)).body.rows
 assert.equal(journal.length,1)
 assert.equal(journal[0].net,59000)
 assert.equal(journal[0].journal.reduce((n,[,a,b])=>n+a-b,0),0)
 const file=await books('get','/books?format=csv').expect(200)
 assert.ok(file.text.includes('30.00')&&file.text.includes('620.00')&&!file.text.includes('Example'))
 const xml=await books('get','/books?format=tally').expect(200)
 assert.ok(xml.text.includes('<AMOUNT>-620.00</AMOUNT>')&&xml.text.includes('<AMOUNT>30.00</AMOUNT>')&&!xml.text.includes(paid.customerPhone))
 await courier('get','/books?format=tally').expect(403)
 assert.equal((await books('get','/books/'+paid.id).expect(200)).body.details[0].name,'Cup')
 await books('get','/books/'+o.id).expect(404)
 const ledger={LEDGER_APPROVED:'true',LEDGER_ENDPOINT:'https://ledger.example.invalid/post',LEDGER_APPROVED_HOST:'ledger.example.invalid',
  LEDGER_SECRET:fresh(),LEDGER_FROM:'2020-01-01',LEDGER_WORKSPACE_ID:w.id,LEDGER_BUSINESS_ID:b.id}
 let ledgerCalls=0
 const connector=async(url,opts)=>{
  assert.equal(url,ledger.LEDGER_ENDPOINT)
  assert.ok(!opts.body.includes(paid.customerPhone)&&!opts.body.includes(paid.reference))
  assert.equal(opts.headers['X-Posting-Signature'].length,64)
  const body=JSON.parse(opts.body)
  assert.equal(body.journal.reduce((n,[,a,b])=>n+a-b,0),0)
  ledgerCalls++
  return Response.json({accepted:body.key})
 }
 await syncLedger(connector,ledger)
 await syncLedger(connector,ledger)
 assert.equal(ledgerCalls,2)
 assert.equal(await Posting.countDocuments({state:'posted'}),2)
 await add({paymentStatus:'paid',status:'fulfilled',fulfilledAt:new Date()})
 await syncLedger(async()=>{throw Error('unknown')},ledger)
 await syncLedger(connector,ledger)
 assert.equal(ledgerCalls,2)
 assert.equal(await Posting.countDocuments({state:'review'}),1)
 await books('get','/reconciliation').expect(403)
 const review=async()=>(await owner('get','/reconciliation').expect(200)).body.entries
 const {amount,updated,key}=(await review())[0]
 const action={amount,updated,key,result:'absent',approved:true}
 const resolve=(who,patch={})=>who('post','/reconciliation',{...action,...patch})
 await resolve(books).expect(403)
 await resolve(owner,{amount:amount-1}).expect(409)
 await resolve(owner,{approved:false}).expect(400)
 const decisions=await Promise.all([resolve(owner),resolve(owner)])
 assert.deepEqual(decisions.map(r=>r.status).sort(),[200,409])
 await Promise.all([syncLedger(connector,ledger),syncLedger(connector,ledger)])
 assert.equal(ledgerCalls,3)
 await resolve(owner).expect(409)
 await StoreOrder.updateOne({_id:paid.id},{$set:{refundedMinor:6000}})
 await syncLedger(async()=>{throw Error('Unknown')},ledger)
 const [delta]=await review()
 assert.equal(delta.key,'gb-'+paid.id+'-refund-2')
 assert.equal(delta.amount,3000)
 await resolve(owner,{amount:delta.amount,key:delta.key,updated:delta.updated,result:'received'}).expect(200)
 await syncLedger(connector,ledger)
 assert.equal(ledgerCalls,3)
 assert.equal((await review()).length,0)
 assert.equal(await mongoose.model('PlatformAudit').countDocuments({action:'ledger_review'}),2)
 await add({paymentStatus:'paid',status:'fulfilled',fulfilledAt:new Date()})
 await syncLedger(async()=>{throw Error('Unknown')},ledger)
 console.log('PASS exact owner-only reconciliation, stale reviews rejected, concurrent retry deduplicated, incremental refund')
 console.log('PASS signed sale and refund postings, deduplication, ambiguous outcomes held for review')
 const studio='/api/presence/manage/'+other.id
 const box=[10,20,80,40]
 const cover={font:'serif',paper:'#ffffff',accent:'#aa0033',symbol:'leaf',layers:[
  {kind:'title',text:'Ceramics Studio',size:5,color:'#123458',align:'left',phone:box,desktop:box,tablet:box}]}
 const profile={name:'Ceramics',location:'Jaipur',about:'Handmade art',hours:'',whatsapp:'',theme:'Forest',catalogue:['Decor'],
  website:{enabled:true,design:'Editorial',headline:'',tagline:'',cta:'',aboutTitle:'',gallery:false,services:[],faq:[],canvas:cover}}
 const story={id:crypto.randomUUID(),page:'about',position:'after',destination:'contact',design:{...cover,layers:[
  {...cover.layers[0],text:'From the studio'},
  {...cover.layers[0],kind:'action',color:'#ffffff',text:'Arrange a visit',size:3,phone:[8,72,80,17],tablet:[8,72,80,17],desktop:[8,72,80,17]}]}}
 const hidden={...story,hidden:true,id:crypto.randomUUID(),position:'before'}
 profile.website.compositions=[story,hidden]
 const save={action:'draft' ,revision:0,profile}
 const invalid=destination=>({...save,profile:{...profile,website:{...profile.website,compositions:[{...story,destination}]}}})
 await owner('put','',invalid('shop'),studio).expect(403)
 await owner('put','',invalid('about'),studio).expect(400)
 await owner('put','',invalid('cart'),studio).expect(400)
 await owner('put','',save,studio).expect(201)
 const saved=(await owner('get','',undefined,studio).expect(200)).body
 assert.deepEqual(saved.draft.website.canvas,cover)
 assert.deepEqual(saved.draft.website.compositions,[story,hidden])
 assert.ok(!saved.live)
 await owner('put','',{action:'publish',revision:saved.revision,profile,ownerApproved:true},studio).expect(200)
 assert.deepEqual((await request(api).get('/api/presence/public/'+saved.slug+'?include=store').expect(200)).body.website.canvas,cover)
 const visible=(await request(api).get('/api/presence/public/'+saved.slug).expect(200)).body.website
 assert.deepEqual(visible.compositions,[story])
 console.log('PASS section links, hidden content privacy, owner cover draft, reload, approval and public read')
 const proof=(await owner('post','/domain',{action:'start',host:'www.example.org',revision:0}).expect(200)).body
 assert.equal(proof.state,'verify')
 assert.equal(proof.available,false)
 await owner('post','/domain',{action:'connect',revision:1,approved:true}).expect(409)
 console.log('PASS restricted team access, expiry policy, stale writes, test filtering, accounting, website isolation and DNS gate')
 if(process.argv.includes('--browser')){
  assert.ok(process.env.ENTRY_DIST)
  const app=express()
  app.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
  app.use(express.static(process.env.ENTRY_DIST))
  app.get('/*path',(_,res)=>res.sendFile(process.env.ENTRY_DIST+'/index.html'))
  const server=app.listen(0,'127.0.0.1')
  try{
   await once(server,'listening')
   const child=spawn('python3',['scripts/operations-browser.py'],{stdio:['pipe','inherit','inherit']})
   child.stdin.end(JSON.stringify({origin:'http://127.0.0.1:'+server.address().port,session:owner.session,slug:saved.slug}))
   assert.equal((await once(child,'exit'))[0],0)
  }finally{server.close()}
 }
 const keys=webpush.generateVAPIDKeys()
 Object.assign(process.env,{ORDER_PUSH_WORKSPACE_ID:w.id,ORDER_PUSH_BUSINESS_ID:b.id,ORDER_PUSH_ACTIVATION:'approved',
  VAPID_SUBJECT:'mailto:sample@example.invalid',VAPID_PRIVATE_KEY:keys.privateKey,VAPID_PUBLIC_KEY:keys.publicKey,
  WHATSAPP_API_ENABLED:'true',WHATSAPP_SEND_ENABLED:'true',WHATSAPP_APP_SECRET:fresh(),WHATSAPP_GRAPH_VERSION:'v25.0',WHATSAPP_VERIFY_TOKEN:fresh(),
  WHATSAPP_PILOT_CONNECTIONS:JSON.stringify([{...scope,wabaId:'888888',phoneNumberId:'777777',accessToken:fresh()}]),
  ORDER_WA_ACTIVATION:'approved',ORDER_WA_WORKSPACE_ID:w.id,ORDER_WA_BUSINESS_ID:b.id,ORDER_WA_PHONE_ID:'777777',ORDER_WA_NUMBER:'919000000042',
  ORDER_WA_TEMPLATE:'test_order',ORDER_WA_LANGUAGE:'en'})
 const device={endpoint:'https://fcm.googleapis.com/fcm/send/fixture',keys:{auth:randomBytes(16).toString('base64url'),p256dh:keys.publicKey}}
 await owner('put','/device',{...device,endpoint:'https://example.invalid/abc'}).expect(400)
 await owner('put','/device',device).expect(200)
 let notifications=0
 const send=async (sub,payload)=>{
  assert.equal(payload,'new-order')
  assert.equal(sub.endpoint,device.endpoint)
  notifications++
 }
 await notifyOwner(o,send)
 await notifyOwner({...scope,testOrder:true},send)
 await owner('delete','/device',{endpoint:device.endpoint}).expect(200)
 await notifyOwner(o,send)
 assert.equal(notifications,1)
 const conn=pilotConfig().connections[0]
 const code=o.alertCode
 assert.ok(optIn(o).updatesUrl.endsWith(code))
 let count=0
 const http=async (url,opts)=>{
  assert.equal(url,'https://graph.facebook.com/v25.0/777777/messages')
  assert.equal(JSON.parse(opts.body).to,o.customerPhone.slice(1))
  assert.ok(!opts.body.includes(o.reference))
  count++;return {ok:true,json:async()=>({messages:[{id:'wamid.fake'}]})}
 }
 const start=new Date()
 await alertConsent(conn,'919000000099','START '+code,start)
 await flushOrderAlerts(http)
 assert.equal(count,0)
 await alertConsent(conn,o.customerPhone.slice(1),'START '+code,start)
 await flushOrderAlerts(http)
 await flushOrderAlerts(http)
 assert.equal(count,1)
 await alertConsent(conn,o.customerPhone.slice(1),'STOP',new Date(+start+1000))
 await alertConsent(conn,o.customerPhone.slice(1),'START '+code,start)
 await StoreOrder.updateOne({_id:o._id},{$set:{status:'fulfilled'}})
 await flushOrderAlerts(http)
 assert.equal(count,1)
 console.log('PASS owner device registration, opt-out, consent binding, replay-safe STOP and one alert per event')
}finally{
 await mongoose.connection.dropDatabase()
 await mongoose.disconnect()
}
