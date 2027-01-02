import test from 'node:test'
import assert from 'node:assert/strict'
import {addresses,annualPrice,quoteTerms} from '../src/services/managedQuote.js'
import {quoteEnabled} from '../src/config/merchantPilot.js'
const page={slug:'c'.repeat(24),revision:12,draft:{name:'Asha Kirana',location:'Mathura'}}
test('sandbox quotes are never enabled in production, even with a configured workspace',()=>{
 const id='d'.repeat(24)
 const env={MANAGED_QUOTE_WORKSPACES:id}
 assert.ok(!quoteEnabled(id,{...env,NODE_ENV:'production'}))
 assert.ok(!quoteEnabled(id,env))
 assert.ok(quoteEnabled(id,{...env,NODE_ENV:'staging'}))
 assert.ok(!quoteEnabled(id,{NODE_ENV:'staging',MANAGED_QUOTE_WORKSPACES:'*'}))
})
test('suggestions use reserved names, allow merchant links and never imply a real registration',()=>{
 const options=addresses(page)
 assert.deepEqual(options,['/p/'+page.slug,'ashakirana.test','ashakirana-mathura.test','my-ashakirana.test'])
 for(const name of addresses({...page,draft:{name:'आशा',location:'दिल्ली'}}).slice(1))assert.match(name,/^[a-z0-9-]+\.test$/)
 const {customer}=quoteTerms(page,options[1],'trial')
 assert.equal(customer.sandbox,true)
 assert.equal(customer.revision,12)
 assert.equal(customer.year.totalMinor,543508)
 assert.equal(customer.renewal.totalMinor,464684)
 assert.equal(customer.autoRenew,false)
 const store=quoteTerms({...page,draft:{...page.draft,website:{enabled:true,commerce:{mode:'manual'}}}},options[1],'growth')
 assert.equal(store.customer.year.totalMinor,777502)
 assert.equal(store.customer.renewal.totalMinor,636256)
 assert.equal(store.internal.year.contribution,197672)
})
test('gross, net, reserve and contribution reconcile in paise for all eight scenarios',()=>{
 for(const custom of [false,true])for(const store of [false,true])for(const renewal of [false,true]){
  const {customer:p,internal:i}=annualPrice({custom,store,renewal})
  const sum=rows=>Object.values(rows).reduce((a,b)=>a+b,0)
  assert.equal(sum(p.lines),p.netMinor)
  assert.equal(p.netMinor+p.taxMinor,p.totalMinor)
  assert.equal(i.contribution+sum(i.cost)+i.reserve,p.netMinor)
  assert.ok(i.contribution*10000>=p.netMinor*i.targetBps)
  assert.equal(p.lines.domain===0,!custom)
  assert.equal(p.lines.setup===0,renewal)
  assert.equal(i.reserve,Math.ceil(p.totalMinor*336/10000))
 }
})

test('monthly quotes fund setup and an annual name up front and round every bill before summing',()=>{
 const sum=values=>Object.values(values).reduce((a,b)=>a+b,0)
 for(const custom of [false,true])for(const store of [false,true]){
  const website=store?{enabled:true,commerce:{mode:'manual'}}:undefined
  const site={...page,draft:{...page.draft,website}}
  const {customer:c,internal:i}=quoteTerms(site,addresses(page)[Number(custom)],'growth','monthly')
  assert.deepEqual([c.billing,c.months,c.termsVersion,c.sandbox,c.autoRenew],['monthly',1,2,true,false])
  assert.equal(c.custom,custom)
  assert.equal(c.store,store)
  assert.ok(c.first.lines.setup>0)
  assert.equal(c.regular.lines.setup+c.anniversary.lines.setup,0)
  assert.equal(c.first.lines.domain,custom?90000:0)
  assert.equal(c.regular.lines.domain,0)
  assert.equal(c.anniversary.lines.domain,custom?110000:0)
  for(const k of ['first','regular','anniversary']){
   assert.equal(sum(c[k].lines),c[k].netMinor)
   assert.equal(c[k].taxMinor,Math.ceil(c[k].netMinor*18/100))
   assert.equal(c[k].totalMinor,c[k].netMinor+c[k].taxMinor)
   assert.equal(i[k].contribution+sum(i[k].cost)+i[k].reserve,c[k].netMinor)
   assert.ok(i[k].contribution*10000>=i[k].targetBps*c[k].netMinor)
   assert.equal(c[k].internal,undefined)
  }
  for(const [year,initial] of [['year','first'],['renewal','anniversary']]){
   assert.equal(sum(c[year].lines),c[year].netMinor)
   for(const key of ['netMinor','taxMinor','totalMinor'])
    assert.equal(c[year][key],c[initial][key]+11*c.regular[key])
  }
 }
 assert.throws(()=>quoteTerms(page,'any.test','trial','custom'),/period/)
 assert.deepEqual(quoteTerms(page,'any.test','trial'),quoteTerms(page,'any.test','trial','annual'))
})
test('monthly test prices require both restricted workspace lists',async()=>{
 const {monthlyQuoteEnabled}=await import('../src/config/merchantPilot.js')
 const id='f'.repeat(24)
 const env={NODE_ENV:'staging',MANAGED_QUOTE_WORKSPACES:id,MANAGED_MONTHLY_QUOTE_WORKSPACES:id}
 assert.equal(monthlyQuoteEnabled(id,env),true)
 for(const patch of [{NODE_ENV:'production'},{MANAGED_MONTHLY_QUOTE_WORKSPACES:'*'},
  {MANAGED_QUOTE_WORKSPACES:''},{MANAGED_MONTHLY_QUOTE_WORKSPACES:''}]){
  assert.equal(monthlyQuoteEnabled(id,{...env,...patch}),false)
 }
})
