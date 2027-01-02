import {publicOrigin} from '../publicOrigin.mjs'

// Use the canonical handle supplied with the published record, never a query
// parameter or a dashboard object. Transactional pages must not be indexed.
const sections={about:'About',contact:'Contact',shop:'Shop',services:'Products & services',gallery:'Gallery',faq:'FAQ'}
export function publicationInfo(page,section,origin){
  const root=publicOrigin(origin)+'/p/'+encodeURIComponent(page.canonicalShop)
  const home=!section||section==='home'
  const custom=page.website?.enabled&&page.website.pages?.find(item=>item.slug===section)
  const label=custom?.title||(Object.hasOwn(sections,section)?sections[section]:'')
  const url=label?root+'/'+section:root
  const title=[label,page.name,page.location].filter(Boolean).join(' · ')
  const description=(custom?.description||custom?.intro||page.about||page.catalogue.join(', ')).replace(/\s+/g,' ').trim().slice(0,160)
  const schema=home?{
    '@context':'https://schema.org','@type':page.storeEnabled?'Store':'LocalBusiness',
    name:page.name,url:root,description,...(page.location?{address:page.location}:{})
  }:custom?{'@context':'https://schema.org','@type':'WebPage',name:custom.title,url,description,
    isPartOf:{'@type':'WebSite',url:root,name:page.name}}:null
  return {url,title,description,schema,noindex:!home&&!label||publicOrigin(origin)!=='https://www.growbhaya.com'}
}

export function applyPublicationInfo(page,section,origin){
  const info=publicationInfo(page,section,origin)
  const undo=[]
  const add=(type,attrs,text)=>{
    const el=document.createElement(type)
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
    if(text)el.textContent=text
    document.head.append(el)
    undo.push(()=>el.remove())
  }
  const old=document.title
  document.title=info.title
  const description=document.head.querySelector('meta[name="description"]')
  if(description){
    const original=description.content
    description.content=info.description
    undo.push(()=>{description.content=original})
  }else add('meta',{name:'description',content:info.description})
  if(info.noindex)add('meta',{name:'robots',content:'noindex, nofollow'})
  add('link',{rel:'canonical',href:info.url})
  for(const key of ['title','url','description'])add('meta',{property:'og:'+key,content:info[key]})
  if(info.schema)add('script',{type:'application/ld+json'},JSON.stringify(info.schema).replaceAll('<','\\u003c'))
  return ()=>{document.title=old;for(const remove of undo)remove()}
}
