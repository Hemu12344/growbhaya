import test from 'node:test'
import assert from 'node:assert/strict'
import {collectionGroups,collectionDraft,selection} from '../src/simple/collection.mjs'
const rows=[{_id:'a',variantGroup:'Noor',variantLabel:'S',name:'Noor',priceMinor:125099},{_id:'b',variantGroup:'Noor',variantLabel:'M',name:'Noor',priceMinor:149900}]
test('the bag uses current variant prices, detects unavailable ids and filters saved items by group',()=>{
 const cart={b:2,other:1}
 assert.deepEqual(selection(rows,cart),{lines:[rows[1]],count:2,total:299800,missing:true})
 assert.deepEqual(collectionGroups(rows,['b'],true)[0].options,rows)
 assert.deepEqual(collectionGroups(rows,[],true),[])
 assert.equal(selection(rows,{a:1,b:1}).total,274999)
})
test('a deliberate store selection keeps commerce rules and clears safely on switch back',()=>{
 const p={website:{enabled:true,commerce:{mode:'online',refund:'original'},headline:'Hello'}}
 const chosen=collectionDraft(p,true,true,{collection:true})
 assert.equal(chosen.website.collection,'editorial')
 assert.deepEqual(collectionDraft(chosen,false,true,{collection:true}),p)
 assert.deepEqual(collectionDraft(chosen,true,false,{collection:true}),p)
 assert.deepEqual(collectionDraft(p,true,true,{}),p)
 assert.equal(p.website.collection,undefined)
})
