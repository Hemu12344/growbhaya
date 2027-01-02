import test from 'node:test'
import assert from 'node:assert/strict'
import {paise,difference} from '../src/v2/workMoney.mjs'

test('work totals compare the selected columns, excluding incomplete records',()=>{
 const rows=[['10.30','10.20'],['','5'],['2',''],['0','1.9'],['1','1']].map((values,id)=>({values,id}))
 assert.equal(paise('0'),0)
 assert.equal(paise('0.001'),null)
 assert.equal(paise('999999.99'),99999999)
 assert.equal(difference(rows,'','1').result.size,0)
 assert.equal(difference(rows,'0','0').result.size,0)
 assert.deepEqual([...difference(rows,'0','1').result],[[0,10],[3,-190],[4,0]])
 assert.equal(difference(rows,'0','1').total,-180)
 assert.equal(difference(rows,'1','0').total,180)
})
