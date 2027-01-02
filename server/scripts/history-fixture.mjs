import {merchantChecks,contactChecks} from './merchant-v2.mjs'
// Disposable replica set and synthetic shops only. No payment or hosted provider.
import assert from 'node:assert/strict'
import {checkStorage} from './site-storage-fixture.mjs'
import {randomBytes} from 'node:crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import api from '../src/app.js'
import User from '../src/models/user.js'
import Workspace from '../src/models/workspace.js'
import PlatformAudit from '../src/models/PlatformAudit.js'
import {createToken} from '../src/controllers/auth.controller.js'

assert.equal(process.env.NODE_ENV,'test')
const key=()=>randomBytes(32).toString('hex')
Object.assign(process.env,{JWT_SECRET:key(),SIMPLE_SETUP_WORKSPACES:'*',SHOP_HISTORY_WORKSPACES:''})
const post=(url,body,token)=>request(api).post(url).set('Authorization','Bearer '+token).send(body)
const get=(url,token)=>request(api).get(url).set('Authorization','Bearer '+token)
await mongoose.connect('mongodb://127.0.0.1:27017/history_'+key().slice(0,16)+'?replicaSet=rs0',{serverSelectionTimeoutMS:15000})
try{
 const workspace=await Workspace.create({name:'Grocery'})
 const other=await Workspace.create({name:'Other shop'})
 const owner=await User.create({email:'owner@example.invalid',name:'Shop owner',password:key(),emailVerified:true,
   memberships:[workspace,other].map(w=>({workspace:w.id,role:'owner',status:'active'}))})
 const verified=createToken(owner,workspace.id)
 const switched=createToken(owner,other.id)
 const setup=async token=>(await post('/api/experience/simple/confirm',
   {name:'Test shop',city:'Mathura',offer:'Milk and bread',category:'Grocery',language:'hinglish',approved:true},token).expect(201)).body.businessId
 const businessId=await setup(verified)
 const otherBusinessId=await setup(switched)
 const manage='/api/presence/manage/'+businessId
 const shopWrite=(data,token=verified)=>request(api).put(manage).set('Authorization','Bearer '+token).send(data)
 const profile={name:'Sample shop',location:'Mathura',hours:'',about:'Synthetic sample',theme:'Plum',whatsapp:'',catalogue:['Mineral water']}
 const release={action:'publish',revision:1,profile,ownerApproved:true}
 const shopDraft=(await shopWrite({action:'draft',revision:0,profile}).expect(201)).body
 const staff=await User.create({email:'editor@example.invalid',name:'Test editor',password:key(),emailVerified:true,
  memberships:[{workspace:workspace.id,role:'admin',status:'active'}]})
 await shopWrite(release).expect(200)
 const historyPath=manage+'/history'
 await get(historyPath,verified).expect(404)
 process.env.SHOP_HISTORY_WORKSPACES=workspace.id
 await shopWrite({action:'unpublish',revision:2}).expect(200)
 await shopWrite(release).expect(409)
 await get('/api/presence/public/'+shopDraft.slug,verified).expect(404)
 {
   const versions=async()=> (await get(historyPath,verified).expect(200)).body.versions
   const [old]=await versions()
   assert.equal(old.kind,'public')
   assert.equal(old.profile,undefined)
   assert.ok(!JSON.stringify(old).includes('Synthetic sample'))
   const copy=historyPath+'/'+old._id
   assert.deepEqual((await get(copy,verified).expect(200)).body.profile,profile)
   await get(copy,createToken(staff,workspace.id)).expect(403)
   await get(copy,switched).expect(404)
   process.env.SHOP_HISTORY_WORKSPACES='*'
   const foreign=copy.replace(businessId,otherBusinessId)
   const otherManage='/api/presence/manage/'+otherBusinessId
   const otherWrite=data=>request(api).put(otherManage).set('Authorization','Bearer '+switched).send(data)
   await otherWrite({action:'draft',revision:0,profile}).expect(201)
   await otherWrite(release).expect(200)
   await otherWrite({action:'unpublish',revision:2}).expect(200)
   assert.equal((await get(otherManage+'/history',switched).expect(200)).body.versions.length,1)
   await get(foreign,switched).expect(404)
   await post(foreign+'/restore',{approved:true,revision:3},switched).expect(409)
   const changed={...profile,name:'Different shop name'}
   await shopWrite({action:'draft',revision:3,profile:changed}).expect(200)
   await shopWrite({...release,revision:4,profile:changed}).expect(200)
   const restore=(rev,extra={})=>post(copy+'/restore',{revision:rev,approved:true,...extra},verified)
   await restore(5,{approved:false}).expect(400)
   await restore(5,{profile}).expect(400)
   await restore(4).expect(409)
   const concurrent=await Promise.all([restore(5),restore(5)])
   assert.deepEqual(concurrent.map(x=>x.status).sort(),[200,409])
   const state=concurrent.find(x=>x.status===200).body
   assert.equal(state.draft.name,profile.name)
   assert.equal(state.live.name,changed.name)
   const undo=(await versions()).find(x=>x.kind==='undo')
   const reverse=()=>post(historyPath+'/'+undo._id+'/restore',{revision:6,approved:true},verified)
   assert.deepEqual((await reverse().expect(200)).body.draft,changed)
   await reverse().expect(409)
   await get(historyPath+'/'+undo._id,verified).expect(404)
   await restore(7).expect(200)
   await shopWrite({...release,revision:8,ownerApproved:false}).expect(400)
   await shopWrite({...release,revision:8}).expect(200)
   const visible=()=>get('/api/presence/public/'+shopDraft.slug,verified)
   assert.equal((await visible().expect(200)).body.name,profile.name)
   assert.equal(await PlatformAudit.countDocuments({action:'local_history_restore',workspace:workspace.id,actor:owner.id}),2)
   assert.equal(await PlatformAudit.countDocuments({action:'local_history_restore',workspace:other.id}),0)
   assert.equal(await PlatformAudit.countDocuments({action:'local_history_undo'}),1)
   for(let i=0;i<3;i++){
     const newer={...profile,name:'Edition '+i}
     await shopWrite({action:'draft',revision:9+2*i,profile:newer}).expect(200)
     await shopWrite({...release,revision:10+2*i,profile:newer}).expect(200)
   }
   assert.equal((await versions()).length,3)
   await get(copy,verified).expect(404)
   const recent=(await versions())[0]
   await mongoose.model('ShopPageVersion').updateOne({_id:recent._id},{$set:{expiresAt:new Date(0)}})
   await get(historyPath+'/'+recent._id,verified).expect(404)
   const premium={...profile,website:{enabled:true,design:'Modern',headline:'',tagline:'',cta:'',aboutTitle:'',gallery:false,services:[],faq:[]}}
   await Workspace.updateOne({_id:workspace._id},{$set:{plan:'growth',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}})
   await merchantChecks({workspaceId:workspace._id,businessId,manage,verified,switched,post,get,patch:(url,data)=>request(api).patch(url).set('Authorization','Bearer '+verified).send(data)})
   await contactChecks({businessId,verified,switched,post,get})
   await shopWrite({action:'draft',revision:15,profile:premium}).expect(200)
   await shopWrite({...release,revision:16,profile:premium}).expect(200)
   await shopWrite({action:'unpublish',revision:17}).expect(200)
   const paid=(await versions())[0]
   await Workspace.updateOne({_id:workspace._id},{$set:{plan:'trial'}})
   await post(historyPath+'/'+paid._id+'/restore',{revision:18,approved:true},verified).expect(402)
   assert.equal((await get(manage,verified).expect(200)).body.revision,18)
   process.env.SHOP_HISTORY_WORKSPACES=''
   await get(historyPath,verified).expect(404)
   await post(historyPath+'/'+paid._id+'/restore',{revision:18,approved:true},verified).expect(404)
   await visible().expect(404)
   console.log('PASS: owner history, retention, hidden content, revision race, private restore, undo and separate publication')
 }
 // A separate shop cohort has its own restore budget.
 const tenant=await Workspace.create({name:'Storage pilot'})
 owner.memberships.push({workspace:tenant.id,role:'owner',status:'active'})
 staff.memberships.push({workspace:tenant.id,role:'admin',status:'active'})
 await owner.save()
 await staff.save()
 const tenantToken=createToken(owner,tenant.id)
 await setup(tenantToken)
 await checkStorage({api,workspace:tenant,other,verified:tenantToken,switched,staff,profile})
}finally{
 await mongoose.connection.dropDatabase()
 await mongoose.disconnect()
}
