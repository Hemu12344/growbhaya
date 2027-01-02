import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {center,cropRect,inspectCover,coverTransfer,pendingCover} from '../src/simple/coverPhoto.mjs'
import {coverWords} from '../src/simple/coverWords.mjs'
import {clearPreview} from '../src/simple/shopHandoff.mjs'

test('bounded square crop follows a tap and stays inside landscape and portrait frames',()=>{
 assert.deepEqual(cropRect(1500,1000,center),{left:250,top:0,size:1000})
 assert.deepEqual(cropRect(400,800,{x:1,y:0,zoom:2}),{left:200,top:0,size:200})
 assert.throws(()=>cropRect(400,300,{...center,zoom:NaN}))
 for(const width of [1,47,100,5999])for(const height of [1,7,93,301])for(const zoom of [.1,1,1.5,3,90])
  for(const x of [-1,0,.1,.51,1,1.2]){
   const {left,top,size}=cropRect(width,height,{x,y:1-x,zoom})
   assert.ok(size>=1&&left>=0&&top>=0&&size+left<=width&&size+top<=height)
  }
})
test('no bitmap decode for spoofs, oversized surfaces, unbounded dimensions or animation',()=>{
 const photo=readFileSync(new URL('../public/growth/meadow.webp',import.meta.url))
 assert.deepEqual(inspectCover('image/webp',photo),{width:1774,height:887})
 assert.throws(()=>inspectCover('image/jpeg',photo))
 assert.throws(()=>inspectCover('image/webp',photo.subarray(0,50)))
 assert.throws(()=>inspectCover('image/jpeg',new Uint8Array(6*1024*1024+1)))
 for(const tweak of [bytes=>bytes.writeUInt16LE(7000,26),bytes=>bytes.write('ANIM',12),bytes=>bytes.writeUInt32LE(30000000,16)]){
  const bytes=Buffer.from(photo)
  tweak(bytes)
  assert.throws(()=>inspectCover('image/webp',bytes))
 }
})
test('photo can move only between the intended routes in the same signed-in session',()=>{
 const key='workspace1/owner1',token='session1',business='a'.repeat(24),src='data:image/jpeg;base64,/9j/AA=='
 const box=coverTransfer()
 try{
  for(const bad of ['','script:',null,'data:image/png;base64,aaa','data:image/jpeg;base64,'+'A'.repeat(215000)])assert.equal(box.offer(key,token,business,bad),false)
  assert.equal(box.offer(key,token,'invalid',src),false)
  assert.equal(box.offer(key,'',business,src),false)
  assert.ok(box.offer(key,token,'choice',src,1))
  assert.equal(box.read(key,token,business,2),'')
  assert.ok(box.offer(key,token,business,src,100))
  for(const args of [[key,token,'choice'],['workspace2/owner1',token,business],['workspace1/owner2',token,business],
    [key,'new',business],[key,token,'b'.repeat(24)]])assert.equal(box.read(...args,101),'')
  assert.equal(box.read(key,token,business,101),src)
  assert.equal(box.read(key,token,business,90100),'')
  box.clear()
  assert.equal(box.read(key,token,business,102),'')
  pendingCover.offer(key,token,business,src)
  clearPreview({removeItem(){}})
  assert.equal(pendingCover.read(key,token,business),'')
 }finally{box.clear();pendingCover.clear()}
})
test('every visual control includes Hindi, Hinglish and English text',()=>{
 const all=['hi','hinglish','en'].map(coverWords)
 for(const lang of all)assert.ok(Object.values(lang).every(Boolean))
 assert.equal(new Set(all.map(x=>x.approve)).size,3)
})
