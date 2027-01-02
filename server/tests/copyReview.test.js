import test from 'node:test'
import assert from 'node:assert/strict'
import {withSpendWorkspace} from '../src/services/aiSpend.js'
import {reviewAvailable,reviewedSource,copyRequest,checkReviewedText} from '../src/services/copyReview.js'
const id='a'.repeat(24),owner='b'.repeat(24)
const config={provider:'gemini',model:'test'}
const workspace={_id:id,owner,guidedStart:'local',plan:'starter',status:'active',billingMode:'manual',paidEndsAt:new Date(Date.now()+86400000)}
const facts={name:'Asha Salon',category:'Salon',city:'Mathura',localOffer:'Haircuts, styling'}
const req={workspace,workspaceId:id,workspaceRole:'owner',user:{_id:owner},dashboardAccess:{status:'locked'},
 growthBusiness:{workspaceId:id,...facts,description:'private',products:['private'],photos:['private'],phone:'private'}}
const input={language:'Hindi',style:'Elegant',requirements:'आसान भाषा',review:{provider:'gemini',consent:true,facts}}

test('approval binds the owner, exact workspace, source facts, priced writer and spend context',()=>{
 const prior={...process.env}
 try{
  Object.assign(process.env,{SHOP_COPY_REVIEW_WORKSPACES:id,SIMPLE_SETUP_WORKSPACES:id,AI_SPEND_WORKSPACES:id,
    AI_SPEND_POLICY:JSON.stringify({version:'test',plans:{starter:20},planTokens:{starter:100},providers:{gemini:5},
      providerTokens:{gemini:50},rates:{'gemini/test':{input:1,output:1,fixed:1}}})})
  assert.equal(reviewAvailable(req,config),true)
  assert.equal(reviewedSource(req,config,input),null)
  withSpendWorkspace(owner,()=>assert.equal(reviewedSource(req,config,input),null))
  withSpendWorkspace(id,()=>{
   assert.deepEqual(reviewedSource(req,config,copyRequest.parse(input)),{name:facts.name,category:'Salon',city:'Mathura',description:'Haircuts, styling',services:['Haircuts','styling']})
   for(const change of [{workspaceRole:'admin'},{dashboardAccess:null},{workspaceId:owner},{user:{_id:id}},
      {growthBusiness:{...req.growthBusiness,workspaceId:owner}},{growthBusiness:{...req.growthBusiness,city:'Jaipur'}},
      {workspace:{...workspace,plan:'trial'}},{workspace:{...workspace,paidEndsAt:new Date(0)}}])
    assert.equal(reviewedSource({...req,...change},config,input),null)
   for(const change of [{requirements:'www.invalid'},{requirements:'a'.repeat(181)},{review:null},
      {review:{...input.review,provider:'openai'}}])
    assert.equal(reviewedSource(req,config,{...input,...change}),null)
   assert.equal(reviewedSource(req,{...config,model:'unpriced'},input),null)
   for(const key of ['AI_SPEND_WORKSPACES','SHOP_COPY_REVIEW_WORKSPACES','SIMPLE_SETUP_WORKSPACES']){
    process.env[key]=owner
    assert.equal(reviewedSource(req,config,input),null)
    process.env[key]=id
   }
  })
 }finally{
  for(const k in process.env)if(!(k in prior))delete process.env[k]
  Object.assign(process.env,prior)
 }
})
test('strict consent payload and plain copy across every section',()=>{
 for(const change of [{consent:false},{facts:{...facts,photos:[]}},{facts:{...facts,city:'test@example.invalid'}},
  {facts:{...facts,localOffer:'१२३४ + ५६७८'}},{publish:true}])
  assert.equal(copyRequest.safeParse({...input,review:{...input.review,...change}}).success,false)
 const draft={headline:'Asha',tagline:'Hello',aboutTitle:'Our salon',cta:'Talk to us'}
 assert.equal(checkReviewedText(draft),draft)
 for(const change of [{cta:'https://invalid'},{about:'<img>'},{services:[{description:'₹550'}]},
   {faq:[{question:'Phone?',answer:'1234 5678'}]}])assert.throws(()=>checkReviewedText({...draft,...change}))
})
