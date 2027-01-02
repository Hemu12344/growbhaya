import {test} from 'node:test'
import assert from 'node:assert/strict'
import {prepareImport} from '../src/desks/searchImport.mjs'
const rows='\uFEFFDate,Clicks,Impressions,CTR,Position\r\n2026-03-02,1,"1,234",0.08%,2.34\r\n2026-01-20,0,0,0%,0\r\n2026-03-01,0,0,0%,0'
const header='Top queries,Clicks,Impressions,CTR,Position\n'
test('owner preview bounds the chart by calendar, supports spreadsheets, BOM and valid zero',()=>{
 const {data}=prepareImport(rows,'',7)
 assert.equal(data.dates.length,2)
 assert.equal(data.dates[0].position,null)
 assert.equal(data.dates[1].impressions,1234)
 assert.equal(data.end,'2026-03-02')
 assert.equal(prepareImport('Date\tClicks\tImpressions\tPosition\n2026-01-01\t1\t1\t1','',7).data.dates.length,1)
})
test('query preview parses quotes, filters sensitive values, duplicates and caps at 20',()=>{
 const terms=['"hi, ""art"""','art store','ART   STORE','otp code','+test','private@example.org','<script>','1234567890']
 const result=prepareImport(rows,header+terms.map(t=>t+',2,200,1%,3').join('\n'),7)
 assert.deepEqual(result.data.queries.map(q=>q.term),['hi, "art"','art store'])
 assert.equal(result.skipped,6)
 assert.equal(prepareImport(rows,header+Array.from({length:23},(_,i)=>'item '+i+',1,20,5%,2').join('\n'),7).data.queries.length,20)
})
test('reject malformed exports rather than coercing blanks, percentages or bad dates',()=>{
 for(const value of [rows.replace('03-02','02-30'),rows.replace('03-02','03-01'),rows.replace('Clicks','Date'),
  rows.replace('1,234',''),rows.replace('1,234','1%'),rows+'"\n',rows.replace(',1,',',-1,'),rows.replace(',1,',',2000,')]){
  assert.throws(()=>prepareImport(value,'',7))
 }
})

import {searchSummary} from '../src/desks/searchSummary.mjs'
test('standalone summary only contains aggregates and escapes user-controlled fields',()=>{
 const period={start:'2026-01-01',end:'2026-01-07',totals:{clicks:20,impressions:300,position:7.2,ctr:6.67}}
 const report={source:'upload',current:period,previous:{...period,totals:null},keywords:[{term:'private topic'}]}
 const page=searchSummary({report,property:'<script>alert(0)</script>',rivals:{own:{mentions:1,total:3},rivals:[{name:'A&B',mentions:2,total:3}],gaps:[{question:'private question'}]}})
 assert.doesNotMatch(page,/<script|private|undefined|NaN/)
 assert.match(page,/A&amp;B/)
 assert.match(page,/OWNER CSV/)
 assert.match(page,/6\.67/)
})
