import assert from 'node:assert/strict'
import test from 'node:test'
import {unpackSelection, selectionHash, changeSelection, selectionTotal} from '../src/simple/basketLink.mjs'
import {marketText} from '../src/simple/marketText.mjs'

const shop='a'.repeat(32)
const hash = selectionHash({0:1,2:99},shop,7,3)
test('Only current public coordinates travel in a selection link',()=>{
  assert.equal(hash,'#pick='+shop+'.7.0x1.2x99')
  assert.deepEqual(unpackSelection(hash,shop,7,3),{0:1,2:99})
  assert.equal(unpackSelection(hash,'b'.repeat(32),7,3),false)
  assert.equal(unpackSelection(hash,shop,8,3),false)
  assert.equal(unpackSelection(hash,shop,7,2),false)
  assert.equal(unpackSelection('#enquiry',shop,7,3),null)
  assert.equal(selectionHash({},shop,7,3),'')
})
test('Malformed selections are discarded in full',()=>{
  for(const bad of ['1x-1','0x1.0x2','0x2.','3x0','00x4','0x100','-1x2','0x1&price=0','__proto__','0x1.1x1.2x1.3x1.4x1.5x1.6x1.7x1.8x1','9'.repeat(200)]) {
    assert.equal(unpackSelection('#pick='+shop+'.7.'+bad,shop,7,100),false,bad)
  }
})
test('Selection limits and estimates use published integer paise and no invented price',()=>{
  const eight={0:99,1:7,2:7,3:1,4:8,5:4,6:1,7:2}
  assert.equal(changeSelection(eight,0,1),eight)
  assert.equal(changeSelection(eight,8,1),eight)
  assert.equal(changeSelection(eight,6,-1)[6],undefined)
  const list=[{price:1050},{price:null},{price:1299}]
  assert.equal(selectionTotal(list,{0:2,2:3}),5997)
  assert.equal(selectionTotal(list,{0:2,1:3}),null)
  for(const language of ['en','hi','hinglish'])assert.ok(marketText(language).usePick)
})
