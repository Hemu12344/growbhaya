import test from 'node:test'
import assert from 'node:assert/strict'
import {portfolioRows,deltaText} from '../src/desks/portfolio.mjs'

const row=(name,city,current,previous,visibility,ready=false)=>({ready,snapshot:{
  name,city,leads:{current,previous,won:current?1:0},visibility,openActions:0,
}})
const items=[
  row('West','Pune',2,1,{answers:10,hits:2},true),
  row('Central','Jaipur',0,2,null),
  row('East','Pune',1,1,{answers:1,hits:0}),
]
test('portfolio ranks drops first without mutating results or averaging AI percentages',()=>{
  const {cities,rows,totals}=portfolioRows(items)
  assert.deepEqual(cities,['Jaipur','Pune'])
  assert.equal(items[0].snapshot.name,'West')
  assert.deepEqual(rows.map(r=>r.snapshot.name),['Central','East','West'])
  assert.deepEqual(totals,{current:3,previous:4,won:2,answers:11,hits:2,covered:2,pending:2})
  assert.deepEqual([-1,0,1].map(deltaText),['-1','0','+1'])
})
test('city and approval filters scope the sums, missing AI data is different from no mentions',()=>{
  assert.deepEqual(portfolioRows(items,'Pune','pending').rows,[items[2]])
  assert.equal(portfolioRows(items,'Pune','pending').totals.covered,1)
  assert.equal(portfolioRows(items,'Pune','missing').rows.length,0)
  assert.deepEqual(portfolioRows(items,'','missing').rows,[items[1]])
  assert.equal(portfolioRows(items,'','falling').totals.previous,2)
  assert.equal(portfolioRows([]).totals.current,0)
})

import {editionSelection,inkFor,completedWork} from '../src/desks/edition.mjs'
test('a private edition never changes the live portfolio or clears an outstanding team check',()=>{
  const base={...items[0],assigned:true}
  const studio={draft:{snapshot:items[1].snapshot,ready:false},checkRequired:true}
  assert.equal(editionSelection(base,studio,false),base)
  const draft=editionSelection(base,studio,true)
  assert.equal(draft.snapshot.name,'Central')
  assert.equal(draft.needsCheck,true)
  assert.equal(base.snapshot.name,'West')
  assert.equal(editionSelection(base,{...studio,checkedAt:'2026-01-01'},true).needsCheck,false)
  assert.deepEqual(portfolioRows([base,items[1]],'','assigned').rows,[base])
  assert.equal(inkFor('__proto__'),inkFor('lagoon'))
  assert.equal(completedWork([{count:2},{count:3}]),5)
})
