import test from 'node:test'
import assert from 'node:assert/strict'
import {recommendVisual,visualWords,customerAction,designDraft,recommendedGoal,voiceTone,visualVars} from '../src/simple/businessStudio.mjs'
import {businessKind} from '../src/simple/styles.mjs'
import {detectTrade,trades} from '../src/simple/tradeDirections.mjs'
import {labels} from '../src/simple/copy.mjs'
import {pageWords,newPage} from '../src/simple/storePages.mjs'
import {library} from '../src/simple/styles.mjs'
const access={scene:['spread','poster','showroom'],tone:['pine','lake','bloom','spice','night','violet'],
 font:['book','clean','display'],frame:['soft','arch','round','cut'],motion:['still','rise']}
const profile={industry:'beauty',name:'Noor',location:'Delhi',catalogue:['Hair spa'],theme:'Ocean',website:{enabled:true,commerce:{mode:'enquiry'}}}

test('a sales channel does not erase a more specific trade or automatically start a store',()=>{
 for(const [label,kind,goal] of [['fashion e-commerce','fashion','orders'],['wholesale','retail','orders'],['ऑनलाइन सैलून','beauty','appointments'],
  ['dental clinic','care','appointments'],['electrician','service','enquiries'],['ट्यूशन','learn','enquiries'],['restaurant','food','enquiries']]){
  assert.equal(businessKind(label),kind)
  assert.equal(recommendedGoal(kind),goal)
  const draft=designDraft({...profile,industry:kind},access,0,null,'delivery',false)
  assert.equal(draft.website.commerce.mode,'enquiry')
  assert.equal(draft.website.fulfillment,undefined)
 }
})
test('first look varies by shop, is repeatable and falls back within the supplied controls',()=>{
 const style=recommendVisual(profile,access)
 assert.equal(style.scene,'poster')
 assert.deepEqual(style,recommendVisual({...profile,catalogue:['Hair spa','Haircut']},access))
 const styles=new Set(['A','B','C','D','E'].map(name=>recommendVisual({...profile,name},access).frame))
 assert.ok(styles.size>1)
 const limited={...access,scene:['spread'],frame:['soft'],font:['clean']}
 const fallback=recommendVisual({...profile,photos:[{src:'photo'}]},limited)
 assert.equal(fallback.scene,'spread')
 assert.equal(fallback.photo,0)
 assert.equal(fallback.frame,'soft')
 assert.equal(visualVars(fallback)['--vs-focus'],'center')
})
test('model choices cannot set a photo, colour, billing or delivery and saved settings survive',()=>{
 const shop={...profile,website:{enabled:true,commerce:{mode:'online'},fulfillment:'pickup'}}
 const refined={font:'display',motion:'drift',photo:1,tone:'night',commerce:{mode:'manual'},fulfillment:'both'}
 const {website}=designDraft(shop,access,0,refined,undefined,true,voiceTone.Plum)
 assert.equal(website.visual.tone,'violet')
 assert.equal(website.visual.font,'display')
 assert.equal(website.visual.motion,'still')
 assert.equal(website.visual.photo,undefined)
 assert.equal(website.commerce.mode,'online')
 assert.equal(website.fulfillment,'pickup')
 assert.equal(designDraft(profile,null,0),profile)
 const fresh={...profile,website:{enabled:true,commerce:{mode:'manual'}}}
 assert.equal(designDraft(fresh,access,0,null,undefined,false).website.fulfillment,'arrange')
 assert.equal(designDraft(fresh,access,0,null,undefined,true).website.fulfillment,undefined)
 assert.equal(fresh.website.visual,undefined)
})
test('language and enabled tasks select the correct customer action',()=>{
 for(const lang of ['en','hi','hinglish']){
  const w=visualWords(lang),t={ask:'Ask',shop:'Store'}
  const go=(industry,shop=false,booking=false)=>customerAction({...profile,industry},shop,booking,t,w)
  assert.deepEqual(go('food'),['services',w.menu])
  assert.deepEqual(go('food',true),['shop',w.foodOrder])
  assert.deepEqual(go('beauty',false,true),['book',w.appointment])
  assert.deepEqual(go('beauty',true,true),['shop','Store'])
  assert.deepEqual(go('service'),['contact',w.quote])
  assert.deepEqual(go('learn'),['contact',w.admission])
 }
})

test('extended trades have separate templates, translated tasks and relevant catalogue pages',()=>{
 const samples={stay:'होटल',property:'Real estate',supplier:'Wholesale',events:'Wedding planner',portfolio:'Photographer',
  software:'SaaS',community:'NGO',travel:'Travel agency',vehicle:'गैरेज',professional:'Law firm'}
 assert.deepEqual(Object.keys(samples).sort(),Object.keys(trades).sort())
 assert.equal(detectTrade('Unknown business'),undefined)
 for(const [industry,words] of Object.entries(samples)){
  assert.equal(detectTrade(words),industry)
  assert.equal(library(industry,true).length,9)
  const p={...profile,industry}
  for(const [index,locale] of ['en','hi','hinglish'].entries()){
   assert.equal(labels(locale)[industry],trades[industry].title[index])
   assert.equal(newPage('catalogue',p,pageWords(locale)).title,trades[industry].subject[index])
   assert.deepEqual(customerAction(p,false,false,{},visualWords(locale)),['contact',trades[industry].action[index]])
  }
 }
})
