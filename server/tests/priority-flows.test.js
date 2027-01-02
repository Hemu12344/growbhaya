import test from 'node:test'
import assert from 'node:assert/strict'
import {serve} from '../../deploy/domain-entry.mjs'
import {setupHostname} from '../src/services/domainDesk.js'
import {canvas} from '../src/services/coverSchema.js'
import {eventFor,subscription} from '../src/services/orderAlerts.js'
import {invoice,settlement} from '../src/services/orderBooks.js'

const slug='1'.repeat(24)
const domain={workspaceId:slug,businessId:slug,host:'www.example.org',token:'test-proof'}
const env={DOMAIN_ZONE:'c'.repeat(32),DOMAIN_TOKEN:'fake',DOMAIN_WORKSPACE_ID:slug,DOMAIN_BUSINESS_ID:slug,
 DOMAIN_TARGET:'edge.growbhaya.com',DOMAIN_ACTIVATION:'approved',API_ORIGIN:'https://demo.growbhaya.com',
 ASSETS:{fetch:async req=>new Response(new URL(req.url).pathname)}}
const txt=async()=>[['test-','proof']]
const cname=async()=>[env.DOMAIN_TARGET]
test('DNS automation is bound to business, verified owner and the exact custom hostname',async()=>{
 let calls=0
 const http=async(url,opts)=>{
  calls++
  assert.equal(opts.redirect,'error')
  assert.ok(url.startsWith('https://api.cloudflare.com/client/v4/zones/'))
  return Response.json({success:true,result:url.includes('?')?[]:{hostname:domain.host,id:'d'.repeat(32),status:'active',ssl:{status:'pending'}}})
 }
 const run=(d=domain,c={})=>setupHostname(d,{txt,cname,env,http,...c})
 await assert.rejects(run({...domain,businessId:'0'.repeat(24)}))
 await assert.rejects(run({...domain,host:'admin.growbhaya.com'}))
 await assert.rejects(run(domain,{txt:async()=>[['wrong']]}))
 await assert.rejects(run(domain,{cname:async()=>['elsewhere.invalid']}))
 assert.equal(calls,0)
 const created=await run()
 assert.equal(created.state,'tls')
 assert.equal(calls,2)
 assert.equal((await run({...domain,...created},{http:async()=>Response.json({success:true,result:{id:created.provider,hostname:domain.host,status:'active',ssl:{status:'active'}}})})).state,'active')
 await assert.rejects(run(domain,{http:async()=>Response.json({success:true,result:[{hostname:'other.example.org'}]})}))
 assert.equal((await run(domain,{cname:async()=>[],env:{...env,DOMAIN_DNS_TOKEN:'token',DOMAIN_DNS_ZONE:'a'.repeat(32),DOMAIN_DNS_HOST:domain.host}})).state,'dns')
})
test('domain origin isolates the signed-in workspace, other tenants, cookies and foreign writes',async()=>{
 const base='https://www.example.org'
 const api='/api/presence/public/'+slug
 const req=(path,options={})=>serve(new Request(base+path,options),env,async(url,opts)=>{
  if(url.endsWith('/resolve/www.example.org'))return Response.json({slug})
  assert.ok(url.startsWith(env.API_ORIGIN+api))
  assert.equal(opts.headers.get('Authorization'),null)
  assert.equal(opts.headers.get('Cookie'),null)
  return Response.json({ok:true},{headers:{'Set-Cookie':'a=b'}})
 })
 assert.equal((await req('/')).headers.get('Location'),base+'/p/'+slug)
 assert.equal(await (await req('/p/'+slug+'/cart')).text(),'/domain.html')
 for(const path of ['/dashboard','/api/operations','/api/auth/login','/p/other',api+'other',api+'/../owner',api+'/admin'])assert.equal((await req(path)).status,404)
 const session=await req(api,{headers:{Authorization:'Bearer fake',Cookie:'demo'}})
 assert.equal(session.status,200)
 assert.equal(session.headers.get('Set-Cookie'),null)
 assert.equal((await req(api+'/orders',{method:'POST'})).status,404)
 assert.equal((await req(api+'/orders',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'}})).status,200)
})
test('unsafe content, off-screen layers and untrusted photo sources cannot be rendered',()=>{
 const design={font:'serif',paper:'#ffffff',accent:'#123456',symbol:'tile',layers:[]}
 const box=[0,0,100,100]
 const title={kind:'title',text:'Studio',align:'left',size:5,color:'#000000',phone:box,desktop:box,tablet:box}
 const check=(...layers)=>canvas.safeParse({...design,layers}).success
 assert.ok(check(title))
 assert.ok(!check(title,title))
 for(const x of [{text:'<b>test'},{desktop:[70,1,40,80]},{src:'https://example.org'},{color:'red'},{size:0},{photo:10}])assert.ok(!check({...title,...x}))
})
test('delivery notifications use order facts and one reminder only for a ready pickup',()=>{
 const o={createdAt:new Date(),updatedAt:new Date(Date.now()-90000000),status:'confirmed',fulfillmentMethod:'pickup',alertBinding:'signed',deliveryProgress:'ready'}
 assert.equal(eventFor(o),'pickup reminder')
 assert.equal(eventFor({...o,alertBinding:null}),undefined)
 assert.equal(eventFor({...o,testOrder:true}),undefined)
 assert.equal(eventFor({...o,paymentMode:'live',paymentStatus:'unpaid'}),undefined)
 assert.equal(eventFor({...o,status:'cancelled'}),'cancelled')
 assert.equal(subscription.safeParse({endpoint:'http://localhost',keys:{}}).success,false)
})
test('paid goods reconcile to the gross GST draft with separate local tax and a balanced return',()=>{
 const o={_id:slug,status:'fulfilled',paymentStatus:'paid',totalMinor:11800,refundedMinor:1000,items:[{name:'sample',quantity:1,unitPriceMinor:11800,tax:{hsn:'1234',rateBps:1800}}],seller:{gstin:'09TEST'}}
 const draft=invoice(o,'09')
 assert.equal(draft.lines[0].cgst,900)
 assert.equal(draft.lines[0].sgst,900)
 assert.equal(invoice(o,'10').lines[0].igst,1800)
 assert.equal(draft.net,10800)
 assert.equal(settlement({...o,testOrder:true}),null)
 assert.equal(settlement({...o,refundedMinor:12800}),null)
})

import {compositions,sectionError,canvasError,legible} from '../src/services/coverSchema.js'
test('Section schema gates duplicate IDs, mismatched links, storage limits, contrast and protected pages',()=>{
 const box=[10,10,80,20]
 const layer={kind:'title',text:'हमारी कहानी',size:5,phone:box,tablet:box,desktop:box,color:'#102232',align:'left'}
 const design={layers:[layer],paper:'#ffffff',accent:'#102232',font:'serif',symbol:'tile'}
 const entry={id:crypto.randomUUID(),page:'about',position:'after',design}
 const site={enabled:true,compositions:[entry]}
 const paid={status:'active',plan:'starter',billingMode:'manual',paidEndsAt:new Date(Date.now()+100000)}
 assert.ok(compositions.safeParse([entry]).success)
 assert.ok(!compositions.safeParse([entry,entry]).success)
 for(const page of ['javascript:','cart','account','track','policies','checkout']){
  assert.ok(!compositions.safeParse([{...entry,page}]).success)
 }
 assert.equal(sectionError({website:site}),undefined)
 assert.ok(sectionError({website:{compositions:[{...entry,destination:'home'}]}}))
 assert.ok(sectionError({website:{compositions:[{...entry,page:'shop'}]}}))
 assert.equal(canvasError(site,paid),undefined)
 assert.ok(canvasError({...site,compositions:Array(4).fill(entry)},paid))
 assert.ok(canvasError(site,{plan:'trial'}))
 assert.ok(legible(design))
 assert.ok(!legible({...design,paper:'#333333'}))
})

import {csv,tally} from '../src/services/orderBooks.js'
test('Refund and sale journals use separate settlement days, no customer fields and balanced INR',()=>{
 const r=settlement({_id:slug,totalMinor:10000,status:'fulfilled',paymentStatus:'paid',refundedMinor:500,
  fulfilledAt:'2026-04-01T20:00:00Z',refundedAt:'2026-05-01T09:00:00Z',customerName:'PRIVATE'})
 const file=tally([r])
 assert.ok(!file.includes('PRIVATE'))
 for(const x of ['20260402','20260501','-5.00','5.00','-100.00','100.00'])assert.ok(file.includes('>'+x+'<'))
 assert.ok(csv([r]).includes('2026-05-01'))
 assert.equal(tally([{...r,refundDate:null}]),undefined)
 assert.equal(tally([{...r,id:'<malformed>'}]),undefined)
 assert.equal(tally([{...r,journal:[[">",5,0],["Sales returns",0,5]]}]),undefined)
})
