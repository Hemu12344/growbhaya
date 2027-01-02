import test from 'node:test'
import assert from 'node:assert/strict'
import {designRequest,designAccess,propose} from '../src/services/actionDesign.js'
import {presentations,presentationEnabled} from '../src/services/presentation.js'
import {listing} from '../src/services/localMarket.js'

const id='b'.repeat(24),owner='a'.repeat(24)
const work='I restore rare musical instruments'
const config={provider:'openai',key:'test',model:'example'}
const choices=[
 {design:'Modern',grid:'feature',tone:'night',intent:'estimate',first:'Gallery',frame:'soft',invitation:'Ask about restoration'},
 {design:'Editorial',grid:'tiles',tone:'sand',intent:'visit',first:'Booking',frame:'round'},
 {design:'Elegant',grid:'list',tone:'pine',intent:'dates',first:'About',frame:'cut'}
]
const body={channel:'website',consent:true,language:'en',provider:config.provider,work}
test('workspace feature requires exact opt-ins, guided local owner and dashboard access',()=>{
 const env={NODE_ENV:'production',SIMPLE_SETUP_WORKSPACES:id,LOCAL_ACTION_DESIGN_WORKSPACES:id}
 assert.ok(presentationEnabled(id,env))
 for(const change of [{LOCAL_ACTION_DESIGN_WORKSPACES:'*'},{SIMPLE_SETUP_WORKSPACES:''},{LOCAL_STUDIO_ENABLED:'false'}]){
  assert.equal(presentationEnabled(id,{...env,...change}),false)
 }
 const req={workspaceId:id,workspaceRole:'owner',workspace:{owner,_id:id,guidedStart:'local'},user:{_id:owner},dashboardAccess:{}}
 const saved={...process.env}
 try{
  Object.assign(process.env,env,{LOCAL_FIRST_WEBSITE:'true'})
  assert.ok(designAccess(req))
  for(const change of [{workspaceRole:'member'},{workspaceId:owner},{user:{_id:id}},
   {workspace:{...req.workspace,guidedStart:'team'}},{dashboardAccess:null}])assert.ok(!designAccess({...req,...change}))
 }finally{
  for(const key in process.env)if(!(key in saved))delete process.env[key]
  Object.assign(process.env,saved)
 }
})
test('design edits bind to the persisted activity and never accept mixed sources or sensitive prompts',()=>{
 const {work:activity,...edit}=body
 assert.equal(activity,work)
 assert.ok(designRequest.safeParse({...edit,businessId:id,current:choices[0],change:'Put rates first'}).success)
 assert.ok(designRequest.safeParse({...body,channel:'store',language:'hinglish'}).success)
 for(const change of [{consent:false},{businessId:id},{workspaceId:id},{change:'<svg>'},{work:'otp required'},{change:'Aadhaar verification'},
   {change:'१२३ ४५६ ७८९ hello'},{work:'email@example.invalid'},{current:{...choices[0],publish:true}}]){
  assert.ok(!designRequest.safeParse({...body,...change}).success)
 }
})
test('unsafe or duplicate proposals and changes to checkout or availability fail validation',()=>{
 const store={name:'Repairs',city:'Agra',language:'en',items:[{name:'Violin',price:null}]}
 for(const change of [{invitation:'<b>bad</b>'},{invitation:'Send OTP'},{invitation:'https://example.invalid'},
   {invitation:'Pay 500'},{price:1},{frame:'javascript:'},{commerce:{mode:'online'}},{booking:true},{tone:'unknown'}]){
  const presentation={...choices[0],...change}
  assert.ok(!presentations.safeParse({choices:[presentation,...choices.slice(1)]}).success)
  assert.ok(!listing.safeParse({...store,presentation}).success)
 }
 for(const changes of [{grid:'tiles'},{design:'Editorial'}]){
  assert.ok(!presentations.safeParse({choices:[{...choices[0],...changes},...choices.slice(1)]}).success)
 }
 assert.ok(listing.safeParse({...store,presentation:choices[0]}).success)
})
for(const provider of ['gemini','openai','claude','perplexity']){
 test(provider+' adapter accepts a bounded design response without network access',async()=>{
  const change='Put examples of restoration first'
  let calls=0
  const result=await propose({...config,provider},{work,change,language:'en',channel:'website',current:choices[0]},async(url,opts)=>{
   calls++
   assert.equal(opts.redirect,'error')
   assert.ok(opts.body.includes(work)&&opts.body.includes(change)&&!opts.body.includes(id))
   const text=JSON.stringify({choices})
   return {ok:true,json:async()=>provider==='gemini'?{candidates:[{content:{parts:[{text}]}}]}:
    provider==='claude'?{content:[{type:'text',text}]}:{output:[{type:'message',content:[{type:'output_text',text}]}]}}
  })
  assert.equal(calls,1)
  assert.deepEqual(result,{choices})
 })
}
