import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import {activateTrial,newTerms} from '../src/services/verifiedTrial.js'
import Workspace from '../src/models/workspace.js'
import {getPlanStatus} from '../src/config/entitlements.js'
import {extendExistingTrials} from '../src/services/trialExtension.js'
assert.equal(process.env.NODE_ENV,'test')
const id=()=>new mongoose.Types.ObjectId()
await mongoose.connect('mongodb://127.0.0.1:27017/v2_trial_'+id()+'?replicaSet=rs0')
try{
 const user={_id:id(),emailVerified:false},start=new Date('2027-01-02T18:04:10Z')
 const terms=newTerms({VERIFIED_TRIAL_V2:'true'})
 const w=await Workspace.create({...terms,owner:user._id,name:'Trial test'})
 assert.equal((await activateTrial(w,user,'owner')).trialStartsAt,null)
 user.emailVerified=true
 const old=await Workspace.create({name:'Legacy'})
 assert.equal((await activateTrial(w,user,'admin')).trialStartsAt,null)
 const activated=await Promise.all([1,2,3].map(()=>activateTrial(w,user,'owner',start)))
 for(const row of activated){
  assert.equal(row.trialEndsAt-start,14*86400000)
  assert.equal(getPlanStatus(row,new Date(row.trialEndsAt-1)).allowed,true)
  assert.equal(getPlanStatus(row,row.trialEndsAt).allowed,false)
 }
 const duplicate=await Workspace.create({...terms,owner:user._id,name:'Another'})
 await assert.rejects(activateTrial(duplicate,user,'owner'),{code:11000})
 assert.equal((await Workspace.findById(duplicate)).trialStartsAt,null)
 await extendExistingTrials(Workspace)
 assert.equal((await Workspace.findById(w)).trialEndsAt-start,14*86400000)
 assert.ok((await Workspace.findById(old)).trialEndsAt-old.trialStartsAt>=30*86400000)
 console.log('PASS verified activation, expiry, concurrent requests, legacy duration, one grant per owner')
}finally{await mongoose.connection.dropDatabase();await mongoose.disconnect()}
