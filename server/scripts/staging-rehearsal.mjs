// Test-only proof of the paired build and actual staging middleware. All HTTP
// requests go to loopback. No hosted check status is created or changed.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import {execFileSync} from 'node:child_process'
import {mkdtempDisposable} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import express from 'express'
import mongoose from 'mongoose'
import {checkStage} from './pilot-status.mjs'
import {pilotStaging} from '../src/config/pilotStaging.js'
import {pilotContext} from '../src/services/pilotObservation.js'

assert.equal(process.env.NODE_ENV,'test')
const sha=process.env.GITHUB_SHA
assert.match(sha,/^[a-f0-9]{40}$/)
const random=()=>randomBytes(32).toString('hex')
const dir=await mkdtempDisposable(join(tmpdir(),'growbhaya-staging-'))
const client=fileURLToPath(new URL('../../client/',import.meta.url))
const origin='https://pr-47-fixture--growbhaya-b9nwrd.amplify.app'
const staging='https://growbhaya-isolated-fixture.onrender.com'
const database='growbhaya_pilot_'+random().slice(0,24)
const uri='mongodb://127.0.0.1:27017/'+database+'?replicaSet=rs0'
let server
try{
  execFileSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',dir.path],{
    cwd:client,timeout:120000,stdio:'pipe',env:{PATH:process.env.PATH,NODE_ENV:'production',
      AWS_COMMIT_ID:sha,VITE_QUICK_SIGNUP:'true',VITE_PREVIEW_API_URL:staging+'/api'},
  })
  process.env={PATH:process.env.PATH,NODE_ENV:'staging',RENDER:'true',RENDER_GIT_COMMIT:sha,
    GROWBHAYA_PILOT_STAGING:'true',CLIENT_URL:origin,MONGO_URL:uri,JWT_SECRET:random(),
    MFA_ENCRYPTION_KEY:random(),RANKAI_BILLING_MODE:'test',PILOT_OBSERVATIONS_MODE:'rehearsal'}
  assert.ok(pilotStaging())
  assert.equal(pilotContext('a'.repeat(24)).mode,'rehearsal')
  const {default:api}=await import('../src/app.js')
  await mongoose.connect(uri,{serverSelectionTimeoutMS:12000})
  assert.equal(mongoose.connection.name,database)
  const app=express()
  app.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res):next())
  app.use(express.static(dir.path))
  app.get('/*path',(_,res)=>res.sendFile(join(dir.path,'index.html')))
  server=app.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  const request=(path,opts)=>{
    const u=new URL(path)
    assert.equal(u.origin,u.pathname.startsWith('/api/')?staging:origin)
    assert.ok(['GET','OPTIONS'].includes(opts.method||'GET'))
    return fetch(base+u.pathname,opts)
  }
  await checkStage(origin,staging,sha,request)
  const options=await (await fetch(base+'/api/site')).json()
  assert.equal(options.phoneOptions,undefined)
  assert.equal(options.loginMethods.mobile,false)
  assert.equal((await fetch(base+'/api/platform/pilot')).status,401)
  console.log('PASS: isolated staging middleware and split preview build, seven routes, same revision, restricted origins, paid delivery off')
}finally{
  if(server)await new Promise(resolve=>server.close(resolve))
  if(mongoose.connection.name===database&&mongoose.connection.readyState===1)await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
  await dir.remove()
}
