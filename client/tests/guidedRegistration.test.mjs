import test from 'node:test'
import assert from 'node:assert/strict'
import {draftKey} from '../src/simple/draft.mjs'
import {resumeRegistration,readPreview,keepPreview,clearPreview} from '../src/simple/shopHandoff.mjs'
import {codeInput,listenForCode} from '../src/simple/otp.mjs'

const user={id:'a'.repeat(24)}
const workspace={id:'b'.repeat(24),guidedStart:'local'}
const key=draftKey(user.id,workspace.id)
const preview={name:'आशा',city:'Agra',offer:'Coffee',category:'Cafe',language:'hi',siteChoices:['gallery','orders','publish'],
  preferredDesign:'Elegant',password:'never-save',ownerApproved:true,token:'ignored',code:'ignore-me'}
function tab(){
  const map=new Map()
  return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map}
}
test('No guest handoff before successful enrollment in a new managed workspace',()=>{
  const t=tab()
  for(const payload of [null,{user},{user,workspace:{...workspace,guidedStart:'team'}},{user,workspace,created:false}]){
    assert.equal(keepPreview(t,payload,preview),false)
  }
  for(const offer of ['api_key=private','someone@example.org','contact 1234-5678','<b>shop</b>']){
    assert.equal(keepPreview(t,{user,workspace},{...preview,offer}),false)
  }
  assert.equal(t.map.size,0)
})
test('Handoff keeps design, strips credentials and approvals, expires and rejects other identities',()=>{
  const t=tab()
  const write=()=>assert.ok(keepPreview(t,{user,workspace},preview,10))
  write()
  const draft=readPreview(t,key,11)
  assert.equal(draft.step,'review')
  assert.equal(draft.preferredDesign,'Elegant')
  assert.deepEqual(draft.siteChoices,['gallery','orders'])
  assert.doesNotMatch([...t.map.values()][0],/password|never-save|token|ownerApproved|publish|ignore-me/)
  assert.equal(readPreview(t,key,1800010),null)
  write()
  assert.equal(readPreview(t,key+'x',11),null)
  assert.equal(readPreview(t,key,11),null)
  write()
  clearPreview(t)
  assert.equal(t.map.size,0)
})
test('One-time codes support leading zeros, Devanagari and keypad formatting without truncation',()=>{
  assert.equal(codeInput('००३-४५६'),'003456')
  assert.equal(codeInput('05 04 03'),'050403')
  for(const text of ['1234567','Code 123456','12345a',null])assert.equal(codeInput(text),'')
})
test('WebOTP requires a secure top-level tab, supports decline and ignores stale arrivals',async()=>{
  const browser={isSecureContext:true,OTPCredential:class {},navigator:{credentials:{}}}
  assert.equal(listenForCode(browser),null)
  browser.top=browser
  browser.navigator.credentials.get=async({otp,signal})=>{
    assert.deepEqual(otp.transport,['sms'])
    assert.equal(signal.aborted,false)
    return {code:'001234'}
  }
  assert.equal(await listenForCode(browser).code,'001234')
  const late=listenForCode(browser)
  late.stop()
  assert.equal(await late.code,'')
  browser.navigator.credentials.get=async()=>{throw new Error('Permission denied')}
  assert.equal(await listenForCode(browser).code,'')
  browser.isSecureContext=false
  assert.equal(listenForCode(browser),null)
})

test('first website resumes only this new owner’s reviewed details and never inherits approval',()=>{
 const t=tab()
 const author={...user,workspaceRole:'owner'}
 const first={...workspace,simpleSetup:{first:true,firstWebsite:true}}
 const write=()=>assert.ok(keepPreview(t,{user,workspace},preview,100))
 write()
 for(const w of [{...first,guidedStart:'web'},{...first,simpleSetup:{first:false}}]){
  assert.equal(resumeRegistration(t,author,w,110),null)
 }
 assert.equal(resumeRegistration(t,{...author,workspaceRole:'admin'},first,110),null)
 const result=resumeRegistration(t,author,first,110)
 assert.equal(result.step,'review')
 assert.equal(result.name,preview.name)
 assert.equal(result.preferredDesign,'Elegant')
 assert.deepEqual(result.siteChoices,['gallery','orders'])
 assert.equal(result.ownerApproved,undefined)
 assert.equal(resumeRegistration(t,author,{...first,id:'f'.repeat(24)},110),null)
 write()
 assert.equal(resumeRegistration(t,author,first,100+30*60*1000),null)
})

test('A reviewed channel survives signup without carrying an AI authorization',()=>{
  for(const channel of ['store','website','unknown']){
    const storage=tab()
    assert.ok(keepPreview(storage,{user,workspace},{...preview,channel,approval:{consent:true}},100))
    const result=readPreview(storage,key,110)
    assert.equal(result.channel,channel==='unknown'?undefined:channel)
    assert.equal(result.approval,undefined)
  }
})
