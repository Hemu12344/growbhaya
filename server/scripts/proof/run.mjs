// No credentials in arguments, URLs or result output. One action per process.
import {eligible,inventory,plan} from './config.mjs'
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'

async function ask(prompt,ms){
 const terminal=createInterface({input:process.stdin,output:new Writable({write(_s,_e,cb){cb()}}),terminal:true,historySize:0})
 try{
  process.stdout.write(prompt)
  return await terminal.question('',{signal:AbortSignal.timeout(ms)})
 }finally{terminal.close();process.stdout.write('\n')}
}

async function execute(cfg){
 // Never run a real-provider check against an existing app, DB or ambient
 // production keys. The sandbox is local and all app identifiers are random.
 for(const k of Object.keys(process.env))if(!['NODE_ENV','PATH','TMPDIR','LANG','TZ'].includes(k))delete process.env[k]
 const {random,delivery,checkout,signIn,whatsapp,generation}=await import('./actions.mjs')
 const {interact}=await import('./browser.mjs')
 if(cfg.name==='delivery')return delivery(cfg)
 if(cfg.name==='razorpay'){
  if(!process.stdin.isTTY)throw Error()
  return checkout(cfg,interact,async()=>{
    const ack=await ask('Capture verified. Refund only this ₹10 test payment in the Razorpay Test dashboard. Type CHECK after it is processed. ',600000)
    if(ack!=='CHECK')throw Error()
  })
 }
 Object.assign(process.env,{JWT_SECRET:random(),OTP_ENROLLMENT:'off',GUIDED_REGISTRATION:'true',
   SIGNUP_EMAIL_OTP:'true',AI_PROVIDER_MODE:'hold',STORE_LIVE_CHECKOUT:'false'})
 const {startDatabase}=await import('../stage/database.mjs')
 const {privateApi}=await import('./app.mjs')
 const stop=await startDatabase()
 const shutdown=()=>stop().finally(()=>process.exit(2))
 process.once('SIGINT',shutdown)
 process.once('SIGTERM',shutdown)
 try{
  return await privateApi(async(app,api)=>{
   if(cfg.name==='google')return signIn(cfg,api,interact)
   if(cfg.name==='whatsapp'){
    if(!process.stdin.isTTY||await ask('Send one authentication code to the consented test device? Type SEND to confirm. ',60000)!=='SEND')throw Error()
    return whatsapp(cfg,app,api,()=>ask('Enter the test code here only. Input is hidden. ',180000))
   }
   return generation(cfg,api)
  })
 }finally{
  process.off('SIGINT',shutdown)
  process.off('SIGTERM',shutdown)
  await stop()
 }
}

async function main(){
 if(!eligible(process.env)){
  console.error('Blocked. Use a clean private Node test process without application or deployment credentials.')
  process.exitCode=2
  return
 }
 const args=process.argv.slice(2)
 if(!args.length){
  console.log(JSON.stringify(inventory(process.env),null,2))
  process.exitCode=2 // an inventory never proves an outcome
  return
 }
 const cfg=args.length===2&&args[1]==='--approve-test'&&plan(args[0],process.env)
 if(!cfg){
  console.error('Blocked. Missing valid action, dedicated test configuration or approval. No provider request sent.')
  process.exitCode=2
  return
 }
 const evidence=await execute(cfg)
 console.log(JSON.stringify({action:cfg.name,checkedAt:new Date().toISOString(),evidence}))
}
main().catch(()=>{
 console.error('Unverified. Review setup, provider activity and any charge or pending result before starting another test.')
 process.exitCode=1
})
