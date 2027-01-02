// Dedicated Cloudflare for SaaS fallback origin. Run the worker before the ASSETS binding.
const methods={
 GET:/^(?:|\/buyer|\/products(?:\/[a-f0-9]{24}\/photo)?)$/,
 POST:/^\/(?:visit|enquiries|quote|orders(?:\/(?:status|track|feedback|return))?|bookings(?:\/status)?|buyer\/(?:code|verify|logout)|payment\/(?:start|status|verify))$/,
 PUT:/^\/buyer\/address$/
}
const denied=()=>new Response('Unavailable',{status:404,headers:{'Cache-Control':'no-store'}})
export async function serve(request,env,http=fetch){
 const url=new URL(request.url)
 if(url.protocol!=='https:'||url.port||!Object.hasOwn(methods,request.method)||
   !/^[a-z0-9.-]+$/.test(url.hostname)||/(^|\.)growbhaya\.com$/.test(url.hostname)||
   !/^https:\/\/[a-z0-9-]+\.(growbhaya\.com|onrender\.com)$/.test(env.API_ORIGIN))return denied()
 const api=env.API_ORIGIN+'/api'
 if(request.method==='GET'&&/^\/assets\/[a-zA-Z0-9_.-]+\.(js|css|svg|woff2|png)$/.test(url.pathname))
  return env.ASSETS.fetch(new Request(url.origin+url.pathname))
 const response=await http(api+'/operations/resolve/'+url.hostname,{redirect:'error',signal:AbortSignal.timeout(4500)})
 const slug=response.ok&&(await response.json()).slug
 if(!slug||!/^[a-f0-9]{24}$/.test(slug))return denied()
 const prefix='/presence/public/'+slug
 const base='/p/'+slug
 if(url.pathname==='/'&&request.method==='GET')return new Response(null,{status:302,headers:{Location:url.origin+base,'Cache-Control':'no-store'}})
 if(request.method==='GET'&&(url.pathname===base||url.pathname.startsWith(base+'/')&&/^[a-zA-Z0-9_-]{1,90}$/.test(url.pathname.slice(base.length+1)))){
  const page=await env.ASSETS.fetch(new Request(url.origin+'/domain.html'))
  if(!page.ok)return denied()
  return new Response(page.body,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
   'Content-Security-Policy':"base-uri 'none'; frame-ancestors 'none'; object-src 'none'; script-src 'self' https://checkout.razorpay.com",
   'Referrer-Policy':'strict-origin-when-cross-origin','X-Content-Type-Options':'nosniff'}})
 }
 const path=url.pathname
 if(!path.startsWith('/api'+prefix)||!methods[request.method].test(path.slice(4+prefix.length)))return denied()
 if(request.method!=='GET'&&(request.headers.get('Origin')!==url.origin||
   !/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||'')))return denied()
 const headers=new Headers({'Content-Type':'application/json'})
 const token=request.headers.get('X-Store-Session')
 if(token&&/^[a-f0-9]{64}$/.test(token))headers.set('X-Store-Session',token)
 const out=await http(env.API_ORIGIN+path+url.search,{method:request.method,headers,body:request.body,
  redirect:'error',signal:AbortSignal.timeout(24000)})
 const type=out.headers.get('Content-Type')||''
 if(!/^(application\/json|image\/(png|webp|jpeg)|text\/plain)(;|$)/i.test(type))return denied()
 return new Response(out.body,{status:out.status,headers:{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
}
export default {async fetch(request,env){
 try{return await serve(request,env)}
 catch{return new Response('Temporarily unavailable',{status:503})}
}}
