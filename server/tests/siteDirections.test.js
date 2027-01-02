import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkedDirections,directionCount} from '../src/services/siteDirections.js'
const one={design:'Modern',theme:'Ocean',image:'portrait',sectionOrder:['Booking','About','FAQ','Services','Gallery','Reviews']}
const two={...one,design:'Elegant',sectionOrder:[...one.sectionOrder].reverse()}
const three={...one,theme:'Plum',sectionOrder:['FAQ','About','Booking','Services','Gallery','Reviews']}
const choose=(layouts,plan='starter')=>checkedDirections(JSON.stringify({layouts}),plan)
test('Direct model output provides bounded, different directions by plan',()=>{
 assert.deepEqual(['trial','starter','growth','agency','enterprise'].map(directionCount),[0,2,3,4,4])
 assert.deepEqual(choose([one,two],'trial'),[])
 assert.deepEqual(choose([one,two,three]),[one,two])
 assert.deepEqual(choose([one,two,three],'growth'),[one,two,three])
})
test('Reject scripts, unknown controls, repeated sections and cosmetic duplicates',()=>{
 for(const other of [{script:'bad'},{image:'http://bad'},{design:one.design},{sectionOrder:one.sectionOrder},{sectionOrder:Array(6).fill('Reviews')},{hiddenSections:[]}]){
  assert.deepEqual(choose([one,{...two,...other}]),[])
 }
})
