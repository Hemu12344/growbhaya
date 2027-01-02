import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'
import Business from '../src/models/Business.js'
import Workspace from '../src/models/workspace.js'
import PlatformAudit from '../src/models/PlatformAudit.js'
import {createToken} from '../src/controllers/auth.controller.js'

export async function checkStorage({api,workspace,other,verified,switched,staff,profile}){
 assert.equal(process.env.NODE_ENV,'test')
 assert.match(mongoose.connection.name,/^history_[a-f0-9]+$/)
 process.env.SHOP_HISTORY_WORKSPACES='*'
 process.env.SITE_STORAGE_WORKSPACES=workspace.id
 const create=async(w,name,token)=>{
  const b=await Business.create({workspaceId:w.id,localOffer:'Books',city:'Mathura',category:'Retail',name,isActive:true})
  const url='/api/presence/manage/'+b.id
  const h=url+'/history'
  const auth='Bearer '+token
  const write=(revision,p)=>request(api).put(url).set('Authorization',auth).send({action:'draft',revision,profile:p})
  const read=(path='',bearer=token)=>request(api).get(h+path).set('Authorization','Bearer '+bearer)
  const post=(path,revision,extra={},bearer=token)=>request(api).post(h+path).set('Authorization','Bearer '+bearer).send({revision,approved:true,...extra})
  return {id:b.id,write,read,post}
 }
 const a=await create(workspace,'One',verified)
 const b=await create(workspace,'Two',verified)
 const c=await create(other,'Three',switched)
 const jpeg='data:image/jpeg;base64,'+Buffer.from('ffd8ff'+'ab'.repeat(120)+'ffd9','hex').toString('base64')
 const page=(name,i)=>({...profile,name:name+' '+i,logo:jpeg,photos:[{src:jpeg,alt:'Sample'}]})
 const assets=mongoose.model('ShopVersionAsset')
 const versions=mongoose.model('ShopPageVersion')
 for(const [shop,name] of [[a,'One'],[b,'Two'],[c,'Three']]){
  await shop.write(0,page(name,1)).expect(201)
  await shop.write(1,page(name,2)).expect(200)
 }
 assert.equal((await c.read().expect(200)).body.storage,undefined)
 await c.post('/export',2).expect(404)
 process.env.SITE_STORAGE_WORKSPACES='*'
 await c.write(2,page('Three',3)).expect(200)
 assert.equal(await assets.countDocuments(),3)
 const admin=createToken(staff,workspace.id)
 await a.read('',admin).expect(403)
 await a.read('',switched).expect(404)
 await a.post('/export',2,{},admin).expect(403)
 await a.post('/export',2,{},switched).expect(404)
 await a.post('/export',2,{approved:false}).expect(400)
 await a.post('/export',2,{businessId:b.id}).expect(400)
 await a.post('/export',1).expect(409)
 const file=await a.post('/export?integrity=1',2).expect(200)
 assert.match(file.headers['cache-control'],/no-store/)
 assert.match(file.headers['content-disposition'],/attachment/)
 assert.deepEqual(file.body.profile,page('One',2))
 assert.deepEqual(Object.keys(file.body).sort(),['exportedAt','format','manifest','profile','revision','version'])
 const {format,version,revision,profile:copy,manifest}=file.body
 const bytes=Buffer.from(JSON.stringify({format,version,revision,profile:copy}))
 assert.equal(manifest.bytes,bytes.length)
 assert.equal(manifest.sha256,createHash('sha256').update(bytes).digest('hex'))
 const audit=await PlatformAudit.find({action:'local_website_export'}).lean()
 assert.equal(audit.length,1)
 assert.equal(audit[0].after.businessId.toString(),a.id)
 assert.ok(!JSON.stringify(audit).includes('data:image'))
 const first=(await a.read().expect(200)).body
 assert.equal(first.storage.limit,3)
 assert.equal(first.storage.count,1)
 assert.equal(first.storage.mediaCount,1)
 assert.equal(first.storage.mediaBytes,Buffer.byteLength(jpeg))
 assert.doesNotMatch(JSON.stringify(first),/mediaKeys|workspaceId|data:image|profile|Two|Three/)
 const original='/'+first.versions[0]._id
 for(const foreign of [b,c]){
  await foreign.read(original).expect(404)
  await foreign.post(original+'/restore',foreign===b?2:3).expect(409)
 }
 await a.write(2,page('One',2)).expect(200)
 assert.equal((await a.read()).body.storage.count,1)
 const race=await Promise.all([a.write(3,page('One',3)),a.write(3,page('One',4))])
 assert.deepEqual(race.map(x=>x.status).sort(),[200,409])
 assert.equal((await a.read()).body.storage.count,2)
 assert.equal(await assets.countDocuments({businessId:a.id}),1)
 assert.deepEqual((await a.read(original).expect(200)).body.profile,page('One',1))
 const restored=(await a.post(original+'/restore',4).expect(200)).body
 assert.deepEqual(restored.draft,page('One',1))
 assert.ok(!restored.live)
 const undo=(await a.read()).body.versions.find(x=>x.kind==='undo')
 await a.post('/'+undo._id+'/restore',5).expect(200)
 await a.write(6,page('One',7)).expect(200)
 await a.write(7,page('One',8)).expect(200)
 assert.equal((await a.read()).body.storage.count,3)
 await a.read(original).expect(404)
 assert.equal(await versions.countDocuments({kind:'draft',businessId:a.id}),3)
 assert.equal(await assets.countDocuments({businessId:b.id}),1)
 await Workspace.updateOne({_id:workspace.id},{$set:{plan:'growth',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}})
 await a.write(8,page('One',9)).expect(200)
 assert.equal((await a.read()).body.storage.limit,10)
 await Workspace.updateOne({_id:workspace.id},{$set:{plan:'trial'}})
 await a.write(9,page('One',10)).expect(200)
 const paused=(await a.read()).body
 assert.equal(paused.storage.paused,true)
 assert.equal(paused.storage.count,4)
 const recent='/'+paused.versions[0]._id
 const twin='/'+(await b.read()).body.versions[0]._id
 // Even identical bytes in a different tenant cannot repair missing assets.
 await assets.deleteMany({businessId:a.id})
 await a.read(recent).expect(409)
 await a.post(recent+'/restore',10).expect(409)
 assert.deepEqual((await b.read(twin).expect(200)).body.profile,page('Two',1))
 const another='data:image/jpeg;base64,'+Buffer.from('ffd8ff'+'cd'.repeat(120)+'ffd9','hex').toString('base64')
 const second={...page('Two',3),logo:another,photos:[]}
 await b.write(2,second).expect(200)
 await b.write(3,{...second,name:'Two 4'}).expect(200)
 assert.equal(await assets.countDocuments({businessId:b.id}),2)
 assert.deepEqual((await b.read(twin).expect(200)).body.profile,page('Two',1))
 await b.write(4,{...second,name:'Two 5'}).expect(200)
 await b.write(5,{...second,name:'Two 6'}).expect(200)
 assert.equal(await assets.countDocuments({businessId:b.id}),1)
 assert.equal(await assets.countDocuments({businessId:c.id}),1)
 const current='/'+(await b.read()).body.versions[0]._id
 assert.equal((await b.read(current).expect(200)).body.profile.logo,another)
 process.env.SITE_STORAGE_WORKSPACES=''
 await a.read(recent).expect(404)
 await b.read(current).expect(404)
 assert.equal((await a.read()).body.storage,undefined)
 console.log('PASS: same owner, two workspaces and three sites, private export, scoped deduplication, retention, race, undo and missing media')
}
