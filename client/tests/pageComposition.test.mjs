import test from 'node:test'
import assert from 'node:assert/strict'
import {visible,homeRows,arrange,replaceCopy,history,sections} from '../src/simple/pageComposition.mjs'
const original={about:'Our story',catalogue:['Bread'],photos:[{}],website:{headline:'Weekend bakery',gallery:true,faq:[{}]}}
test('move only present sections and round-trip the renderer order without losing data',()=>{
 const p=arrange(original,'Services','About')
 assert.deepEqual(homeRows(p),['About','Services','Gallery','FAQ'])
 assert.deepEqual(new Set(p.website.sectionOrder),new Set(sections))
 assert.equal(arrange(p,'Booking','FAQ'),p)
 assert.equal(visible(arrange(p,'Gallery'),'Gallery'),false)
 assert.equal(visible(p,'Gallery'),true)
 assert.deepEqual(homeRows(original),['Services','About','Gallery','FAQ'])
})
test('legacy storefronts retain products first and reveal only the block expressly chosen',()=>{
 const store={...original,website:{...original.website,commerce:{mode:'online'}}}
 const p=arrange(store,'Gallery','About')
 assert.deepEqual(homeRows(p),['Gallery','About','FAQ'])
 assert.ok(homeRows(p).every(k=>!visible(p,k)))
 const next=arrange(p,'About')
 assert.deepEqual(homeRows(next).filter(k=>visible(next,k)),['About'])
 assert.equal(next.website.commerce,store.website.commerce)
})
test('only editable copy within the server limits is changed',()=>{
 for(const key of ['commerce','__proto__','enabled'])assert.equal(replaceCopy(original,key,'x'),original)
 assert.equal(replaceCopy(original,'headline','a'.repeat(121)),original)
 assert.equal(replaceCopy(original,'about','कहानी').about,'कहानी')
 assert.equal(original.about,'Our story')
})
test('undo groups typing, redo works until a different edit and history stays bounded',()=>{
 let state={past:[],now:original,future:[]}
 for(const text of ['B','Br','Bri'])state=history(state,{page:replaceCopy(state.now,'headline',text),typing:'headline'})
 assert.equal(state.past.length,1)
 const back=history(state,'undo')
 assert.equal(back.now,original)
 assert.equal(history(back,'redo').now,state.now)
 state=history(back,{page:arrange(original,'Gallery')})
 assert.equal(history(state,'redo'),state)
 for(let i=0;i<42;i++)state=history(state,{page:arrange(state.now,'Gallery')})
 assert.equal(state.past.length,30)
})
