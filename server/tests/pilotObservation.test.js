import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evaluateObservation,observation,pilotContext,pilotReport} from '../src/services/pilotObservation.js'

const workspace='a'.repeat(24)
const env={NODE_ENV:'test',GITHUB_SHA:'b'.repeat(40),PILOT_OBSERVATIONS_MODE:'rehearsal'}
const scope=pilotContext(workspace,env)
const base={minutes:10,assisted:false,incident:false,language:'Hindi',device:'Android',tasks:Array(4).fill(true)}
const local={...base,baseline:10,guided:5}
const row={...scope,version:0,slot:'shop1',consent:true,result:local}
test('pilot observations require opt-in and a known build, production is always closed',()=>{
  assert.equal(scope.mode,'rehearsal')
  for(const override of [{NODE_ENV:'production'},{PILOT_OBSERVATIONS_MODE:'field'},{PILOT_OBSERVATIONS_MODE:''},
    {GITHUB_SHA:'unknown'},{NODE_ENV:'staging'},{NODE_ENV:'development'}])
    assert.equal(pilotContext(workspace,{...env,...override}),null)
})
test('only predefined slots, measurements and checklists are accepted',()=>{
  for(const change of [{consent:false},{phone:'not allowed'},{slot:'new'},{result:{...local,notes:'private'}},
    {result:{...local,tasks:[true]}},{result:{...local,minutes:0}},{result:base},{slot:'site1'}]){
    assert.equal(observation.safeParse({...row,...change}).success,false)
  }
  assert.ok(observation.safeParse(row).success)
  assert.ok(observation.safeParse({...row,slot:'agency1',result:{...base,tasks:Array(5).fill(true)}}).success)
})
test('evaluate independent task outcomes and time without averaging away failures',()=>{
  assert.deepEqual(evaluateObservation('shop1',local),[])
  assert.equal(evaluateObservation('own',{...local,minutes:11,assisted:true,guided:6}).length,3)
  assert.equal(evaluateObservation('site1',{...base,minutes:5,tasks:[true,false,false,true]}).length,2)
  assert.equal(evaluateObservation('site2',{...base,minutes:6}).length,1)
  const data=pilotReport(scope,[{slot:'own',version:1,result:local},{slot:'shop1',version:2,result:local,incidentRecorded:true}])
  assert.equal(data.incidents,1)
  assert.equal(data.observed,2)
  assert.equal(data.passed,1)
  assert.equal(data.records.length,7)
})
