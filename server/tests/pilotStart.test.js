import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {pilotEnvironment,verifyPilotDatabase} from '../scripts/pilot-start.mjs'

const name='growbhaya_pilot_47'
const env={
  RENDER:'true',RENDER_SERVICE_NAME:'growbhaya-pilot-pr47',RENDER_GIT_BRANCH:'feature/agency-review',
  GROWBHAYA_PILOT_STAGING:'true',NODE_ENV:'staging',RANKAI_BILLING_MODE:'test',
  PILOT_APPROVED_REVISION:'b'.repeat(40),RENDER_GIT_COMMIT:'b'.repeat(40),
  CLIENT_URL:'https://pr-47-example--growbhaya-b9nwrd.amplify.app',
  JWT_SECRET:randomBytes(32).toString('base64'),PILOT_MFA_SEED:randomBytes(32).toString('base64'),
  MONGO_URL:'mongodb+srv://user:private@db.invalid/'+name+'?retryWrites=true&w=majority',
}
test('Render pilot binds the PR, approved revision and generated keys before loading any worker',()=>{
  const {key,database}=pilotEnvironment(env)
  assert.equal(database,name)
  assert.equal(Buffer.from(key,'hex').toString('base64'),env.PILOT_MFA_SEED)
  for(const change of [
    {RENDER_SERVICE_NAME:'ranker-ai-backend'},{RENDER_GIT_BRANCH:'main'},{RENDER:'false'},
    {CLIENT_URL:env.CLIENT_URL.replace('47','48')},{PILOT_APPROVED_REVISION:'c'.repeat(40)},
    {GROWBHAYA_PILOT_STAGING:'false'},{PILOT_MFA_SEED:env.JWT_SECRET},{PILOT_MFA_SEED:'broken'},
    {MONGO_URL:env.MONGO_URL.replace(name,'production')},{MONGO_URL:'mongodb://127.0.0.1/'+name},
    {MONGO_URL:env.MONGO_URL.replace('user:private@','')},{STORE_LIVE_CHECKOUT:'true'},{SMS_LIVE_APPROVED:'true'}
  ])assert.throws(()=>pilotEnvironment({...env,...change}),e=>!e.message.includes('private'))
})
test('preflight is read-only and refuses broad roles or a standalone database',async()=>{
  const hello={setName:'rs0',logicalSessionTimeoutMinutes:30,isWritablePrimary:true}
  const self={db:name,role:'readWrite'}
  const calls=[]
  const db=(roles,overrides={})=>({databaseName:name,async command(command){
    calls.push(command)
    return command.hello?{...hello,...overrides}:{authInfo:{authenticatedUserRoles:roles}}
  }})
  await verifyPilotDatabase(db([self]),name)
  assert.deepEqual(calls,[{hello:1},{connectionStatus:1}])
  for(const roles of [[],[self,{db:'admin',role:'readWriteAnyDatabase'}],[{db:name,role:'read'}],[{db:'other',role:'readWrite'}]])
    await assert.rejects(verifyPilotDatabase(db(roles),name),/role/)
  for(const overrides of [{setName:null},{isWritablePrimary:false},{logicalSessionTimeoutMinutes:null}])
    await assert.rejects(verifyPilotDatabase(db([self],overrides),name),/replica set/)
  await assert.rejects(verifyPilotDatabase(db([self]),'another_database'),/database name/)
})
