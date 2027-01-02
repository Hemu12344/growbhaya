import {randomBytes} from 'node:crypto'
import express from 'express'
import {once} from 'node:events'

export const origin='http://localhost:31749'
const value=()=>randomBytes(24).toString('hex')
const frame='https://accounts.google.com'
const checkout='https://checkout.razorpay.com'

// Local operator only. Never render a password, OTP, card or key form. Only
// the official widget for this step is allowed to run on the page.
export function widget(kind,options,done){
 const app=express(),token=value(),nonce=value()
 const google=kind==='google'
 const script=google?frame+'/gsi/client':checkout+'/v1/checkout.js'
 const external=google?frame:'https://*.razorpay.com'
 const data=JSON.stringify(google?{client_id:options.clientId,nonce:options.nonce,auto_select:false}:
   {key:options.keyId,order_id:options.gatewayOrderId,amount:options.amount,currency:'INR',name:'Growbhaya Test',retry:{enabled:false}}).replaceAll('<','\\u003c')
 const title=google?(options.action==='login'?'Confirm returning sign-in':'Register a test account'):'Checkout in Test mode'
 const note=google?'Use the same Google test account for both steps. The temporary account is deleted at the end.':
   'Use a Razorpay test method for ₹10. Never enter real card details. Refunds are handled separately in your test dashboard.'
 let used=false
 app.disable('x-powered-by')
 app.use((req,res,next)=>{
  res.set({'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin',
   'Cross-Origin-Opener-Policy':'same-origin-allow-popups',
   'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; script-src 'nonce-"+nonce+"' "+script+
     "; style-src 'unsafe-inline' "+external+"; img-src data: "+external+"; frame-src "+external+"; connect-src 'self' "+external})
  if(used||'http://'+req.headers.host!==origin||!['none','same-origin'].includes(req.get('Sec-Fetch-Site')))return res.sendStatus(403)
  next()
 })
 app.get('/',(req,res)=>res.type('html').send(
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>Growbhaya · Private test</title><style>body{margin:0;background:#f5f8f5;color:#15372f;display:grid;min-height:100svh;place-items:center;font:16px/1.55 system-ui}'+
  'main{width:min(460px,93%);padding:clamp(20px,6vw,42px);box-sizing:border-box;background:white;border:1px solid #dbe6de;border-radius:24px}'+
  'b{color:#26715e}h1{font-size:28px;line-height:1.1}p{margin-bottom:28px}button{font:inherit;background:#165040;color:white;padding:12px 19px;border:none;border-radius:12px;cursor:pointer}</style>'+
  '<main><b>Growbhaya · Private test</b><h1>'+title+'</h1><p>'+note+'</p><div id="slot">Loading official widget…</div></main>'+
  '<script src="'+script+'"></script><script nonce="'+nonce+'">'+
  'const slot=document.getElementById("slot");const config='+data+';'+
  'async function send(result){slot.textContent="Checking…";try{const response=await fetch("/result",{method:"POST",headers:{"Content-Type":"application/json","X-Check":"'+token+'"},body:JSON.stringify(result)});if(!response.ok)throw Error();slot.textContent="Response received. Return to your terminal for the result."}catch{slot.textContent="Test expired or interrupted. Check the terminal."}}'+
  'try{slot.textContent="";'+(google?
    'google.accounts.id.initialize({...config,callback:({credential})=>send({credential})});google.accounts.id.renderButton(slot,{theme:"outline",size:"large"});':
    'const button=document.createElement("button");slot.append(button);button.textContent="Open ₹10 test checkout";button.onclick=()=>{button.disabled=true;new Razorpay({...config,handler:r=>send({gatewayOrderId:r.razorpay_order_id,paymentId:r.razorpay_payment_id,signature:r.razorpay_signature})}).open()};')+
  '}catch{slot.textContent="Could not load the official widget."}</script></html>'))
 app.post('/result',(req,res,next)=>{
  if(req.get('Origin')!==origin||req.get('X-Check')!==token||!req.is('application/json'))return res.sendStatus(403)
  next()
 },express.json({limit:14000}),(req,res)=>{
  if(used)return res.sendStatus(409)
  const body=req.body
  const valid=google?typeof body?.credential==='string'&&body.credential.length>0&&body.credential.length<=12000:
   body?.gatewayOrderId===options.gatewayOrderId&&/^pay_[A-Za-z0-9]{1,100}$/.test(body?.paymentId||'')&&/^[a-fA-F0-9]{64}$/.test(body?.signature||'')
  if(!valid)return res.sendStatus(400)
  used=true
  res.once('finish',()=>done(body))
  res.sendStatus(202)
 })
 app.use((_error,_req,res,_next)=>res.sendStatus(400))
 return app
}

export async function interact(kind,options){
 const result=Promise.withResolvers()
 const server=widget(kind,options,result.resolve).listen(31749,'127.0.0.1')
 let timer
 try{
  await once(server,'listening')
  console.log('Open '+origin+' in a new local browser tab for '+(options.action||'Razorpay Test')+'. Expires in 5 minutes.')
  timer=setTimeout(()=>result.reject(Error('Expired')),300000)
  return await result.promise
 }finally{clearTimeout(timer);server.close();server.closeAllConnections()}
}
