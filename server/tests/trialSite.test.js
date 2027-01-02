import test from 'node:test'
import assert from 'node:assert/strict'
import {sitePair,siteBrief,trialSiteOptions} from '../src/services/trialSite.js'

const first={layout:'Studio',theme:'Forest',about:'हम चित्र बनाते हैं।'}
const second={layout:'Classic',theme:'Ocean',about:'Prints and artwork'}
test('a trial needs two distinct typed designs and plain introductions',()=>{
 assert.ok(sitePair.safeParse({choices:[first,second]}).success)
 for(const changes of [{theme:'Forest'},{layout:'Studio'},{layout:'Shop'},{terms:true},{price:20},
    {about:'Call 9827456380'},{about:'₹ free'},{about:'<img src=x>'},{about:'www.example.com'}]){
   assert.equal(sitePair.safeParse({choices:[first,{...second,...changes}]}).success,false)
 }
 for(const choices of [[],[first],[first,second,first]])assert.equal(sitePair.safeParse({choices}).success,false)
})
test('trial briefs require a bound model and affirmative consent',()=>{
 const input={approval:{provider:'gemini',version:'1'.repeat(20),consent:true},businessId:'c'.repeat(24),
   work:'Art classes',language:'hinglish'}
 assert.ok(siteBrief.safeParse(input).success)
 for(const invalid of [{approval:undefined},{approval:{...input.approval,consent:false}},{work:'passcode please'},
    {phone:'9000000000'},{note:'API key'},{city:'Surat'},{approved:true}]){
   assert.equal(siteBrief.safeParse({...input,...invalid}).success,false)
 }
 assert.deepEqual(trialSiteOptions({}),[])
 assert.deepEqual(trialSiteOptions({workspace:{guidedStart:'local',plan:'starter'},dashboardAccess:{}}),[])
})
