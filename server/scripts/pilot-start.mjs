// Only the isolated Render Blueprint starts here. Never load the app, workers,
// indexes or trial migration until the deployment and database pass preflight.
import {pathToFileURL} from 'node:url'
import mongoose from 'mongoose'
import {pilotStaging} from '../src/config/pilotStaging.js'

const fail=field=>{throw Error('Pilot not started. Check '+field)}
export function pilotEnvironment(env){
  if(env.RENDER!=='true'||env.RENDER_SERVICE_NAME!=='growbhaya-pilot-pr47'||
    env.RENDER_GIT_BRANCH!=='feature/agency-review'||!env.CLIENT_URL?.startsWith('https://pr-47-'))
    fail('service, branch and PR origin')
  if(!env.PILOT_APPROVED_REVISION||env.PILOT_APPROVED_REVISION!==env.RENDER_GIT_COMMIT)
    fail('approved revision')
  const url=URL.parse(env.MONGO_URL)
  if(url?.protocol!=='mongodb+srv:'||!url.username||!url.password||url.port||url.hostname==='localhost')
    fail('dedicated pilot connection')
  const seed=env.PILOT_MFA_SEED||''
  const bytes=Buffer.from(seed,'base64')
  if(bytes.length!==32||bytes.toString('base64')!==seed||env.MFA_ENCRYPTION_KEY||seed===env.JWT_SECRET)
    fail('separate generated signing and MFA secrets')
  const config={...env,MFA_ENCRYPTION_KEY:bytes.toString('hex')}
  if(!pilotStaging(config))fail('pilot safeguards')
  return {database:url.pathname.slice(1),key:config.MFA_ENCRYPTION_KEY}
}

export async function verifyPilotDatabase(db,expected){
  if(!/^growbhaya_pilot_[a-z0-9_]{1,40}$/.test(expected)||db.databaseName!==expected)
    fail('pilot database name')
  const hello=await db.command({hello:1})
  if(!hello.setName||!hello.isWritablePrimary||!hello.logicalSessionTimeoutMinutes)
    fail('writable replica set')
  const status=await db.command({connectionStatus:1})
  const roles=status.authInfo?.authenticatedUserRoles
  if(!Array.isArray(roles)||roles.length!==1||roles[0]?.db!==expected||roles[0].role!=='readWrite')
    fail('one readWrite role on the pilot database only')
}

async function start(){
  const {database,key}=pilotEnvironment(process.env)
  let client
  try{
    client=new mongoose.mongo.MongoClient(process.env.MONGO_URL,{serverSelectionTimeoutMS:12000})
    await client.connect()
    await verifyPilotDatabase(client.db(),database)
  }catch{
    // Connection exceptions can contain addresses and credentials.
    fail('replica set, database and restricted account')
  }finally{
    await client?.close()
  }
  process.env.MFA_ENCRYPTION_KEY=key
  delete process.env.PILOT_MFA_SEED
  await import('../src/server.js')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  start().catch(error=>{
    console.error(error.message?.startsWith('Pilot not started.')?error.message:'Pilot startup failed.')
    process.exitCode=1
  })
}
