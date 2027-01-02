import test from 'node:test'
import assert from 'node:assert/strict'
import {spokenChannel,firstStep} from '../src/simple/channel.mjs'
import {readWork,saveWork} from '../src/simple/firstWebsite.mjs'
import {shopAction} from '../src/simple/merchantHome.mjs'
test('only a single, clear spoken destination advances in English, Hindi or Hinglish',()=>{
 for(const value of ['Just a store','सिर्फ दुकान','Mujhe sirf dukaan chahiye','online store'])assert.equal(spokenChannel(value),'store')
 for(const value of ['My own website','अपनी वेबसाइट','apni website banao'])assert.equal(spokenChannel(value),'website')
 for(const value of ['','दुकान या वेबसाइट','website nahi', 'not a shop','store website','shop 1234567890','publish website'])assert.equal(spokenChannel(value),null)
 assert.equal(spokenChannel('store',true),null)
})
test('no forced design on a store and no voice path beyond review',()=>{
 const known={work:'Flowers',channelChoice:true}
 assert.equal(firstStep(known),'channel')
 assert.equal(firstStep({...known,channel:'store'}),'name')
 assert.equal(firstStep({...known,channel:'website'}),'design')
 assert.equal(firstStep({...known,channel:'store',channelChoice:false}),'design')
 assert.equal(firstStep({...known,channel:'store',name:'Bloom',city:'Jaipur'}),'review')
})
test('draft choice stays scoped and a paid store keeps its catalogue first until a website exists',()=>{
 const tab=new Map()
 const storage={setItem:(k,v)=>tab.set(k,v),getItem:k=>tab.get(k),removeItem:k=>tab.delete(k)}
 assert.ok(saveWork(storage,'ownerA',{work:'Flowers',channel:'store'},100))
 assert.equal(readWork(storage,'ownerA',110).channel,'store')
 assert.equal(readWork(storage,'ownerB',110).channel,undefined)
 const home={startWith:'store',plan:'Max',site:'new',catalogue:{status:'new'}}
 assert.equal(shopAction(home,()=>true),'new')
 assert.equal(shopAction({...home,site:'draft'},()=>true),'resumeSite')
 assert.equal(shopAction({...home,startWith:'website',plan:'Trial'},()=>true),'buildSite')
})
