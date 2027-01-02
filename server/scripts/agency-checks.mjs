import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import {Lead} from '../src/routes/leads.js'
import Business from '../src/models/Business.js'
import User from '../src/models/user.js'
import Scan from '../src/models/Scan.js'
import Workspace from '../src/models/workspace.js'
import PlatformAudit from '../src/models/PlatformAudit.js'
import {createToken} from '../src/controllers/auth.controller.js'

export async function checkAgency({first,second,account,shop,branch,other,post,get,admin}){
  const path='tools/client-reports'
  const list=async days=>(await get(path+'?days='+days).expect('Cache-Control','no-store').expect(200)).body.items
  const read=async days=>(await list(days)).find(row=>row.id===shop.id)
  const scope={workspaceId:first._id,businessId:shop._id}
  const day=86400000
  const at=n=>new Date(Date.now()-n*day)
  await get(path+'?days=7').expect(404)
  process.env.AGENCY_REVIEW_WORKSPACES=first.id
  await get(path+'?days=8').expect(400)
  const viewer=await account(second)
  const client=createToken(viewer,second.id)
  const manager=createToken(await account(first,'agency_manager'),first.id)
  await get(path+'?days=7',client).expect(404)
  await get(path+'?days=7',manager).expect(200)
  await get(path+'?days=7',createToken(await account(first,'client_viewer'),first.id)).expect(403)
  const answer={provider:'openai',status:'completed',rawResponse:'Private answer',prompt:'Private query',
    geoAnalysis:{mentionStatus:'mentioned'},evidenceType:'search_grounded'}
  const scan={...scope,completedAt:at(1),status:'completed',results:[answer]}
  await Scan.create([
    {...scan,results:[answer,{...answer,provider:'gemini',evidenceType:'ai_generated',geoAnalysis:{mentionStatus:'not_mentioned'}},
      {...answer,status:'failed'},{...answer,provider:'mock'},{...answer,geoAnalysis:{mentionStatus:'uncertain'}},
      {...answer,rawResponse:'  '},{...answer,evidenceType:'unknown'}]},
    {...scan,workspaceId:second._id},{...scan,status:'failed'},{...scan,completedAt:at(10)}])
  const lead={...scope,source:'Website',stage:'New',createdAt:at(34)}
  await Lead.create([lead,{...lead,source:'Offline'},{...lead,businessId:branch._id,createdAt:at(10)}])
  const week=await read(7)
  const month=await read(28)
  assert.deepEqual(week.snapshot.leads,{current:2,previous:1,won:1})
  assert.deepEqual(month.snapshot.leads,{current:3,previous:1,won:2})
  assert.equal(month.snapshot.visibility.answers,3)
  const {latest,providers,...sample}=week.snapshot.visibility
  assert.match(latest,/^\d{4}-\d{2}-\d{2}$/)
  assert.deepEqual(sample,{answers:2,hits:1,grounded:1})
  assert.deepEqual(providers.map(r=>[r.provider,r.hits,r.answers,r.grounded]),[['gemini',0,1,0],['openai',1,1,1]])
  assert.equal((await list(7)).find(r=>r.id===branch.id).snapshot.visibility,null)
  const decide=(action,row,extra={},token,days=7,id=shop.id)=>post(path+'/'+id+'?days='+days,
    {action,digest:row.digest,revision:row.revision,approved:true,...extra},token)
  const mail={email:viewer.email.toUpperCase()}
  await decide('approve',week,{},undefined,28).expect(409)
  await decide('approve',week,{},undefined,7,branch.id).expect(409)
  await decide('share',week,mail).expect(409)
  await decide('approve',week).expect(200)
  const approved=await read(7)
  assert.ok(approved.ready)
  assert.equal((await read(28)).ready,false)
  await decide('share',approved,mail,admin).expect(403)
  await decide('share',approved,{email:'bad'}).expect(400)
  await decide('share',approved,{...mail,approved:false}).expect(400)
  const create=async row=>(await decide('share',row,mail).expect(200)).body.key
  const open=(key,token=client)=>post('reports/shared',{key},token)
  const key=await create(approved)
  await decide('share',approved,mail).expect(409)
  await open(key,admin).expect(404)
  const received=(await open(key).expect('Cache-Control','no-store').expect(200)).body
  assert.deepEqual(received.report,week.snapshot)
  for(const hidden of [first.id,shop.id,other.name,branch.name,viewer.email,'Private query','Private name','Private answer',key]){
    assert.ok(!JSON.stringify(received).includes(hidden))
  }
  const Report=mongoose.model('ClientSignoff')
  const {actor}=await Report.findOne(scope)
  await User.updateOne({_id:actor},{$set:{status:'suspended'}})
  await open(key).expect(404)
  await User.updateOne({_id:actor},{$set:{status:'active'}})
  const logged=JSON.stringify([await Report.findOne(scope).lean(),await PlatformAudit.find({workspace:first._id}).lean()])
  for(const hidden of [key,viewer.email,mail.email])assert.ok(!logged.includes(hidden))
  const rotated=await create(await read(7))
  await open(key).expect(404)
  await open(rotated).expect(200)
  await Workspace.updateOne({_id:first._id},{$set:{plan:'growth'}})
  await open(rotated).expect(404)
  await Workspace.updateOne({_id:first._id},{$set:{plan:'agency'}})
  await Business.updateOne({_id:shop._id},{$set:{isActive:false}})
  await open(rotated).expect(404)
  await Business.updateOne({_id:shop._id},{$set:{isActive:true}})
  process.env.AGENCY_REVIEW_WORKSPACES=''
  await open(rotated).expect(404)
  process.env.AGENCY_REVIEW_WORKSPACES=first.id
  await Report.updateOne(scope,{$set:{expires:at(1)}})
  await open(rotated).expect(404)
  const fresh=await create(await read(7))
  await Lead.create({...lead,createdAt:at(1)})
  await open(fresh).expect(404)
  const changed=await read(7)
  assert.equal(changed.ready,false)
  assert.equal(changed.signed,true)
  await decide('withdraw',changed).expect(200)
  assert.equal((await Report.findOne(scope)).proof,undefined)
  await decide('approve',await read(28),{},undefined,28).expect(200)
  const released=await read(28)
  const link=(await decide('share',released,mail,undefined,28).expect(200)).body.key
  assert.deepEqual((await open(link).expect(200)).body.report,released.snapshot)
  const shared=await read(28)
  await decide('revoke',shared,{},admin,28).expect(403)
  await decide('revoke',shared,{},undefined,7).expect(409)
  await decide('revoke',shared,{},undefined,28).expect(200)
  await decide('revoke',shared,{},undefined,28).expect(409)
  await open(link).expect(404)
  assert.equal((await read(28)).ready,true)
  assert.equal(await PlatformAudit.countDocuments({workspace:first._id,action:'client_report_revoke'}),1)
  await decide('withdraw',await read(28),{},undefined,28).expect(200)
  assert.equal((await Report.findOne(scope)).state,'withdrawn')
  assert.equal(await PlatformAudit.countDocuments({workspace:first._id,action:'client_report_view'}),3)
  assert.equal((await get(path,client)).body.items.length,0)
  console.log('PASS: 7/28 day portfolios, AI coverage, external verified recipient, rotation, expiry, drift, plan, flags and withdrawal')
}
