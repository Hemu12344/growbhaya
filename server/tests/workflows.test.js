import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import express from 'express'
import request from 'supertest'
import router from '../src/routes/workflows.js'
import {workflow,record,workRequest,mutation,revise} from '../src/services/workflows.js'

const design={title:'Work',stages:['Accepted','Done'],fields:[{kind:'amount',label:'Quote'},{kind:'date',label:'Check'}]}
const row={id:randomUUID(),title:'First request',lead:'',stage:0,due:'',values:['0.10','2028-02-29']}
const board={design,rows:[row]}
test('instructions, AI proposals and owner input use narrow schemas',()=>{
 const approval={provider:'gemini',version:'a'.repeat(20),consent:true}
 for(const brief of ['Account number','KYC','पासवर्ड','customer@example.com','1234 5678 9012','<a>','aaaab1234C','API key'])
  assert.equal(workRequest.safeParse({brief,language:'hi',approval}).success,false)
 assert.ok(workRequest.safeParse({brief:'काम मिलने से पूरा होने तक',language:'hi',approval}).success)
 for(const patch of [{stages:['Review',' review ']},{stages:['Done']},{fields:[{kind:'file',label:'Document'}]},
  {fields:[{kind:'text',label:'Aadhaar'}]},{rows:[row]},{action:'publish'},{code:'anything'}])
  assert.equal(workflow.safeParse({...design,...patch}).success,false)
 assert.ok(workflow.safeParse(design).success)
 assert.equal(record.safeParse({...row,due:'2027-02-29'}).success,false)
 for(const approved of [false,undefined,'true'])assert.equal(mutation.safeParse({action:'add',revision:1,row,approved}).success,false)
})
test('only declared fields and steps can be written and previous data cannot be reinterpreted',()=>{
 for(const values of [['-1',''],['0.001',''],['1000000',''],['3','2026-02-29'],['1']])
  assert.equal(revise(board,{action:'edit',row:{...row,values}}),null)
 assert.equal(revise(board,{action:'edit',row:{...row,stage:2}}),null)
 assert.equal(revise(board,{action:'add',row}),null)
 assert.equal(revise(board,{action:'remove',id:randomUUID()}),null)
 assert.equal(revise(board,{action:'remove',id:row.id}).rows.length,0)
 assert.equal(revise({...board,rows:Array(250).fill(row)},{action:'add',row:{...row,id:randomUUID()}}),null)
 for(const patch of [{stages:['New','Done']},{stages:[...design.stages,'Closed']},{fields:[]},{fields:[...design.fields].reverse()}])
  assert.equal(revise(board,{action:'update',design:{...design,...patch}}),null)
 const next=revise(board,{action:'update',design:{...design,fields:[...design.fields,{kind:'choice',label:'Approved'}]}})
 assert.deepEqual(next.rows[0].values,['0.10','2028-02-29',''])
 assert.equal(row.values.length,2)
})
test('work desk refuses reading and writing without a verified owner in the correct workspace',async()=>{
 const scope={workspaceId:'one',workspace:{_id:'one',owner:'owner'},user:{_id:'owner',emailVerified:true},workspaceRole:'owner'}
 for(const override of [{workspaceRole:'member'},{workspaceRole:'admin'},{workspaceId:'two'},
  {user:{_id:'owner',emailVerified:false}},{user:{_id:'another',emailVerified:true}}]){
  const app=express()
  app.use((req,res,next)=>{Object.assign(req,scope,override);next()},router)
  const path='/'+'a'.repeat(24)
  await request(app).get(path).expect('Cache-Control','private, no-store').expect(403)
  await request(app).put(path+'/board').expect(403)
  await request(app).post(path+'/propose').expect(403)
 }
})
