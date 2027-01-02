import {useState,useRef,useEffect} from 'react'
import {ArrowRight,ArrowUpRight,Check,ChevronDown,Heart,Menu,Minus,Plus,Search,ShoppingBag,X} from 'lucide-react'
import {filterStoreProducts,productCategories,productDisplayName} from '../experienceTools.mjs'
import {collectionMoney as money,selection,collectionWords,collectionGroups} from './collection.mjs'
import './collection.css'

function Drawer({name,close,children}){
 const ref=useRef(null)
 useEffect(()=>{
  const node=ref.current
  node.showModal()
  return ()=>node.close()
 },[])
 return <dialog ref={ref} aria-label={name} className="cc-dialog"
   onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div className="cc-panel">{children}</div>
 </dialog>
}

export function Collection({profile:p,products,cart,change,go,pages=[],image,cover,ids,toggle,preview=false,more=false,checkout}){
 const [localIds,remember]=useState([])
 const saved=ids||localIds
 const favourite=toggle||(id=>remember(list=>list.includes(id)?list.filter(k=>k!==id):[...list,id]))
 const t=collectionWords(p.studioLanguage)
 const [category,filter]=useState(''),[sort,order]=useState('featured')
 const [query,search]=useState(''),[only,stars]=useState(false)
 const [sheet,open]=useState(''),[product,pick]=useState(null)
 const grid=useRef(null)
 const filtered=filterStoreProducts(products,query,sort,category)
 const groups=collectionGroups(filtered,saved,only)
 const {lines,count,total,missing}=selection(products,cart)
 const photo=p.photos?.[p.website.visual?.photo??0]
 const focus=p.website.visual?.focus||'center'
 const name=p.name
 const current=products.find(row=>row._id===product)
 const options=current?collectionGroups(products,[],false).find(g=>g.options.includes(current)).options:[]
 const limit=preview?10:100
 const full=row=>cart[row._id]>=limit||(!cart[row._id]&&lines.length>=20)
 const picture=row=>image?.(row)||(row.photo?<img src={row.photo} alt={row.name} loading="lazy"/>:<span className="cc-empty-art">{row.name}</span>)
 const goGrid=()=>{open('');grid.current?.scrollIntoView({block:'start'});grid.current?.focus({preventScroll:true})}
 function reset(){filter('');stars(false);search('');order('featured')}
 function detail(row){pick(row._id);open('product')}
 function add(row){if(row.inStock&&!full(row)){change(row._id,1);open('bag')}}
 function like(row){
  const active=saved.includes(row._id)
  return <button type="button" aria-label={t.save+' · '+productDisplayName(row)} aria-pressed={active} className="cc-like"
    onClick={()=>favourite(row._id)}><Heart size={18} fill={active?'currentColor':'none'}/></button>
 }
 const heading={product:current?.name||t.view,menu:t.more,bag:t.bag,search:t.search}
 const action=(id,label,props)=>go(id,label,{...props,onClick:()=>open('')})
 return <div className="cc" data-theme-name={p.theme}>
  <header className="cc-head">
   <div className="cc-nav">
    <button type="button" aria-label={t.more} onClick={()=>open('menu')}><Menu size={20}/></button>
    <button type="button" onClick={()=>{reset();goGrid()}}>{t.shop}</button>
    {action('about',t.story)}
   </div>
   <strong className="cc-wordmark">{name}</strong>
   <div className="cc-tools">
    <button type="button" aria-label={t.search} onClick={()=>open('search')}><Search/></button>
    <button type="button" aria-pressed={only} aria-label={t.saved} onClick={()=>{reset();stars(!only);goGrid()}}><Heart fill={only?'currentColor':'none'}/></button>
    <button type="button" aria-label={t.bag+' · '+count} onClick={()=>open('bag')}><ShoppingBag/><span>{count}</span></button>
   </div>
  </header>
  <section className="cc-hero">
   {cover||(photo&&<img src={photo.src} alt={photo.alt||''} style={{objectPosition:focus}}/>)}
   <div className="cc-copy">
    {p.location&&<span>{p.location}</span>}
    <h1>{p.website.headline||name}</h1>
    {(p.website.tagline||p.about)&&<p>{p.website.tagline||p.about}</p>}
    <button type="button" onClick={()=>{reset();goGrid()}}>{t.explore}<ArrowRight size={17}/></button>
   </div>
  </section>
  <section className="cc-list" ref={grid} tabIndex={-1}>
   <div className="cc-top"><h2>{only?t.saved:t.title}</h2>
    <label>{t.sort}<ChevronDown size={16}/><select aria-label={t.sort} value={sort} onChange={e=>order(e.target.value)}>
     <option value="featured">{t.sort}</option><option value="price-low">{t.low}</option><option value="price-high">{t.high}</option>
    </select></label>
   </div>
   <div className="cc-tabs">
    {['',...productCategories(products)].map(c=><button type="button" key={c} aria-pressed={c===category} onClick={()=>filter(c)}>{c||t.all}</button>)}
    {query&&<button type="button" onClick={()=>search('')}>{query}<X size={15}/></button>}
   </div>
   {preview&&<p>{t.preview}{more?' · '+t.limit:''}</p>}
   {groups.length===0&&<div className="cc-nothing" role="status"><p>{preview&&!products.length?t.addStock:t.empty}</p>
    {!!products.length&&<button type="button" onClick={reset}>{t.reset}<ArrowRight size={15}/></button>}</div>}
   <div className="cc-products">
    {groups.map(group=>{
     const row=(only&&group.options.find(x=>saved.includes(x._id)))||group.options.find(x=>x.inStock)||group.options[0]
     return <article key={group.key}>
      <button type="button" className="cc-card" aria-label={t.view+' · '+row.name} onClick={()=>detail(row)}>
       <span className="cc-photo">{picture(row)}</span>
       <span className="cc-meta"><strong>{group.name}</strong><span>{row.inStock?money(row.priceMinor):t.sold}</span></span>
      </button>
      {like(row)}
      <button type="button" className="cc-quick" aria-label={t.add+' · '+row.name} disabled={!row.inStock||full(row)}
       onClick={()=>group.options.length>1?detail(row):add(row)}><Plus size={18}/></button>
     </article>
    })}
   </div>
  </section>
  <footer className="cc-foot"><b>{name}</b>{action('about',t.story)}{action('contact',t.contact)}{pages.filter(([id])=>['account','track','policies'].includes(id)).map(([id,label])=><span key={id}>{action(id,label)}</span>)}</footer>
  {sheet&&<Drawer key={sheet} name={heading[sheet]} close={()=>open('')}>
   <div className="cc-bar"><span>{heading[sheet]}</span><button type="button" aria-label={t.close} onClick={()=>open('')}><X/></button></div>
   {sheet==='menu'&&<div className="cc-links">{pages.map(([id,label])=><div key={id}>{action(id,<>{label}<ArrowUpRight size={17}/></>)}</div>)}
    <button type="button" onClick={()=>{reset();stars(true);goGrid()}}>{t.saved}<Heart size={18}/></button></div>}
   {sheet==='search'&&<form onSubmit={e=>{e.preventDefault();filter('');stars(false);goGrid()}}>
    <input type="search" aria-label={t.search} placeholder={t.search} autoFocus maxLength={90} value={query} onChange={e=>search(e.target.value)}/>
    <button className="cc-main" type="submit">{t.search}<ArrowRight size={17}/></button></form>}
   {sheet==='product'&&current&&<>
    <div className="cc-detail-photo">{picture(current)}{like(current)}</div>
    <small>{current.category}</small><h2>{current.name}</h2><b>{money(current.priceMinor)}</b>
    {current.description&&<p>{current.description}</p>}
    <div className="cc-options">{options.filter(x=>x.variantLabel).map(x=><button type="button" key={x._id}
     aria-pressed={product===x._id} onClick={()=>pick(x._id)}>{x.variantLabel}{product===x._id&&<Check size={15}/>}</button>)}</div>
    <button type="button" className="cc-main" disabled={!current.inStock||full(current)} onClick={()=>add(current)}>
      {current.inStock?t.add:t.sold}<Plus size={19}/></button>
   </>}
   {sheet==='bag'&&<>
    {!count&&<p>{t.empty}</p>}
    {lines.map(row=><div key={row._id} className="cc-line"><span>{picture(row)}</span>
     <div><b>{productDisplayName(row)}</b><p>{money(cart[row._id]*row.priceMinor)}</p>
      <div><button type="button" aria-label={'− '+row.name} onClick={()=>change(row._id,-1)}><Minus size={15}/></button>
       <span>{cart[row._id]}</span><button type="button" disabled={!row.inStock||full(row)} aria-label={'+ '+row.name} onClick={()=>change(row._id,1)}><Plus size={15}/></button>
      </div></div></div>)}
    {(missing||lines.some(x=>!x.inStock))&&<p role="alert">{t.unavailable}</p>}
    {count>0&&<div className="cc-total"><span>{t.total}</span><b>{money(total)}</b></div>}
    {preview&&<p>{t.preview}</p>}
    {(count>0||missing)&&(checkout?<button type="button" className="cc-main" onClick={()=>{open('');checkout()}}>{t.checkout}<ArrowRight size={17}/></button>:
       action('cart',<>{t.checkout}<ArrowRight size={17}/></>,{className:'cc-main'}))}
    <button className="cc-more" type="button" onClick={goGrid}>{t.explore}</button>
   </>}
  </Drawer>}
 </div>
}
