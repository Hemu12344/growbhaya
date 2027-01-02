import test from 'node:test'
import assert from 'node:assert/strict'
import {cataloguePreview,change,initialListing,marketPlan,hasMarket,enquiryNotes,enquiry} from '../src/services/localMarket.js'
import {designAccess,premiumError} from '../src/services/premiumWebsite.js'
import {rehearsalAvailable} from '../src/services/managedVerification.js'
const workspace={status:'active',guidedStart:'local',plan:'trial',trialEndsAt:new Date('2027-02-01')}
const now=new Date('2027-01-15')
const draft=initialListing({name:'Chai',city:'Agra',localOffer:'चाय और लस्सी, चाय, Samosa'},'hi')
test('Market scope respects current paid status, trial expiry and rollout',()=>{
  assert.equal(marketPlan(workspace,now).limit,5)
  assert.equal(marketPlan(workspace,workspace.trialEndsAt).limit,0)
  for(const [plan,limit] of Object.entries({starter:15,growth:30,agency:60,enterprise:100})){
    const paid={...workspace,plan,billingMode:'manual',paidEndsAt:workspace.trialEndsAt}
    assert.equal(marketPlan(paid,now).limit,limit)
    assert.equal(marketPlan({...paid,status:'suspended'},now).limit,0)
    assert.equal(marketPlan({...paid,billingMode:null},now).limit,0)
  }
  assert.ok(hasMarket(workspace,{}))
  for(const guidedStart of ['web','team',undefined])assert.equal(hasMarket({...workspace,guidedStart},{}),false)
  assert.equal(hasMarket(workspace,{LOCAL_MARKET_ENABLED:'false'}),false)
})
test('A shared listing cannot carry private contact details, external checkout or a forged approval',()=>{
  assert.deepEqual(draft.items.map(i=>i.name),['चाय','लस्सी','Samosa'])
  const save={action:'save',draft,revision:0}
  assert.ok(change.safeParse(save).success)
  for(const bad of [{name:'1234 5678 9012'},{city:'https://example.com'},{items:[...draft.items,draft.items[0]]},
    {website:{}},{document:'test'},{items:[{name:'Bread',price:1.2}]}])
    assert.equal(change.safeParse({...save,draft:{...draft,...bad}}).success,false)
  const approve={action:'share',revision:1,approved:true}
  assert.ok(change.safeParse(approve).success)
  for(const bad of [{approved:false},{revision:0},{draft},{verified:true}])
    assert.equal(change.safeParse({...approve,...bad}).success,false)
})
test('Only unique, bounded basket indexes resolve to seller-controlled names',()=>{
  const request={id:crypto.randomUUID(),name:'Customer',phone:'+919000000000',version:1,consent:true,
    basket:[{index:0,quantity:2}]}
  assert.ok(enquiry.safeParse(request).success)
  assert.match(enquiryNotes(draft,request.basket),/2 × चाय/)
  assert.equal(enquiryNotes(draft,[{index:20,quantity:3}]),null)
  for(const extra of [{consent:false},{price:1},{basket:[]},{basket:[...request.basket,...request.basket]},
    {basket:[{index:1,quantity:100}]},{basket:[{index:0,quantity:1,name:'Copied'}]}])
    assert.equal(enquiry.safeParse({...request,...extra}).success,false)
})
test('No injected provider can expose the document rehearsal on production',()=>{
  const prior=process.env.NODE_ENV
  process.env.NODE_ENV='production'
  try{
    assert.equal(rehearsalAvailable({workspaceRole:'owner',localShop:true,workspace,user:{},app:{locals:{simulateBusinessCheck(){}}}}),false)
  }finally{if(prior===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=prior}
})

test('Premium layouts are authorized on current paid status, including downgrades',()=>{
  const account=plan=>({plan,status:'active',paidEndsAt:new Date(Date.now()+60000),billingMode:'manual'})
  const signature={enabled:true,finish:'signature'}
  const showcase={enabled:true,finish:'showcase'}
  assert.deepEqual(designAccess(workspace).finishes,['classic'])
  for(const plan of ['starter','growth']){
    assert.ok(premiumError(signature,'advanced',account(plan)))
    assert.ok(premiumError(showcase,'advanced',account(plan)))
    assert.equal(premiumError({enabled:true},'premium',account(plan)),null)
  }
  assert.equal(premiumError(signature,'advanced',account('agency')),null)
  assert.ok(premiumError(showcase,'advanced',account('agency')))
  assert.equal(premiumError(showcase,'advanced',account('enterprise')),null)
  assert.ok(premiumError(showcase,'advanced',{...account('enterprise'),paidEndsAt:new Date(0)}))
  assert.ok(premiumError({...showcase,enabled:false},'advanced',account('enterprise')))
})
test('private store preview copies only valid items with aligned fixed INR prices and reports every omission',()=>{
 const original={
  name:'धरती साथी',catalogue:[' Tea ','tea','Rice','Cloth','x'.repeat(51),'contact@example.invalid','Oil','Soap','Bread','Tel 1234567','https://example.invalid'],
  prices:['₹१,२३४.५०','₹५','₹1,00,000','₹10/kg','','','₹30–50','0.07','60'],photos:['private'],whatsapp:'private',address:'private'
 }
 const shop={name:'Shop',city:'Jaipur'}
 const copy=structuredClone(original)
 assert.deepEqual(cataloguePreview(original,shop,'hi',5),{
  draft:{name:'धरती साथी',city:'Jaipur',language:'hi',items:[
   {name:'Tea',price:123450},{name:'Rice',price:10000000},{name:'Cloth',price:null},{name:'Oil',price:null},{name:'Soap',price:7}
  ]},transfer:{omitted:6,ask:2}
 })
 assert.deepEqual(original,copy)
 assert.equal(cataloguePreview(original,shop,'hi',100).draft.items.length,6)
})
test('malformed, free, out-of-bounds and ambiguous prices require owner review',()=>{
 for(const price of ['₹0','1.234','1,2','1e3','₹ 10,00,001','₹-5','15 / pack',5,null,'USD 10']){
  const result=cataloguePreview({name:'<b>',catalogue:['Paint'],prices:[price]},{name:'Studio',city:'Agra'},undefined,5)
  assert.equal(result.draft.name,'Studio')
  assert.equal(result.draft.items[0].price,null)
  assert.deepEqual(result.transfer,{omitted:0,ask:1})
 }
})
