import test from 'node:test'
import assert from 'node:assert/strict'
import {auditMovement,comparableAudits} from '../src/services/auditMovement.js'

const fail=key=>({key,title:key,observation:'Missing '+key,status:'needs_attention',action:'Add '+key})
const pass=key=>({...fail(key),status:'passed',observation:'Present '+key})
const base={_id:'base',auditVersion:2,url:'https://example.org/',requestedUrl:'https://example.org/',auditedAt:new Date(1000),
 httpStatus:200,checks:[fail('canonical'),pass('title'),fail('description'),pass('robots'),pass('missing')]}
const next={...base,_id:'next',auditedAt:new Date(3000),elapsedMs:200,checks:[fail('canonical'),pass('description'),fail('h1'),fail('title'),pass('robots')]}
test('audit queue prioritizes regressions within severity, keeps fixes and missing coverage separate',()=>{
 const {checks,movement}=auditMovement(next,base)
 assert.deepEqual(checks.map(c=>c.key),['title','canonical','h1'])
 assert.equal(movement.matched,4)
 assert.deepEqual(Object.fromEntries(movement.rows.map(r=>[r.key,r.state])),
  {canonical:'remaining',title:'regressed',description:'fixed',robots:'passing',h1:'open',missing:'unmeasured'})
 assert.equal(movement.rows.find(c=>c.key==='title').before,'Present title')
 assert.equal(comparableAudits(base,next,new Date(2900)),false)
 assert.equal(comparableAudits(base,next,new Date(2000)),true)
})
test('bad responses, duplicate observations, overlaps, missing baselines and redirects cannot prove movement',()=>{
 assert.equal(auditMovement({...next,httpStatus:500},base),null)
 for(const patch of [{requestedUrl:'other'},{url:'other'},{elapsedMs:2000},{elapsedMs:null},{auditVersion:1}]){
  const {movement}=auditMovement({...next,...patch},base)
  assert.equal(movement.matched,0)
  assert.ok(movement.rows.every(r=>!r.before&&!['regressed','fixed','remaining'].includes(r.state)))
 }
 const result=auditMovement({...next,checks:[...next.checks,pass('title')]},base)
 assert.equal(result.movement.matched,3)
 assert.ok(!result.checks.some(c=>c.key==='title'))
 assert.equal(auditMovement(next).movement.matched,0)
 assert.equal(auditMovement({...next,checks:[pass('title')]},{...base,checks:[pass('title'),fail('title')]}).movement.matched,0)
})
