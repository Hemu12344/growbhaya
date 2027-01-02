import {ArrowUpRight,MapPin,Clock3} from 'lucide-react'
import {ShopArt} from './StudioCover'
import {rhythmStyle} from './designStudio.mjs'
import {pageWords} from './storePages.mjs'
import './storePage.css'

export default function StorePage({page,p,go,shop,booking,editing,storefront}){
 const t=pageWords(p.studioLanguage)
 const featured=shop?page.blocks.findIndex(b=>b.kind==='catalogue'):-1
 const cover=p.photos?.[page.photo]
 const destination=shop?'shop':booking?'book':'contact'
 const action=shop?t.more:booking?t.book:t.ask
 function target(key,index=-1){
  if(!editing)return {}
  const edit=()=>editing(key,index)
  return {role:'button',tabIndex:0,onClick:edit,'data-copy':key,
   onKeyDown:e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();edit()}}}
 }
 return <div className="sp" style={rhythmStyle(p.studioRhythm)} data-look={page.look} data-palette={page.palette}>
  <section className="sp-hero">
   <div className="sp-content">
    <span className="sp-kicker">{p.location||p.name}</span>
    <h1 {...target('title')}>{page.title||t.title}</h1>
    {(page.intro||editing)&&<p {...target('intro')}>{page.intro||t.intro}</p>}
    {go(destination,<>{action}<ArrowUpRight size={18}/></>,{className:'sp-action'})}
   </div>
   <div className="sp-visual">{cover?<img src={cover.src} alt={cover.alt||p.name}/>:
    <ShopArt kind={p.industry} style={p.website.design}/>}</div>
  </section>
  {page.blocks.map((block,i)=><section key={i} className="sp-block" data-part={i} data-kind={block.kind}>
   <div className="sp-title"><small>{String(i+1).padStart(2,'0')}</small>
    <h2 {...target('heading',i)}>{block.heading||t.heading}</h2></div>
   {i===featured?<div className="sp-store">{storefront}</div>:block.kind==='catalogue'?<div className="sp-items">{p.catalogue.map((name,j)=>
    <div key={j}><strong>{name}</strong>{p.prices?.[j]&&<span>{p.prices[j]}</span>}</div>)}
    {go(shop?'shop':'services',<>{t.more}<ArrowUpRight size={16}/></>,{className:'sp-link'})}</div>:
    block.kind==='visit'?<div className="sp-visit">
     {p.location&&<p><MapPin size={18}/>{p.location}</p>}
     {p.hours&&<p><Clock3 size={18}/>{p.hours}</p>}
     {go('contact',<>{t.ask}<ArrowUpRight size={16}/></>,{className:'sp-link'})}</div>:
     <p {...target('body',i)}>{block.body||t.body}</p>}
  </section>)}
 </div>
}
