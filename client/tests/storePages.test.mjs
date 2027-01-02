import test from 'node:test'
import assert from 'node:assert/strict'
import {pageSet,newPage,duplicatePage,pageWords,invalidPage,move} from '../src/simple/storePages.mjs'
import {publicationInfo} from '../src/simple/shopMetadata.mjs'
import {trackedSection} from '../src/siteTools.mjs'
const p={canonicalShop:'mitti',name:'Mitti',industry:'food',about:'Kachori and chai',catalogue:['Chai','Kachori'],website:{enabled:true}}
test('one-tap templates use the business category, existing facts and selected language',()=>{
 const menu=newPage('catalogue',p,pageWords('hi'))
 assert.equal(menu.title,'हमारा मेन्यू')
 assert.equal(menu.look,'market')
 assert.equal(menu.intro,p.about)
 assert.ok(!invalidPage(menu))
 const art=newPage('catalogue',{...p,industry:'craft',photos:[{src:'fixture'}]},pageWords('hinglish'))
 assert.equal(art.look,'folio')
 assert.equal(art.photo,0)
 assert.equal(art.title,'Hamara collection')
})
test('copying and sorting preserve stable addresses and do not mutate the original',()=>{
 const t=pageWords('en')
 const first=newPage('catalogue',p,t)
 const second=duplicatePage(first,{...p,website:{pages:[first]}},t)
 const third=duplicatePage(second,{...p,website:{pages:[first,second]}},t)
 const arr=[first,second,third]
 assert.equal(new Set(arr.map(v=>v.slug)).size,3)
 assert.deepEqual(move(arr,2,0),[third,first,second])
 assert.equal(move(arr,0,-1),arr)
 assert.equal(arr[0].title,'On the menu')
 assert.equal(invalidPage({...first,title:'   '}),true)
 assert.equal(invalidPage({...first,description:'<script>'}),true)
})
test('custom pages receive canonical paths, safe metadata and a separate visit bucket',()=>{
 const page=newPage('catalogue',p,pageWords('en'))
 const site={...p,website:{...p.website,pages:[page]}}
 const info=publicationInfo(site,page.slug,'https://www.growbhaya.com')
 assert.equal(info.url,'https://www.growbhaya.com/p/mitti/page-catalogue')
 assert.equal(info.description,p.about)
 assert.equal(info.noindex,false)
 assert.equal(info.schema['@type'],'WebPage')
 assert.equal(trackedSection(page.slug),'custom')
 assert.equal(publicationInfo(site,'page-unknown','https://www.growbhaya.com').noindex,true)
})
test('page suggestions honor the shop goal, selected model layout, remaining quota and existing pages',()=>{
 const service={...p,industry:'beauty',website:{enabled:true,design:'Elegant',booking:true},
  studioRhythm:{curve:3,space:3,scale:4}}
 const t=pageWords('en')
 const first=pageSet(service,t,1)
 assert.deepEqual(first.map(p=>p.slug),['page-visit'])
 const next=pageSet({...service,website:{...service.website,pages:first}},t,4)
 assert.deepEqual(next.map(p=>p.slug),['page-catalogue','page-story'])
 assert.equal(next[0].look,'studio')
 assert.equal(pageSet({...service,website:{...service.website,pages:first}},t,1).length,0)
 const online={...service,website:{...service.website,commerce:{mode:'online'}}}
 assert.equal(pageSet(online,t,3)[0].slug,'page-catalogue')
 assert.equal(online.website.booking,true)
 assert.equal(online.website.commerce.mode,'online')
})
