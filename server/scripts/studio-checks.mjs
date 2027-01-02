import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import {createToken} from '../src/controllers/auth.controller.js'
import {runDueReview} from '../src/services/agencyStudio.js'
import {weekKey} from '../src/services/monitoringPolicy.js'
import Routine from '../src/models/AgencyRoutine.js'
import Workspace from '../src/models/workspace.js'
import Scan from '../src/models/Scan.js'
import Competitor from '../src/models/competitor.js'
import Recommendation from '../src/models/recommendation.js'
import Usage from '../src/models/GrowthMonitorUsage.js'
import User from '../src/models/user.js'
import Audit from '../src/models/PlatformAudit.js'

export async function checkStudio({first,second,account,branch,post,get,admin}){
  const businessId=branch._id
  const scope={workspaceId:first._id,businessId}
  const day=n=>new Date(Date.now()-n*86400000)
  const worker=await account(first,'agency_manager')
  const outsider=await account(second,'admin')
  const token=createToken(worker,first.id)
  const other=createToken(outsider,second.id)
  const path='tools/client-reports'
  const save=(body,actor)=>post('tools/client-studio/'+branch.id,body,actor)
  const load=async actor=>(await get(path+'?days=7&focus='+branch.id,actor).expect(200)).body
  const data=async actor=>(await load(actor)).studio
  const submit=(action,view,actor,extra={})=>{
    const row=view.items.find(r=>r.id===branch.id)
    return post(path+'/'+branch.id+'?days=7&prepared=1',{action,revision:row.revision,
      digest:view.studio.draft.digest,approved:true,...extra},actor)
  }
  const input={action:'prepare',approved:true,revision:0,repeat:true,days:7,reviewer:worker.id,
    theme:'wine',name:'River Studio',useLogo:false}
  await save(input).expect(404)
  assert.equal(await data(),undefined)
  process.env.AGENCY_STUDIO_WORKSPACES=first.id
  await save(input,admin).expect(403)
  await save(input,other).expect(404)
  await save({...input,approved:false}).expect(400)
  await save({...input,reviewer:outsider.id}).expect(400)
  await save({...input,useLogo:true}).expect(400)
  const sample=(n,text)=>({...scope,status:'completed',completedAt:day(n),createdAt:day(n+1),
    results:[1,2,3].map(id=>({provider:'gemini',model:'stable',status:'completed',prompt:'Private question '+id,
      rawResponse:text,evidenceType:'ai_generated',geoAnalysis:{mentionStatus:n===1?'mentioned':'not_mentioned'}}))})
  await Scan.create([sample(10,'Only an example'),sample(1,'Indigo Works and Unapproved Company')])
  await Competitor.create(['Indigo Works','Unapproved Company'].map((name,n)=>({...scope,name,
    normalizedName:name.toLowerCase(),status:n?'pending':'approved'})))
  await Recommendation.create({...scope,category:'content',status:'completed',title:'Internal title',
    fingerprint:'studio-test',description:'Private memo',completedAt:day(1)})
  assert.equal((await get('auth/me',token)).body.data.workspace.desk.team,true)
  const race=await Promise.all([save(input),save(input)])
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  const firstView=await load()
  const info=firstView.studio
  assert.equal(info.used,1)
  assert.equal(info.draft.snapshot.agency,'River Studio')
  assert.deepEqual(info.draft.snapshot.work,[{category:'content',count:1}])
  assert.deepEqual(info.evidence.rivals,[{name:'Indigo Works',before:0,after:3}])
  assert.equal(info.draft.snapshot.benchmark.afterMentions,3)
  assert.equal(info.draft.snapshot.benchmark.beforeMentions,0)
  const assigned=await data(token)
  assert.deepEqual(assigned.pending,[branch.id])
  assert.deepEqual(assigned.options,[])
  assert.equal(assigned.mine,true)
  await submit('approve',firstView).expect(409)
  const check={action:'check',approved:true,revision:info.revision,digest:info.draft.digest}
  await save(check,admin).expect(403)
  await save(check,token).expect(200)
  await save(check,token).expect(409)
  await User.updateOne({_id:worker._id},{$set:{status:'suspended'}})
  await submit('approve',firstView).expect(409)
  await User.updateOne({_id:worker._id},{$set:{status:'active'}})
  await submit('approve',firstView).expect(200)
  const approved=await load()
  assert.equal(approved.studio.draft.ready,true)
  const downloaded=(await submit('export',approved,admin).expect(200)).body.report
  assert.deepEqual(downloaded,info.draft.snapshot)
  for(const secret of ['Internal title','Indigo Works','Private question',worker.id,first.id,worker.email])
    assert.ok(!JSON.stringify(downloaded).includes(secret))
  const {key}=(await submit('share',approved,undefined,{email:outsider.email}).expect(200)).body
  const open=()=>post('reports/shared',{key},other)
  assert.deepEqual((await open().expect(200)).body.report,downloaded)
  const due=()=>Routine.updateOne(scope,{$set:{nextAt:day(1)}})
  await due()
  process.env.GROVAYA_MONITORING_DISABLED='true'
  assert.equal(await runDueReview(),undefined)
  process.env.GROVAYA_MONITORING_DISABLED='false'
  const concurrent=await Promise.all([runDueReview(),runDueReview()])
  assert.equal(concurrent.filter(v=>v==='prepared').length,1)
  const after=await data()
  assert.equal(after.used,2)
  assert.equal(after.checkedAt,null)
  assert.ok(Date.parse(after.nextAt)>Date.now())
  assert.equal(await Audit.countDocuments({workspace:first._id,action:'agency_draft_scheduled_prepared'}),1)
  await open().expect(200)
  await due()
  const usage={workspaceId:first._id,week:weekKey()}
  await Usage.updateOne(usage,{$set:{report:50}})
  assert.equal(await runDueReview(),'limit')
  assert.equal((await data()).used,50)
  await save({...input,revision:(await data()).revision}).expect(429)
  await Usage.updateOne(usage,{$set:{report:2}})
  await due()
  await Workspace.updateOne({_id:first._id},{$set:{plan:'growth'}})
  assert.equal(await runDueReview(),'unavailable')
  assert.equal((await Routine.findOne(scope)).enabled,false)
  await Workspace.updateOne({_id:first._id},{$set:{plan:'agency'}})
  await save({...input,days:28,reviewer:null,revision:(await data()).revision}).expect(200)
  const long=await data()
  assert.equal(long.draft.snapshot.days,28)
  await save({action:'pause',revision:long.revision,approved:true}).expect(200)
  assert.equal((await data()).enabled,false)
  assert.equal((await data()).nextAt,null)
  process.env.AGENCY_STUDIO_WORKSPACES=''
  await open().expect(404)
  assert.equal(await mongoose.model('ClientSignoff').countDocuments({...scope,state:'ready'}),1)
  console.log('PASS: matched rivals, scoped assignments, evidence redaction, branded receipt, 7/28 day drafts, racing schedulers, usage ceiling, downgrade and pause')
}
