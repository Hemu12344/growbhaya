import test from 'node:test'
import assert from 'node:assert/strict'
import {applyLayout} from '../src/v2/siteDirections.mjs'
const layout={design:'Elegant',theme:'Plum',image:'portrait',sectionOrder:['Gallery','Services','Booking','About','FAQ','Reviews']}
const page={name:'Studio',theme:'Forest',website:{enabled:true,commerce:{mode:'online'},visual:{photo:2,focus:'center',font:'book'}}}
test('Layout changes preserve store privacy, media, checkout and the saved revision',()=>{
 const next=applyLayout(page,{...layout,commerce:{mode:'manual'}})
 assert.equal(next.website.commerce.mode,'online')
 assert.equal(next.website.visual.photo,2)
 assert.equal(next.website.hiddenSections.length,6)
 assert.equal(page.website.sectionOrder,undefined)
 assert.deepEqual(next.website.sectionOrder,layout.sectionOrder)
 assert.equal(next.website.visual.tone,'violet')
})
test('Explicitly hidden sections stay hidden, invalid or unapproved changes do nothing',()=>{
 const draft={...page,website:{...page.website,hiddenSections:['Reviews']}}
 assert.deepEqual(applyLayout(draft,layout).website.hiddenSections,['Reviews'])
 for(const x of [null,{...layout,theme:'Bad'},{...layout,sectionOrder:Array(6).fill('Reviews')}]){
  assert.equal(applyLayout(draft,x),draft)
 }
})
