// Only called by the disposable release fixture.
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import request from 'supertest'
import Audit from '../src/models/PlatformAudit.js'
import {createToken} from '../src/controllers/auth.controller.js'
import Workspace from '../src/models/workspace.js'
import User from '../src/models/user.js'

export async function testObservations(api,sessions,operator,staff){
  assert.equal(process.env.NODE_ENV,'test')
  assert.match(mongoose.connection.name,/^verify_/)
  const path='/api/platform/pilot'
  const get=token=>request(api).get(path).set('Authorization','Bearer '+token)
  const put=(body,token=sessions.owner)=>request(api).put(path).set('Authorization','Bearer '+token).send(body)
  process.env.PILOT_OBSERVATIONS_MODE=''
  await get(sessions.owner).expect(404)
  process.env.PILOT_OBSERVATIONS_MODE='rehearsal'
  await get(sessions.web).expect(403)
  const {workspace,revision,mode}= (await get(sessions.owner).expect('Cache-Control','no-store').expect(200)).body
  assert.equal(workspace,staff.id)
  const result={language:'Hinglish',device:'Android',minutes:8,baseline:16,guided:6,
    incident:false,assisted:false,tasks:[true,true,true,true]}
  const input={workspace,revision,mode,slot:'shop1',version:0,result,consent:true}
  await put(input,sessions.web).expect(403)
  await put({...input,mode:'field'}).expect(409)
  await put({...input,revision:'0'.repeat(40)}).expect(409)
  await put({...input,contact:'not accepted'}).expect(400)
  await put({...input,consent:false}).expect(400)
  await put(input).expect(200)
  await put(input).expect(200)
  const audit={workspace:staff._id,action:'pilot_observation'}
  assert.equal(await Audit.countDocuments(audit),1)
  const second=await Workspace.create({name:'Independent review'})
  await User.updateOne({_id:operator._id},{$push:{memberships:{workspace:second.id,role:'owner',status:'active'}}})
  const other=createToken(operator,second.id)
  await put(input,other).expect(409)
  assert.equal((await get(other).expect(200)).body.observed,0)
  const race=await Promise.all([7,9].map(minutes=>put({...input,version:1,result:{...result,minutes}})))
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  assert.equal(await Audit.countDocuments(audit),2)
  const previous=process.env.GITHUB_SHA
  try{
    process.env.GITHUB_SHA='1'.repeat(40)
    assert.equal((await get(sessions.owner).expect(200)).body.observed,0)
    await put(input).expect(409)
  }finally{process.env.GITHUB_SHA=previous}
  console.log('PASS: pilot role, strict payloads, retry, edit race, audit, workspace and release isolation')
}
