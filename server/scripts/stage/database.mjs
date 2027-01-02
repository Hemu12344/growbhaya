import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomBytes} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import mongoose from 'mongoose'
import {verifyPilotDatabase} from '../pilot-start.mjs'

const secret = () => randomBytes(32).toString('hex')
const port = 27179
const host = '127.0.0.1:' + port
const set = 'stage' + secret().slice(0,10)
const name = 'growbhaya_pilot_' + secret().slice(0,16)
const root = secret()
const password = secret()
export const uri = 'mongodb://review:' + password + '@' + host + '/' + name +
  '?replicaSet=' + set + '&authSource=' + name
const options = {serverSelectionTimeoutMS:15000, maxPoolSize:6}
async function bootstrap(address, task) {
  const client = new mongoose.mongo.MongoClient(address, options)
  try {
    await client.connect()
    await task(client)
  } finally { await client.close() }
}

export async function startDatabase() {
  const folder = await mkdtemp(join(tmpdir(), 'growbhaya-review-'))
  const key = join(folder, 'key')
  await writeFile(key, randomBytes(64).toString('base64'), {mode:0o600})
  const child = spawn(fileURLToPath(new URL('../../node_modules/mongod',import.meta.url)), [
    '--bind_ip','127.0.0.1','--port',String(port),'--dbpath',folder,'--replSet',set,
    '--keyFile',key,'--wiredTigerCacheSizeGB','0.25','--oplogSize','50','--quiet',
    '--setParameter','diagnosticDataCollectionEnabled=false'
  ], {stdio:'ignore',env:{PATH:process.env.PATH}})
  let closing = false
  const stopped = once(child, 'close').catch(() => {})
  stopped.then(() => {
    if (!closing) {
      console.error('Temporary database exited.')
      process.exit(1)
    }
  })
  const stop = async () => {
    if (closing) return
    closing = true
    await mongoose.disconnect().catch(()=>{})
    child.kill('SIGTERM')
    await stopped
    await rm(folder,{force:true,recursive:true})
  }
  process.once('exit', () => child.kill('SIGTERM'))
  try {
    // Localhost exception applies only before the first administrator exists.
    await bootstrap('mongodb://' + host + '/?directConnection=true', async client => {
      const db = client.db('admin')
      await db.command({replSetInitiate:{_id:set,members:[{_id:0,host}]}})
      for(let i=0;i<150;i++){
        const hello = await db.command({hello:1})
        if (hello.isWritablePrimary && hello.setName===set) break
        await wait(100)
      }
      await db.command({createUser:'bootstrap',pwd:root,roles:['root']})
    })
    await bootstrap('mongodb://bootstrap:' + root + '@' + host + '/admin?replicaSet=' + set, async client => {
      await client.db(name).command({createUser:'review',pwd:password,roles:['readWrite']})
    })
    await mongoose.connect(uri,options)
    await verifyPilotDatabase(mongoose.connection.db,name)
    const probe = mongoose.connection.db.collection('startup')
    await mongoose.connection.transaction(async session=>{
      await probe.insertOne({ok:true},{session})
      await probe.deleteOne({ok:true},{session})
    })
    return stop
  } catch(error) {
    await stop()
    throw error
  }
}
