import {readFile} from 'node:fs/promises'
import {enrolled} from '../config/merchantPilot.js'
import {simpleSetupEnabled} from '../config/simpleSetup.js'

// The paired public build supplies the module and CSS URLs. Never fetch an
// arbitrary shell, interpolate Host, or synthesize a URL for an unverified domain.
const origin='https://www.growbhaya.com'
const base=slug=>origin+'/p/'+encodeURIComponent(slug)
const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
const escape=value=>String(value||'').replace(/[&<>"']/g,c=>entities[c])
let cached
async function shell(){
  const expected=process.env.NODE_ENV==='test'?process.env.GITHUB_SHA:process.env.RENDER_GIT_COMMIT
  if(!/^[a-f0-9]{40}$/.test(expected||''))return null
  if(cached?.revision===expected)return cached.html
  const location=process.env.NODE_ENV==='test'?'../../../client/dist/index.html':'../../public/shop-shell.html'
  const html=await readFile(new URL(location,import.meta.url),'utf8').catch(()=>null)
  if(!html?.includes('<meta name="growbhaya-revision" content="'+expected+'">')||
     !html.includes('<div id="root"></div>')||!html.includes('src="/assets/'))return null
  cached={revision:expected,html}
  return html
}
const extraPages=page=>page.website?.enabled?page.website.pages||[]:[]
export function shopHtml(html,page,slug,store,section){
  const extra=extraPages(page).find(p=>p.slug===section)
  if(section&&!extra)return null
  const root=base(slug)
  const url=extra?root+'/'+extra.slug:root
  const {name,location,about,hours,catalogue}=page
  const title=[extra?.title,name,location].filter(Boolean).join(' · ')
  const description=(extra?.description||extra?.intro||about||catalogue.join(', ')).replace(/\s+/g,' ').trim().slice(0,160)
  const schema=extra?{'@context':'https://schema.org','@type':'WebPage',name:extra.title,url,description,
    isPartOf:{'@type':'WebSite',url:root,name}}:{'@context':'https://schema.org','@type':store?'Store':'LocalBusiness',name,url,description,
    ...(location?{address:location}:{})}
  const head=[
    '<link data-shop-head rel="canonical" href="'+url+'">',
    ...Object.entries({title,description,url}).map(([key,value])=>
      '<meta data-shop-head property="og:'+key+'" content="'+escape(value)+'">'),
    '<script data-shop-head type="application/ld+json">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'
  ].join('\n')
  const list='<ul>'+catalogue.map((item,i)=>
    '<li>'+escape(item)+' '+escape(page.prices?.[i])+'</li>').join('')+'</ul>'
  const visit='<p>'+escape(location)+'</p>'+(hours?'<p>'+escape(hours)+'</p>':'')
  const nav=extraPages(page).map(item=>'<a href="'+root+'/'+item.slug+'">'+escape(item.title)+'</a>').join(' ')
  // The live storefront owns availability and prices, not the informational catalogue.
  const featured=extra&&store?extra.blocks.findIndex(block=>block.kind==='catalogue'):-1
  const shopLink='<a href="'+root+'/shop">'+escape(name)+'</a>'
  const inner=extra?'<h1>'+escape(extra.title)+'</h1><p>'+escape(extra.intro)+'</p>'+
    extra.blocks.map((block,i)=>'<section><h2>'+escape(block.heading)+'</h2>'+
      (i===featured?shopLink:block.kind==='catalogue'?list:block.kind==='visit'?visit:'<p>'+escape(block.body)+'</p>')+'</section>').join(''):
    '<h1>'+escape(name)+'</h1>'+visit+'<p>'+escape(about)+'</p>'+list
  const body='<main dir="auto">'+(nav?'<nav><a href="'+root+'">'+escape(name)+'</a> '+nav+'</nav>':'')+inner+'</main>'
  // Function replacements preserve literal dollar signs in merchant text.
  return html.replace(/<title>[^<]*<\/title>/,()=>'<title>'+escape(title)+'</title>')
    .replace(/<meta name="description"[^>]*>/,()=>'<meta name="description" content="'+escape(description)+'">')
    .replace('</head>',()=>head+'\n</head>')
    .replace('<div id="root"></div>',()=>'<div id="root">'+body+'</div>')
}
export function shopDocuments(router,visible,parse){
  const allowed=(req,res,next)=>{
    const {workspaceId,live}=req.listing
    if(!live.industry||!simpleSetupEnabled(workspaceId)||!enrolled(workspaceId,process.env.SHOP_HTML_WORKSPACES))
      return res.sendStatus(404)
    if(process.env.NODE_ENV!=='production')res.set('X-Robots-Tag','noindex, nofollow')
    next()
  }
  const path='/public/:slug/'
  router.get([path+'document',path+'document/:section'],visible,allowed,async(req,res)=>{
    const html=await shell()
    if(!html)return res.status(503).set('Retry-After','120').send('Paired build unavailable')
    const {page,store}=parse(req)
    const output=shopHtml(html,page,req.listing.handle||req.listing.slug,store,req.params.section)
    if(!output)return res.sendStatus(404)
    return res.type('html').send(output)
  })
  router.get(path+'sitemap.xml',visible,allowed,async(req,res)=>{
    if(!await shell())return res.sendStatus(503)
    const url=base(req.listing.handle||req.listing.slug)
    const urls=[url,...extraPages(parse(req).page).map(item=>url+'/'+item.slug)]
    res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>'+
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(x=>'<url><loc>'+x+'</loc></url>').join('')+'</urlset>')
  })
}
