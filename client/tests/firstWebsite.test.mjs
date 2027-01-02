import test from 'node:test'
import assert from 'node:assert/strict'
import {directions,validWork,workFamily,workMark,saveWork,readWork,handoffWork} from '../src/simple/firstWebsite.mjs'
import {draftKey} from '../src/simple/draft.mjs'
import {clearPreview,keepPreview} from '../src/simple/shopHandoff.mjs'
import {spokenDesign} from '../src/simple/studio.mjs'
import {firstWords} from '../src/simple/firstWords.mjs'
const user={id:'a'.repeat(24)}
const workspace={id:'b'.repeat(24),guidedStart:'local'}
const key=draftKey(user.id,workspace.id)
const work='खेतों का ड्रोन सर्वे और मिट्टी की जाँच'
const values=new Map()
const storage={setItem:(key,value)=>values.set(key,value),getItem:key=>values.get(key),removeItem:key=>values.delete(key)}

test('merchants can describe multiple services in their language without a category',()=>{
 for(const text of [work,'I restore ancient maps and books','Dhol aur tabla banata hoon']){
  assert.ok(validWork(text))
  assert.equal(new Set(directions(text).options.map(item=>item.design)).size,3)
 }
 assert.equal(workFamily(work),'other')
 assert.equal(workMark(work),'landscape')
 assert.equal(workMark('music and sound'),'sound')
 assert.equal(workMark('लकड़ी की कलाकारी'),'making')
 assert.equal(workFamily('ड्राई फ्रूट थोक में बेचते हैं'),'supplier')
 assert.equal(workFamily('Jaipur pottery'),'craft')
 const languages=['hi','en','hinglish'].map(firstWords)
 assert.equal(new Set(languages.map(copy=>copy.work)).size,3)
 for(const copy of languages)assert.ok(Object.values(copy).every(Boolean))
})
test('illegal input cannot become a preview or survive a reload',()=>{
 for(const text of ['','!','x'.repeat(181),'tours १ २ ३ ४ ५ ६ ७ ८','<img src=x>','contact@example.invalid','www.test.invalid','token=test']){
  assert.equal(validWork(text),false)
  assert.equal(saveWork(storage,key,{work:text}),false)
 }
})
test('the work is bound to the new local owner and expires, no identity or authorization in the payload',()=>{
 for(const payload of [{user,workspace,created:false},{user,workspace:{...workspace,guidedStart:'team'}},{user,workspace:{...workspace,id:null}}])
  assert.equal(handoffWork(storage,payload,{firstWork:work}),false)
 assert.ok(keepPreview(storage,{user,workspace},{language:'hi',firstWork:work,name:'private',approved:true,phone:'private'}))
 assert.deepEqual(readWork(storage,key),{language:'hi',work})
 assert.doesNotMatch(JSON.stringify([...values]),/private|approved|consent/)
 assert.deepEqual(readWork(storage,draftKey(user.id,'c'.repeat(24))),{})
 assert.deepEqual(readWork(storage,key),{})
 const selected={work,language:'hi',family:'other',mark:'landscape',design:'Elegant'}
 assert.ok(saveWork(storage,key,selected,100))
 assert.deepEqual(readWork(storage,key,101),selected)
 assert.deepEqual(readWork(storage,key,1800100),{})
 assert.ok(saveWork(storage,key,selected))
 clearPreview(storage)
 assert.equal(values.size,0)
 assert.equal(saveWork({setItem(){throw Error()}},key,selected),false)
})
test('provider ranking can reorder existing choices but cannot add links, markup, templates or invalid artwork',()=>{
 const original=directions(work)
 const order=['Modern','Elegant','Editorial']
 const result=directions(work,{family:'other',mark:'javascript:',order})
 assert.deepEqual(result.options.map(x=>x.design),order)
 assert.equal(result.mark,'landscape')
 assert.deepEqual(directions(work,{family:'__proto__',order:['Modern','Modern','Elegant']}),original)
 assert.deepEqual(directions(work,{order:['Modern','Elegant','script']}),original)
 assert.equal(directions(work,{family:'craft',order}).family,'craft')
})
test('spoken ordinals follow the displayed order across reloads without granting consent',()=>{
 const entry={work,family:'other',mark:'landscape',language:'hi',order:['Modern','Editorial','Elegant']}
 assert.ok(saveWork(storage,key,{...entry,approved:true}))
 const restored=readWork(storage,key)
 assert.deepEqual(restored,entry)
 const {options}=directions(work,restored)
 assert.deepEqual(options.map(x=>x.design),entry.order)
 const pick=words=>spokenDesign(words,options,[0,1,2],0)
 for(const words of ['दूसरा डिज़ाइन','दो','doosra','second'])assert.equal(options[pick(words)].design,'Editorial')
 assert.equal(pick('पहला दिखा दो'),0)
 assert.equal(pick('तीसरा'),2)
 for(const words of ['दोस्त','chautha','first and second','नहीं दूसरा','save second','pay',''])assert.equal(pick(words),null)
 assert.ok(saveWork(storage,key,{...entry,order:['Modern','Modern','Elegant']}))
 assert.deepEqual(readWork(storage,key),{work,language:'hi'})
 clearPreview(storage)
})
