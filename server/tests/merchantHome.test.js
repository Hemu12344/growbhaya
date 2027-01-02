import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalogueStatus,merchantHomeEnabled} from '../src/services/merchantHome.js'

const workspace={status:'active',plan:'trial',trialEndsAt:new Date(Date.now()+3600000),owner:'owner',guidedStart:'local'}
const items=[{name:'Cups',price:null}]
const draft={items}
const live={items}
const slug='9'.repeat(32)
test('only approved listings in an active plan expose a store link',()=>{
  const initial=catalogueStatus(null,workspace,'Cups, Cups aur Bowls')
  assert.equal(initial.status,'new')
  assert.equal(initial.suggestedCount,2)
  assert.equal(initial.draftCount,0)
  const edited={...draft,name:'Do not leak'}
  assert.equal(catalogueStatus({draft,live,slug},workspace).status,'shared')
  const pending=catalogueStatus({live,draft:edited,slug},workspace)
  assert.equal(pending.status,'changes')
  assert.equal(pending.slug,slug)
  assert.doesNotMatch(JSON.stringify(pending),/Cups|Do not leak/)
  for(const [result,status] of [
    [catalogueStatus({draft,slug},workspace),'draft'],
    [catalogueStatus({draft,live,slug:'invalid'},workspace),'draft'],
    [catalogueStatus({draft,live:{items:Array(6).fill({})},slug},workspace),'over'],
    [catalogueStatus({draft,live,slug},{...workspace,status:'inactive'}),'expired'],
  ]){
    assert.equal(result.status,status)
    assert.equal(result.slug,undefined)
  }
})
test('merchant home requires an enrolled local workspace and its owner',t=>{
  const id='e'.repeat(24)
  const old=process.env.MERCHANT_HOME_WORKSPACES
  t.after(()=>{if(old===undefined)delete process.env.MERCHANT_HOME_WORKSPACES
    else process.env.MERCHANT_HOME_WORKSPACES=old})
  process.env.MERCHANT_HOME_WORKSPACES=id
  const req={workspaceId:id,workspace,dashboardAccess:{status:'locked'},workspaceRole:'owner',user:{_id:'owner'}}
  assert.ok(merchantHomeEnabled(req))
  for(const invalid of [{workspaceId:'f'.repeat(24)},{workspaceRole:'admin'},{user:{_id:'visitor'}},
    {dashboardAccess:null},{workspace:{...workspace,guidedStart:'web'}}]){
    assert.equal(merchantHomeEnabled({...req,...invalid}),false)
  }
})
