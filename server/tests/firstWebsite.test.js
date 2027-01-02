import test from 'node:test'
import assert from 'node:assert/strict'
import {activity,designReply,firstProvider,firstWebsiteAllowed,matchActivity} from '../src/services/firstWebsite.js'
import {businessConfirmation,confirmation} from '../src/services/simpleSetup.js'
const id='b'.repeat(24),owner='a'.repeat(24)
const workspace={_id:id,owner,guidedStart:'local',plan:'trial'}
const req={user:{_id:owner},workspace,workspaceId:id,dashboardAccess:{status:'locked'},workspaceRole:'owner'}
const work='खेतों का ड्रोन सर्वे और मिट्टी की जाँच'
const valid={family:'other',mark:'landscape',order:['Elegant','Modern','Editorial']}

test('only a new guided local owner is eligible, with a separate AI cost switch',()=>{
 const prior={...process.env}
 try{
  delete process.env.LOCAL_FIRST_WEBSITE
  assert.equal(firstWebsiteAllowed(req),false)
  process.env.LOCAL_FIRST_WEBSITE='true'
  process.env.LOCAL_STUDIO_ENABLED='true'
  assert.equal(firstWebsiteAllowed(req),true)
  for(const change of [{workspaceId:owner},{workspace:{...workspace,guidedStart:'web'}},{workspaceRole:'admin'},
    {user:{_id:id}},{dashboardAccess:null}]){
   assert.equal(firstWebsiteAllowed({...req,...change}),false)
  }
  Object.assign(process.env,{SIMPLE_SETUP_WORKSPACES:id,SIMPLE_BRIEF_PROVIDER:'openai',SIMPLE_BRIEF_MODEL:'sample',
   OPENAI_API_KEY:'synthetic',AI_SPEND_WORKSPACES:owner,AI_SPEND_POLICY:JSON.stringify({
    version:'fixture',plans:{trial:10},planTokens:{trial:10},providers:{openai:10},providerTokens:{openai:10},
    rates:{'openai/sample':{input:1,output:1,fixed:1}}})})
  assert.equal(firstProvider(req),undefined)
  process.env.AI_SPEND_WORKSPACES=id
  assert.equal(firstProvider(req),'openai')
  process.env.LOCAL_STUDIO_ENABLED='false'
  assert.equal(firstProvider(req),undefined)
 }finally{
  for(const k in process.env)if(!(k in prior))delete process.env[k]
  Object.assign(process.env,prior)
 }
})
test('the merchant keeps the original description and an explicit human decision is required',()=>{
 const body={approved:true,language:'hi',name:'धरती साथी',city:'जयपुर',offer:work,category:work,firstIndustry:'other',firstMark:'landscape',preferredDesign:'Modern'}
 assert.deepEqual(confirmation.parse(body),body)
 for(const overrides of [{approved:false},{firstIndustry:'injected'},{firstMark:'<svg>'},{publish:true}]){
  assert.equal(confirmation.safeParse({...body,...overrides}).success,false)
 }
 assert.equal(businessConfirmation.safeParse({...body,intent:'team',country:'India'}).success,false)
})
test('only bounded plain work text reaches a design provider',async()=>{
 for(const value of ['','x'.repeat(181),'phone १२३ ४५६ ७८९','www.invalid','test@example.invalid','<img>','token=bad','a\nb']){
  assert.equal(activity.safeParse(value).success,false)
  await assert.rejects(matchActivity({provider:'claude'},value,()=>assert.fail('called provider')),/invalid|too_|custom/i)
 }
 for(const other of [{order:['Modern','Modern','Elegant']},{order:['script']},{mark:'javascript:'},{publish:true},{name:'new owner'},{family:'__proto__'}]){
  assert.equal(designReply.safeParse({...valid,...other}).success,false)
 }
})
for(const provider of ['gemini','openai','claude','perplexity']){
 test(provider+' mock can only suggest an illustration and an order',async()=>{
  let calls=0
  const proposal=await matchActivity({provider,key:'test',model:'example'},work,async(url,opts)=>{
   calls++
   assert.equal(opts.redirect,'error')
   assert.ok(opts.body.includes(work)&&!opts.body.includes(owner)&&!opts.body.includes(id))
   const text=JSON.stringify(valid)
   return {ok:true,json:async()=>provider==='gemini'?{candidates:[{content:{parts:[{text}]}}]}:
    provider==='claude'?{content:[{type:'text',text}]}:{output:[{type:'message',content:[{type:'output_text',text}]}]}}
  })
  assert.equal(calls,1)
  assert.deepEqual(proposal,valid)
 })
}
