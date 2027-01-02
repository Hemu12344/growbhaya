import {createServer} from 'node:http'
import {once} from 'node:events'
import request from 'supertest'
import {random} from './actions.mjs'

// Supertest's default listener would otherwise expose the entire application.
export async function privateApi(run){
 if(process.env.NODE_ENV!=='test'||process.env.RENDER)throw Error('Isolated tests only')
 const {default:app}=await import('../../src/app.js')
 const access=random()
 const server=createServer((req,res)=>{
  if(req.headers['x-private-run']!==access){res.writeHead(404);res.end();return}
  delete req.headers['x-private-run']
  app(req,res)
 })
 server.listen(0,'127.0.0.1')
 try{
  await once(server,'listening')
  const local=request(server)
  const api=Object.fromEntries(['get','post'].map(verb=>[verb,path=>local[verb](path).set('X-Private-Run',access)]))
  return await run(app,api)
 }finally{
  server.close()
  server.closeAllConnections()
 }
}
