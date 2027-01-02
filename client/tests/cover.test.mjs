import test from 'node:test'
import assert from 'node:assert/strict'
import {adjust,newLayer,validCover} from '../src/v2/cover.mjs'
test('Bounds hold on every screen and resizing never moves another viewport',()=>{
 const n=newLayer('title',[])
 const desktop=n.desktop
 n.phone=adjust(n.phone,100,-50,false)
 assert.deepEqual(n.phone,[14,0,86,20])
 assert.deepEqual(adjust(n.phone,-120,400,true),[14,0,8,100])
 assert.deepEqual(desktop,[7,5,86,20])
 assert.equal(validCover({layers:[n]}),false)
 n.text='नया काम'
 assert.ok(validCover({layers:[n]}))
 const photo={...newLayer('photo',[n]),text:'Handmade'}
 assert.equal(validCover({layers:[n,photo]}),false)
 assert.ok(validCover({layers:[n,photo]},[{src:'uploaded'}]))
})

import {changes,contrast,issues,move,routes,swapBrand} from '../src/v2/composition.mjs'
test('Website sections keep links within available pages and preserve device layouts on brand sync',()=>{
 const profile={website:{pages:[{slug:'page-press'}],booking:true,gallery:true}}
 const a={id:1,page:'about',position:'before',destination:'page-press',design:{layers:[newLayer('title',[]),newLayer('action',[])]}}
 const b={...a,id:2}
 const c={...a,id:3,page:'services'}
 const list=[a,b,c]
 assert.deepEqual(routes(profile),['home','services','about','contact','book','page-press'])
 assert.deepEqual(move(list,1,2),[b,a,c])
 assert.equal(move(list,1,3),list)
 assert.deepEqual(issues(list,profile,{limit:3}),[])
 assert.equal(issues(list,{website:{}},{limit:3}).length,3)
 assert.equal(issues([{...a,destination:'about'}],profile,{limit:3}).length,1)
 const k=swapBrand(a.design,{paper:'#102132',layers:[{kind:'title',color:'#ffffff'}]})
 assert.deepEqual(k.layers[0].phone,a.design.layers[0].phone)
 assert.notEqual(k.layers[0].color,a.design.layers[0].color)
 assert.equal(contrast('#ffffff','#000000'),21)
 const updated={...a.design,layers:a.design.layers.map(n=>({...n,text:'Read',phone:[0,0,80,10]}))}
 assert.equal(changes(a.design,updated).length,4)
 assert.deepEqual(changes(a.design,a.design),[])
})
