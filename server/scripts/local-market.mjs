// Disposable, loopback-only owner and anonymous buyer integration test.
import assert from 'node:assert/strict'
import {randomBytes,randomUUID} from 'node:crypto'
import request from 'supertest'
import mongoose from 'mongoose'
assert.equal(process.env.NODE_ENV,'test')
Object.assign(process.env,{LOCAL_SELECTION_WORKSPACES:'',JWT_SECRET:randomBytes(40).toString('hex'),LOCAL_MARKET_ENABLED:'true',
  OTP_ENROLLMENT:'off',STORE_LIVE_CHECKOUT:'false',RANKAI_BILLING_MODE:'test'})
const {default:api}=await import('../src/app.js')
const {createToken}=await import('../src/controllers/auth.controller.js')
const {default:User}=await import('../src/models/user.js')
const {default:Workspace}=await import('../src/models/workspace.js')
const {default:Business}=await import('../src/models/Business.js')
const {Lead}=await import('../src/routes/leads.js')
const {default:Audit}=await import('../src/models/PlatformAudit.js')
const db='market_'+randomBytes(12).toString('hex')
await mongoose.connect('mongodb://127.0.0.1:27017/'+db+'?replicaSet=rs0')
try{
  const ownerId=new mongoose.Types.ObjectId()
  const workspace=await Workspace.create({name:'Trial',owner:ownerId,guidedStart:'local'})
  const other=await Workspace.create({name:'Other',owner:ownerId,guidedStart:'local'})
  const owner=await User.create({_id:ownerId,name:'Test merchant',email:'shop@example.invalid',password:randomUUID(),emailVerified:true,
    memberships:[workspace,other].map(w=>({role:'owner',status:'active',workspace:w._id}))})
  const shop=await Business.create({workspaceId:workspace._id,name:'Cafe',category:'Cafe',city:'Agra',localOffer:'Tea, Coffee'})
  const base='/api/presence/manage/'+shop.id
  const path=base+'/market'
  const auth='Bearer '+createToken(owner,workspace._id)
  const get=()=>request(api).get(path).set('Authorization',auth)
  const put=body=>request(api).put(path).set('Authorization',auth).send(body)
  await request(api).get(path).expect(401)
  await request(api).get(path).set('Authorization','Bearer '+createToken(owner,other._id)).expect(404)
  await request(api).post(base+'/check-rehearsal').set('Authorization',auth).send({scenario:'complete'}).expect(404)
  const {draft,plan}= (await get().expect(200)).body
  assert.equal(plan.limit,5)
  assert.equal(draft.items.length,2)
  const larger={...draft,items:Array.from({length:6},(_,i)=>({name:'Tea '+i,price:1000}))}
  await put({action:'save',revision:0,draft:larger}).expect(403)
  await put({action:'save',revision:0,draft}).expect(200)
  const approve={action:'share',revision:1,approved:true}
  await put({...approve,draft}).expect(400)
  const race=await Promise.all([put(approve),put(approve)])
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  assert.equal(await Audit.countDocuments({workspace:workspace._id,action:'market_share'}),1)
  const slug=race.find(r=>r.status===200).body.slug
  const url='/api/presence/market/'+slug
  const read=()=>request(api).get(url)
  process.env.MARKET_VISITS_ENABLED='false'
  await request(api).post(url+'/visit').send({}).expect(404)
  process.env.MARKET_VISITS_ENABLED='true'
  const {listing,version,countViews}=(await read().expect('Cache-Control','no-store').expect(200)).body
  assert.deepEqual(listing,draft)
  assert.equal((await get().expect(200)).body.selectionVersion,undefined)
  process.env.LOCAL_SELECTION_WORKSPACES=other.id
  assert.equal((await read().expect(200)).body.selectionVersion,undefined)
  process.env.LOCAL_SELECTION_WORKSPACES=workspace.id
  assert.equal((await get().expect(200)).body.selectionVersion,version)
  assert.equal((await read().expect(200)).body.selectionVersion,version)
  process.env.LOCAL_SELECTION_WORKSPACES=''
  const buyer={id:randomUUID(),version,basket:[{index:1,quantity:2}],phone:'+919000000001',name:'Buyer',consent:true}
  assert.equal(countViews,true)
  const {SiteVisit,totals}=await import('../src/routes/siteStats.js')
  const {shopResults}=await import('../src/services/shopResults.js')
  const scope={workspaceId:workspace._id,businessId:shop._id}
  await SiteVisit.init()
  const view={id:buyer.id,version,channel:'qr'}
  const visit=body=>request(api).post(url+'/visit').send(body)
  await visit({...view,phone:buyer.phone}).expect(400)
  await visit({...view,version:version+1}).expect(409)
  await Promise.all([visit(view).expect(204),visit(view).expect(204)])
  const send=body=>request(api).post(url+'/enquiries').send(body)
  await send({...buyer,consent:false}).expect(400)
  await send({...buyer,workspaceId:other.id}).expect(400)
  await Promise.all([send(buyer).expect(201),send(buyer).expect(201)])
  const summary=await shopResults(scope,false,7)
  assert.deepEqual([summary.visits,summary.enquiries,summary.views],[1,1,{site:0,store:1,qr:1}])
  assert.equal(await SiteVisit.countDocuments({...scope,converted:true}),1)
  assert.equal((await totals(scope,7)).visits,0)
  assert.equal((await shopResults({...scope,workspaceId:other._id},false,7)).visits,0)
  const leads=await Lead.find({}).lean()
  assert.equal(leads.length,1)
  assert.equal(String(leads[0].workspaceId),workspace.id)
  assert.match(leads[0].notes,/2 × Coffee/)
  await send({...buyer,id:randomUUID()}).expect(201)
  assert.deepEqual((await shopResults(scope,false,7)).views,{site:0,store:2,qr:1})
  console.log('PASS store and QR counts, duplicate view/enquiry, fallback, tenant and hosted site isolation')
  const update=values=>Workspace.updateOne({_id:workspace._id},{$set:values})
  await update({trialEndsAt:new Date(0)})
  await read().expect(404)
  await put({action:'save',revision:2,draft}).expect(402)
  await update({plan:'starter',billingMode:'manual',paidEndsAt:new Date(Date.now()+3600000)})
  await put({action:'save',revision:2,draft:larger}).expect(200)
  assert.deepEqual((await read().expect(200)).body.listing,draft)
  await put({action:'share',revision:3,approved:true}).expect(200)
  await send(buyer).expect(409)
  await update({plan:'trial',trialEndsAt:new Date(Date.now()+3600000)})
  await read().expect(404)
  assert.equal((await get().expect(200)).body.draft.items.length,6)
  await put({action:'hide',revision:4}).expect(200)
  await put({action:'save',revision:5,draft}).expect(200)
  const next=(await put({action:'share',revision:6,approved:true}).expect(200)).body
  assert.notEqual(next.slug,slug)
  await read().expect(404)
  process.env.LOCAL_MARKET_ENABLED='false'
  await get().expect(404)
  await request(api).get('/api/presence/market/'+next.slug).expect(404)
  assert.equal(await mongoose.model('Presence').countDocuments(),0)
  // A forged UI request cannot grant an upgraded website. Payment is not touched.
  const site=(revision,finish)=>request(api).put(base).set('Authorization',auth).send({
    action:'draft',revision,profile:{name:'Cafe',location:'Agra',about:'Tea and coffee',hours:'',whatsapp:'',
      industry:'food',theme:'Forest',studioDesign:'Modern',studioLanguage:'hi',catalogue:['Tea'],website:{
        enabled:true,finish,design:'Modern',headline:'',tagline:'',cta:'',aboutTitle:'',gallery:false,services:[],faq:[]}}})
  await update({plan:'growth'})
  await site(0,'signature').expect(402)
  await update({plan:'agency'})
  await site(0,'showcase').expect(402)
  await site(0,'signature').expect(201)
  await update({plan:'enterprise'})
  await site(1,'showcase').expect(200)
  await update({plan:'starter'})
  await site(2,'showcase').expect(402)
  const profile=(await request(api).get(base).set('Authorization',auth).expect(200)).body
  assert.equal(profile.draft.website.finish,'showcase')
  assert.equal(profile.live,undefined)
  assert.deepEqual(profile.studio.finishes,['classic'])
  await site(2,undefined).expect(200)
  console.log('PASS premium design enforcement and preserved private draft across plan changes')
  console.log('PASS tenant isolation, owner approval race, duplicate enquiries, limits, upgrade, expiry, downgrade, link rotation, rollback')
}finally{
  assert.equal(mongoose.connection.name,db)
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}
