import LayoutBuild from './v2/LayoutBuild'
import LayoutChoices from './v2/LayoutChoices'
import {applyLayout} from './v2/siteDirections.mjs'
import {useEffect} from 'react'
import {ModelChoice} from './v2/ModelChoice'
import {approveModel} from './v2/modelChoice.mjs'
import {designLabels} from './simple/presentation.mjs'
import {Collection} from './simple/Collection'
import {collectionWords} from './simple/collection.mjs'
import {customerAction,visualVars,visualWords} from './simple/businessStudio.mjs'
import {PreviewShop} from './simple/PreviewShop'
import StorePage from './simple/StorePage'
import {pageWords} from './simple/storePages.mjs'
import {sections} from './simple/pageComposition.mjs'
import StudioCover from './simple/StudioCover'
import {studioText} from './simple/studio.mjs'
import IndustryMark from './simple/IndustryMark'
import { Fragment, useState,cloneElement } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ArrowRight, MapPin, Clock3, MessageCircle, Check, ChevronDown, ShoppingBag, CalendarDays, Store, Menu, X, House, UserRound, Package, Grid2X2 } from 'lucide-react'
import './premiumWebsite.css'
import {CoverStage} from './v2/CoverStage'
import api from './src/services/api'

const premiumDefaults = () => ({enabled:false,design:'Editorial',headline:'',tagline:'',cta:'',aboutTitle:'',gallery:false,booking:false,services:[],faq:[]})

const industryPresets = [
 {name:'Grocery & Local Retail',design:'Modern',theme:'Forest',cta:'Browse our products',intro:'Explore our products and contact us for local delivery or pickup.'},
 {name:'Salon & Beauty',design:'Elegant',theme:'Ocean',cta:'Request an appointment',intro:'Explore our services and contact us to arrange a visit.'},
 {name:'Coaching & Education',design:'Editorial',theme:'Plum',cta:'Ask about classes',intro:'Learn about our courses and contact us for details.'},
 {name:'Restaurant & Café',design:'Editorial',theme:'Forest',cta:'Explore our menu',intro:'Discover our menu and get in touch to plan your visit.'},
 {name:'Retail & Fashion',design:'Elegant',theme:'Plum',cta:'Enquire about products',intro:'Explore our collection and contact us for product details.'},
 {name:'Gym & Fitness',design:'Modern',theme:'Ocean',cta:'Ask about membership',intro:'Explore our fitness services and find out how to get started.'},
 {name:'Clinic & Wellness',design:'Modern',theme:'Forest',cta:'Request an appointment',intro:'Learn about our services and contact us for appointment availability.'},
 {name:'Professional Services',design:'Editorial',theme:'Ocean',cta:'Discuss your requirements',intro:'Explore our services and tell us how we can help.'}
]

function SectionOrder({config,update,websiteOnly}){
 const order=config.sectionOrder||sections
 const hidden=config.hiddenSections||[]
 function move(i,offset){
  const next=[...order]
  next.splice(i+offset,0,...next.splice(i,1))
  update({sectionOrder:next})
 }
 return <fieldset className="block-order"><legend>Homepage sections</legend>
 <p>Sections appear when they have content.{!websiteOnly&&' Shop pages keep products first.'}</p>
 {order.map((key,i)=><div key={key}>
 <label><input type="checkbox" checked={!hidden.includes(key)} onChange={()=>update({hiddenSections:hidden.includes(key)?hidden.filter(x=>x!==key):[...hidden,key]})}/>{key}</label>
 <button type="button" aria-label={'Move '+key+' up'} disabled={!i} onClick={()=>move(i,-1)}>↑</button>
 <button type="button" aria-label={'Move '+key+' down'} disabled={i===order.length-1} onClick={()=>move(i,1)}>↓</button>
 </div>)}</fieldset>
}
export function PremiumEditor({p,edit,tier,b,lock,studio,websiteOnly,reviewedWriter}){
 const [language,setLanguage]=useState('English'),[requirements,setRequirements]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false)
 const [model,chooseModel]=useState('')
 const [writers,loadWriters]=useState(null)
 const [proposal,review]=useState(null),[layout,pickLayout]=useState(null)
 const config=p.website||premiumDefaults()
 const advanced=tier==='advanced', allowed=tier!=='basic'
 const available=allowed&&config.enabled&&!reviewedWriter
 const endpoint='/growth/'+b._id+'/website-draft'
 useEffect(()=>{
  if(!available)return
  const controller=new AbortController()
  api.get(endpoint,{signal:controller.signal}).then(({data})=>{
    if(!controller.signal.aborted)loadWriters({...data.data,endpoint})
  }).catch(()=>{if(!controller.signal.aborted)loadWriters({configured:false,endpoint})})
  return ()=>controller.abort()
 },[available,endpoint])
 const ready=writers?.configured&&writers.endpoint===endpoint
 const update=values=>edit({website:{...config,...values}})
 async function generate(){
  if(!ready)return
  const approval=approveModel(writers.choices,model,'Share public business details, offerings, description, language and design preferences for a website draft.')
  if(!approval)return
  setBusy(true);lock(true);setNote('')
  try{
   const {data}=await api.post(endpoint,{...approval,language,style:config.design,requirements},{timeout:35000})
   if(approval.approval&&approval.approval.provider!==data.data.provider)throw Error('Provider changed')
   pickLayout(null)
   review({draft:data.data,base:JSON.stringify(p),endpoint,language})
  }catch(e){setNote(e.response?.data?.message||'AI generation failed. Your draft is unchanged.')}
  finally{setBusy(false);lock(false)}
 }
 const draft=proposal?.endpoint===endpoint?proposal.draft:null
 const stale=proposal?.base!==JSON.stringify(p)
 function applyDraft(){
  if(!draft||stale)return
  const {headline,tagline,cta,aboutTitle,about,services,faq}=draft
  const changes={headline,tagline,cta,aboutTitle}
  if(advanced&&services?.length)changes.services=services.filter(s=>p.catalogue.includes(s.name))
  if(advanced&&faq?.length)changes.faq=faq
  const next=applyLayout({...p,website:{...config,...changes}},layout)
  edit({website:next.website,theme:next.theme,...(advanced&&typeof about==='string'?{about}:{})})
  review(null)
  setNote('Updated your private preview. Review it before saving or publishing.')
 }
 return <section className="premium-edit">
  <div className="pw-edit-heading"><h2>Website experience</h2><span>{allowed?'Paid plan included':'Paid plans'}</span></div>
  <p>Choose a polished style, create your content with AI, then add your real business images{!websiteOnly&&' and selling features'}.</p>
  <label className="pw-toggle"><input type="checkbox" checked={config.enabled} disabled={!allowed&&!config.enabled} onChange={e=>update({enabled:e.target.checked})}/> Enable premium multi-page site</label>
  {!allowed&&<Link to="/dashboard/subscription">Explore paid plans →</Link>}
  {config.enabled&&allowed&&<>
   <div className="pw-presets"><h3>Industry starter designs</h3><p>Choose a starting style. Your business details and photos stay unchanged. Review the suggested copy before publishing.</p><div className="pw-preset-grid pw-visual-presets">{industryPresets.filter(row=>!websiteOnly||!row.name.includes('Retail')).map(preset=><button type="button" key={preset.name} aria-pressed={config.design===preset.design&&p.theme===preset.theme} onClick={()=>edit({theme:preset.theme,website:{...config,design:preset.design,shopLayout:preset.name.startsWith('Restaurant')?'menu':preset.name.endsWith('Fashion')?'fashion':'grocery',headline:(config.headline||p.name||'').slice(0,120),tagline:(config.tagline||p.about||preset.intro).slice(0,240),cta:preset.cta}})}><span className="pw-preset-swatch" data-tone={preset.theme} data-design={preset.design}><i/><i/><i/></span><strong>{preset.name}</strong><small>{preset.design} · {preset.theme}</small></button>)}</div></div>
   {studio&&<SectionOrder websiteOnly={websiteOnly} config={config} update={update}/>}
   {!websiteOnly&&<label>Shop layout<select value={config.shopLayout||'grocery'} onChange={e=>update({shopLayout:e.target.value})}><option value="grocery">Grocery · compact grid</option><option value="fashion">Fashion · portrait gallery</option><option value="menu">Restaurant · menu list</option></select></label>}
   <label>Design<select value={config.design} onChange={e=>update({design:e.target.value})}>{['Editorial','Modern','Elegant'].map(x=><option key={x}>{x}</option>)}</select></label>
   {reviewedWriter||<div className="pw-presets"><h3>AI website copy</h3>
    <ModelChoice options={writers?.choices} selected={model} choose={chooseModel} disabled={busy}/>
    {writers&&!ready&&<p>AI drafting is unavailable. You can edit the sections below.</p>}<label>Language<select value={language} onChange={e=>setLanguage(e.target.value)}>{['English','Hindi','Hinglish'].map(x=><option key={x}>{x}</option>)}</select></label><label>Style requirements<textarea maxLength={500} value={requirements} onChange={e=>setRequirements(e.target.value)} placeholder="Friendly, professional, concise…"/></label>{draft?<div className="gv-draft">
     <h4>Review this draft · {draft.provider}</h4>
     {stale?<p role="alert">Your page changed. Discard this suggestion and generate a new draft.</p>:<>
      <strong>{draft.headline}</strong><p>{draft.tagline}</p><p>{draft.cta}</p>
      <strong>{draft.aboutTitle}</strong><p>{draft.about}</p>
      {draft.services?.map(row=><p key={row.name}><b>{row.name}</b> · {row.description}</p>)}
      {draft.faq?.map(row=><p key={row.question}><b>{row.question}</b> · {row.answer}</p>)}
      {draft.warnings?.map(warning=><p key={warning}>{warning}</p>)}
      <LayoutChoices layouts={draft.layouts} selected={layout} pick={pickLayout} language={proposal.language} headline={draft.headline}/>
      <button type="button" onClick={applyDraft}>Apply to private preview</button>
     </>}
     <button type="button" onClick={()=>review(null)}>Discard</button>
    </div>:<button type="button" disabled={busy||!ready} onClick={generate}>{busy?'Generating…':'Generate full website draft with AI'}</button>}
    {busy&&<LayoutBuild {...{language}} name={p.name} work={p.about} store={['manual','online'].includes(config.commerce?.mode)} items={p.catalogue}/>}
    <p role="status">{note}</p></div>}
   <label>Hero headline<input maxLength={120} value={config.headline} placeholder={p.name} onChange={e=>update({headline:e.target.value})}/></label>
   <label>Short introduction<textarea rows={2} maxLength={240} value={config.tagline} onChange={e=>update({tagline:e.target.value})}/></label>
   <label>Primary action label<input maxLength={40} value={config.cta} placeholder="Get in touch" onChange={e=>update({cta:e.target.value})}/></label>
   <label>About page title<input maxLength={100} value={config.aboutTitle} placeholder={'About '+p.name} onChange={e=>update({aboutTitle:e.target.value})}/></label>
   {advanced?<details className="pw-edit-details"><summary>Advanced pages and service descriptions <ChevronDown size={15}/></summary>
    <label className="pw-toggle"><input type="checkbox" checked={!!config.booking} onChange={e=>update({booking:e.target.checked})}/> Accept appointment requests (owner confirms)</label>
    <label className="pw-toggle"><input type="checkbox" checked={config.gallery} onChange={e=>update({gallery:e.target.checked})}/> Include Gallery page</label>
    {p.catalogue.map((name,i)=><label key={i}>{name}<textarea rows={2} maxLength={400} value={config.services.find(s=>s.name===name)?.description||''} onChange={e=>update({services:[...config.services.filter(s=>s.name!==name&&p.catalogue.includes(s.name)),{name,description:e.target.value}].slice(0,20)})}/></label>)}
    <h3>Frequently asked questions</h3>
    {config.faq.map((q,i)=><div className="pw-faq-edit" key={i}>
     <label>Question<input maxLength={140} value={q.question} onChange={e=>update({faq:config.faq.map((row,j)=>i===j?{...row,question:e.target.value}:row)})}/></label>
     <label>Answer<textarea rows={2} maxLength={400} value={q.answer} onChange={e=>update({faq:config.faq.map((row,j)=>i===j?{...row,answer:e.target.value}:row)})}/></label>
     <button type="button" onClick={()=>update({faq:config.faq.filter((_,j)=>j!==i)})}>Remove question</button>
    </div>)}
    <button type="button" disabled={config.faq.length>=6} onClick={()=>update({faq:[...config.faq,{question:'',answer:''}]})}>Add FAQ</button>
   </details>:<p>Growth and higher plans add gallery, detailed service descriptions and FAQs. <Link to="/dashboard/subscription">Compare plans</Link></p>}
   {!advanced&&(config.gallery||config.booking||config.faq.length||config.services.some(s=>s.description)||['manual','online'].includes(config.commerce?.mode))&&<button type="button" onClick={()=>{if(confirm('Remove advanced sections from this draft? Your published site will not change until you publish.'))update({gallery:false,booking:false,faq:[],services:[],commerce:{mode:'enquiry',supportEmail:'',delivery:'',refund:'',terms:'',privacy:''}})}}>Remove advanced sections from draft</button>}
  </>}
 </section>
}

// Keep the first collections within reach and move utilities to a disclosure on laptops.
function PageNavigation({pages,extra,go,page,labelFor,language}){
 const [open,toggle]=useState(false)
 const primary=['home',...extra.slice(0,2).map(item=>item.slug),'book','cart','contact']
 const links=rows=>rows.map(([id,label])=><span key={id}>{go(id,labelFor(id,label),{
   'aria-current':page===id?'page':undefined,onClick:()=>toggle(false)})}</span>)
 if(!extra.length)return links(pages)
 const items=primary.map(id=>pages.find(([key])=>id===key)).filter(Boolean)
 return <>
  {links(items)}
  <div className="pw-more" data-open={open} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))toggle(false)}}
    onKeyDown={e=>{if(e.key==='Escape'){toggle(false);e.currentTarget.querySelector('button').focus()}}}>
   <button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{pageWords(language).morePages}<ChevronDown size={14}/></button>
   <div>{links(pages.filter(([id])=>!primary.includes(id)))}</div>
  </div>
 </>
}

export default function PremiumWebsite({p,slug,section,choose,enquiry,shop,tracking,booking,editor,storePreview}){
 const c={services:[],faq:[],...p.website}
 const [savedCount,setCartCount]=useState(0)
 const demo=editor?.preview||(c.collection?storePreview:null)
 const cartCount=demo?Object.values(demo.basket).reduce((sum,n)=>sum+n,0):savedCount
 const [preview,setPreview]=useState('home')
 const extra=c.pages||[]
 const [mobile,setMobile]=useState(false)
 const adaptive=!!c.visual
 const trackMenu=tracking&&(!adaptive||shop)
 const pages=[['home','Home'],['services','Services'],['about','About'],...(shop?[['shop','Shop'],['cart','Cart'],['account','Account']]:[]),...(trackMenu?[['track','Track order']]:[]),...(booking?[['book','Book']]:[]),...(c.gallery&&p.photos?.length?[['gallery','Gallery']]:[]),...(c.faq.length?[['faq','FAQ']]:[]),...(c.commerce&&c.commerce.mode!=='enquiry'?[['policies','Store policies']]:[]),...extra.map(item=>[item.slug,item.title]),['contact','Contact']]
 const selected=slug?section:editor?.section||preview
 const page=selected==='track'&&tracking?'track':pages.some(([id])=>id===selected)?selected:'home'
 const custom=extra.find(item=>item.slug===page)
 const unavailable=slug&&section?.startsWith('page-')&&!custom
 const labelFor=(id,label)=>adaptive&&id==='services'?catalogueLabel:id.startsWith('page-')?label:studio?.[label]||label
 const url=id=>'/p/'+encodeURIComponent(slug)+(id==='home'?'':'/'+id)
 const go=(id,label,props={})=>slug?<Link {...props} to={url(id)} onClick={()=>{props.onClick?.();setMobile(false);window.scrollTo(0,0)}}>{label}</Link>:<button type="button" {...props} onClick={()=>{props.onClick?.();editor?editor.navigate(id):setPreview(id);setMobile(false)}}>{label}</button>
 const wording={
   food:['See the menu','Ask about a dish'],beauty:['View treatments','Ask about a visit'],
   retail:['Browse products','Ask about an item'],fashion:['View the collection','Ask about a style'],
   care:['See services','Contact the practice'],learn:['Explore classes','Ask about classes'],
   fitness:['Explore sessions','Ask about sessions'],service:['View services','Request a quote'],
 }[p.industry]
 const studio=(p.studioLanguage||adaptive)?studioText(p.studioLanguage||'en'):null
 const w=visualWords(p.studioLanguage)
 const subject=pageWords(p.studioLanguage)[p.industry]
 const catalogueLabel=adaptive&&subject?subject:studio?(p.industry==='food'?studio.menu:studio.items):(wording?.[0]||'Explore our offerings')
 const fallback=c.cta||studio?.ask||wording?.[1]||'Get in touch'
 const primary=p.presentation&&!shop&&!booking&&!c.cta?['contact',p.presentation.invitation||designLabels(p.studioLanguage)[p.presentation.intent]]:
  adaptive&&studio?customerAction(p,shop,booking,studio,w):shop?['shop',studio?.shop||'Shop now']:booking?['book',studio?.book||'Book an appointment']:['contact',fallback]
 const action=primary[0]==='contact'?primary[1]:fallback
 const panels=position=>(c.compositions||[]).filter(s=>!s.hidden&&s.page===page&&s.position===position).map(s=>
  <section className="gb-content-panel" key={s.id} aria-label={s.design.layers.find(n=>n.kind==='title')?.text}>
   <CoverStage secondary design={s.design} photos={p.photos} go={text=>pages.some(([name])=>name===s.destination)?go(s.destination,text,{className:'gc-link'}):null}/>
  </section>)
 const serviceCards=(limit)=>p.catalogue.slice(0,limit).map((name,i)=><article className="pw-service" key={i}><span className="pw-card-icon">{shop?<ShoppingBag size={23}/>:<Store size={23}/>}</span><h3>{name}</h3>{c.services.find(s=>s.name===name)?.description&&<p>{c.services.find(s=>s.name===name).description}</p>}{p.prices?.[i]&&<strong>{p.prices[i]}</strong>}{go(shop?'shop':'contact',<>{shop?'Shop products':'Enquire'} <ArrowRight size={16}/></>,{onClick:()=>choose(name)})}</article>)
 function offerings(limit){
  if(!adaptive||shop)return <div className="pw-service-grid" data-grid={p.presentation?.grid}>{serviceCards(limit)}</div>
  return <div className="bv-list" data-grid={p.presentation?.grid}>{p.catalogue.slice(0,limit).map((name,i)=>{
   const description=c.services.find(s=>s.name===name)?.description
   return <article key={i}><div><h3>{name}</h3>{description&&<p>{description}</p>}</div>
    {p.prices?.[i]&&<strong>{p.prices[i]}</strong>}
    {go(booking?'book':'contact',<>{booking?w.appointment:primary[0]==='contact'?primary[1]:action}<ArrowUpRight size={16}/></>,{onClick:()=>choose(name)})}
   </article>
  })}</div>
 }
 const cover=p.photos?.[0]
 const whatsapp=p.whatsapp?'https://wa.me/'+p.whatsapp.slice(1)+'?text='+encodeURIComponent('Hello '+p.name+', I would like more information.'):null
 const shopView=slug&&shop?cloneElement(shop,{onCount:setCartCount,section:custom?'home':page,initialCategory:custom?.category,key:custom?.slug}):
   demo&&shop?<PreviewShop category={custom?.category} preview={demo} language={p.studioLanguage} navigate={editor.navigate} cart={page==='cart'}/>:shop
 const homeBlocks={
Services: (p.catalogue.length>0&&<section className="pw-section"><div className="pw-section-head"><div><h2>{studio?catalogueLabel:'Explore our offerings'}</h2>{!studio&&<p>Find what suits your needs.</p>}</div>{go('services',<>{studio?.more||'View all'} <ArrowUpRight size={15}/></>)}</div>{offerings(6)}</section>),
Booking: ((shop||booking)&&<section className="pw-section pw-commerce-intro">{shop&&<article><ShoppingBag size={27}/><h2>Shop online</h2><p>Browse available products and place an order directly with us.</p>{go('shop',<>Browse the shop <ArrowRight size={18}/></>,{className:'pw-btn'})}</article>}{booking&&<article><CalendarDays size={27}/><h2>Plan your visit</h2><p>Send a request for your preferred appointment.</p>{go('book',<>Request an appointment <ArrowRight size={18}/></>,{className:'pw-btn'})}</article>}</section>),
About: (p.about&&<section className="pw-section pw-home-about"><div><h2>{c.aboutTitle||'About '+p.name}</h2><p>{p.about}</p>{go('about',<>Discover more <ArrowUpRight size={16}/></>,{className:'pw-outline'})}</div>{p.photos?.[1]&&<img loading="lazy" src={p.photos[1].src} alt={p.photos[1].alt||p.name}/>}</section>),
Gallery: (c.gallery&&p.photos?.length>0&&<section className="pw-section"><div className="pw-section-head"><h2>Gallery</h2>{go('gallery',<>View gallery <ArrowUpRight size={16}/></>)}</div><div className="pw-gallery pw-gallery-home">{p.photos.slice(0,3).map((photo,i)=><figure key={i}><img loading="lazy" src={photo.src} alt={photo.alt||p.name}/>{photo.alt&&<figcaption>{photo.alt}</figcaption>}</figure>)}</div></section>),
Reviews: (!!p.reviews?.length&&<section className="pw-section pw-quotes"><h2>Customer testimonials</h2><div className="pw-service-grid">{p.reviews.map((r,i)=><blockquote key={i}><span aria-hidden="true">“</span>{r.quote}<footer>{r.author}</footer></blockquote>)}</div></section>),
FAQ: (!!c.faq.length&&<section className="pw-section"><h2>Frequently asked questions</h2><div className="pw-faq">{c.faq.map((q,i)=><details key={i}><summary>{q.question}<ChevronDown size={16}/></summary><p>{q.answer}</p></details>)}</div></section>),
 }
 if(page==='home'&&shop&&c.collection==='editorial'&&!unavailable){
   const display={profile:p,go,pages:pages.map(([id,label])=>[id,labelFor(id,label)])}
   if(slug)return cloneElement(shop,{onCount:setCartCount,collection:display})
   const words=collectionWords(p.studioLanguage)
   if(demo?.snapshot===null)return <p role="status">{words.loading}</p>
   if(demo?.snapshot===false)return <button type="button" onClick={demo.reload}>{words.retry}</button>
   return <Collection {...display} preview products={demo?.snapshot.products||[]} more={demo?.snapshot.more}
     cart={demo?.basket||{}} change={demo?.adjust}/>
 }
 if(unavailable)return <article className="pw"><section className="pw-section"><h1>{pageWords(p.studioLanguage).missing}</h1>{go('home',p.name)}</section></article>
 return <article className="pw" data-visual={adaptive} style={visualVars(c.visual)} data-layout={c.shopLayout||'grocery'} data-tone={p.theme} data-design={c.design} data-site-kind={shop?'commerce':booking?'booking':'services'}>
  <header className="pw-header" data-custom={extra.length>0}>
   {go('home',<>{p.logo&&<img src={p.logo} alt=""/>}<strong>{p.name}</strong></>,{className:'pw-brand'})}
   <button type="button" className="pw-menu" aria-expanded={mobile} aria-label="Toggle site navigation" onClick={()=>setMobile(!mobile)}>{mobile?<X size={22}/>:<Menu size={22}/>} <span>{mobile?'Close':'Menu'}</span></button>
   <nav className={mobile?'pw-nav pw-nav-open':'pw-nav'} aria-label="Website navigation"><PageNavigation {...{pages,extra,go,page,labelFor}} language={p.studioLanguage}/></nav>
   {go(primary[0],<>{primary[1]}<ArrowUpRight size={16}/></>,{className:'pw-btn pw-header-action'})}
  </header>
  {page!=='home'&&panels('before')}
  {custom&&<StorePage storefront={shopView} page={custom} {...{p,go,shop,booking}} editing={editor?.edit}/>}
  {page==='home'&&c.canvas&&<CoverStage design={c.canvas} photos={p.photos} go={label=>go(primary[0],label,{className:'gc-link'})}/>}
  {page==='home'&&!c.canvas&&studio&&<StudioCover p={p} actions={<>
    {go(primary[0],<>{primary[1]}<ArrowUpRight size={16}/></>)}
    {adaptive&&shop&&booking&&go('book',w.appointment)}
    {!shop&&p.catalogue.length>0&&go(primary[0]==='services'?'contact':'services',primary[0]==='services'?action:catalogueLabel)}
  </>}/>}
  {page==='home'&&!c.canvas&&!studio&&shop&&p.industry&&<section className="pw-store-cover">
    <div>{p.location&&<span><MapPin size={15}/>{p.location}</span>}
      <h1>{c.headline||p.name}</h1>
      <p>{c.tagline||p.about}</p>
      {go('shop',<>{catalogueLabel}<ArrowRight size={16}/></>,{className:'pw-btn'})}
    </div>
    {cover?<img src={cover.src} alt={cover.alt||p.name}/>:<IndustryMark kind={p.industry}/>}
  </section>}
  {page==='home'&&!shop&&<>
   {!c.canvas&&!studio&&<div className={'pw-hero pw-hero-v2'+(cover?' pw-has-cover':' pw-no-cover')}>
    <div className="pw-hero-copy">{p.location&&<span className="pw-location"><MapPin size={15}/>{p.location}</span>}
     <h1>{c.headline||p.name}</h1>{(c.tagline||p.about)&&<p>{c.tagline||p.about}</p>}<div className="pw-actions">{go(primary[0],<>{primary[1]}<ArrowRight size={19}/></>,{className:'pw-btn'})}{p.catalogue.length>0&&go('services',catalogueLabel,{className:'pw-outline'})}</div></div>
    {cover?<div className="pw-hero-media"><img className="pw-hero-image" src={cover.src} alt={cover.alt||p.name}/></div>:wording&&!p.logo?<IndustryMark kind={p.industry}/>:<div className="pw-hero-art" aria-hidden="true"><div className="pw-art-ring"/><div className="pw-art-inner">{p.logo?<img src={p.logo} alt=""/>:<Store size={76} strokeWidth={1}/>}</div></div>}
   </div>}
   {(p.hours||p.location||whatsapp)&&<div className="pw-info-strip">{p.location&&<div><MapPin size={21}/><span><small>Find us</small>{p.location}</span></div>}{p.hours&&<div><Clock3 size={21}/><span><small>Opening hours</small>{p.hours}</span></div>}{whatsapp&&<a href={slug?whatsapp:undefined} target="_blank" rel="noreferrer"><MessageCircle size={21}/><span><small>Have a question?</small>Chat on WhatsApp</span></a>}</div>}
  </>}

  {page==='home'&&panels('before')}
  {page==='services'&&<section className="pw-section pw-page"><div className="pw-page-heading"><h1>{adaptive?catalogueLabel:'Products & services'}</h1>{!adaptive&&<p>Explore what we offer and get in touch for details.</p>}</div>{p.catalogue.length?offerings(p.catalogue.length):<p>Contact us to learn about our offerings.</p>}</section>}
  {page==='about'&&<section className="pw-section pw-page pw-about"><div><h1>{c.aboutTitle||'About '+p.name}</h1><p>{p.about}</p>{p.location&&<p><MapPin size={16}/>{p.location}</p>}{p.hours&&<p><Clock3 size={16}/>{p.hours}</p>}{go('contact',action,{className:'pw-btn'})}</div>{cover&&<img src={cover.src} alt={cover.alt||p.name}/>}</section>}
  {page==='gallery'&&<section className="pw-section pw-page"><h1>Gallery</h1><div className="pw-gallery">{p.photos.map((photo,i)=><figure key={i}><img loading="lazy" src={photo.src} alt={photo.alt||p.name}/>{photo.alt&&<figcaption>{photo.alt}</figcaption>}</figure>)}</div></section>}
  {page==='faq'&&<section className="pw-section pw-page"><h1>Frequently asked questions</h1><div className="pw-faq">{c.faq.map((q,i)=><details key={i}><summary>{q.question}<ChevronDown size={16}/></summary><p>{q.answer}</p></details>)}</div></section>}
  {page==='policies'&&<section className="pw-section pw-page"><h1>Store policies</h1>{[['delivery','Delivery & fulfilment'],['refund','Returns & refunds'],['terms','Terms & conditions'],['privacy','Privacy policy']].map(([key,label])=>c.commerce?.[key]&&<article key={key}><h2>{label}</h2><p style={{whiteSpace:'pre-wrap'}}>{c.commerce[key]}</p></article>)}{c.commerce?.supportEmail&&<p>Customer support: <a href={slug?'mailto:'+c.commerce.supportEmail:undefined}>{c.commerce.supportEmail}</a></p>}</section>}
  {(page==='shop'||page==='cart'||page==='account'||page==='home'&&shop)&&<div className="pw-commerce-page">{!slug&&page==='account'?<section className="pb-preview-shop"><h2>Buyer account preview</h2><p>Customers can create an account or sign in with an email code, save a delivery address, track purchases and reorder.</p><button disabled>Sign in or create account</button></section>:!slug&&!demo&&page==='cart'?<section className="pb-preview-shop"><h2>Shopping cart preview</h2><p>Customers can review quantities, choose delivery or pickup, and check out on the published store.</p><button disabled>Checkout</button></section>:shopView}</div>}
  {page==='home'&&(!shop||c.sectionOrder||c.hiddenSections)&&(c.sectionOrder||sections).filter(key=>!c.hiddenSections?.includes(key)&&(!shop||!['Services','Booking'].includes(key))).map(key=><Fragment key={key}>{homeBlocks[key]}</Fragment>)}
  {page==='track'&&<div className="pw-commerce-page">{tracking}</div>}
  {page==='book'&&<div className="pw-commerce-page">{booking}</div>}
  {page==='contact'&&<section className="pw-section pw-page pw-contact"><div><h1>{action}</h1><p>Contact {p.name} about a product or service.</p>{p.location&&<p><MapPin size={17}/>{p.location}</p>}{p.hours&&<p><Clock3 size={17}/>{p.hours}</p>}{whatsapp&&<a className="pw-outline" href={slug?whatsapp:undefined} target="_blank" rel="noreferrer"><MessageCircle size={18}/> WhatsApp</a>}{p.map&&<a className="pw-outline" href={slug?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.map):undefined} target="_blank" rel="noreferrer"><MapPin size={17}/> Directions</a>}<p className="pw-privacy"><Check size={16}/> Your enquiry is sent directly to this business.</p></div><div className="pw-form">{enquiry}</div></section>}
  {panels('after')}
  {!adaptive&&!custom&&!shop&&page!=='contact'&&<section className="pw-cta"><h2>Let's talk about what you need.</h2>{go('contact',<>{action} <ArrowRight size={16}/></>,{className:'pw-btn'})}</section>}
  <footer className="pw-footer"><div><strong>{p.name}</strong>{p.location&&<p>{p.location}</p>}{p.hours&&<p>{p.hours}</p>}</div><nav>{pages.map(([id,label])=><span key={id}>{go(id,labelFor(id,label))}</span>)}</nav><small>© {new Date().getFullYear()} {p.name}</small></footer>
  {shop&&<nav className="pw-shop-bottom" aria-label="Quick shop navigation">
   {go('home',<><House size={21} aria-hidden="true"/><span>Home</span></>,{'aria-current':page==='home'?'page':undefined})}
   {go('shop',<><Grid2X2 size={21} aria-hidden="true"/><span>Shop</span></>,{'aria-current':page==='shop'?'page':undefined})}
   {go('cart',<><ShoppingBag size={21} aria-hidden="true"/><span>Cart{!!cartCount&&<b className="shop-badge" aria-hidden="true">{cartCount}</b>}</span></>,{'aria-current':page==='cart'?'page':undefined})}
   {tracking&&go('track',<><Package size={21} aria-hidden="true"/><span>Orders</span></>,{'aria-current':page==='track'?'page':undefined})}
   {go('account',<><UserRound size={21} aria-hidden="true"/><span>Account</span></>,{'aria-current':page==='account'?'page':undefined})}
  </nav>}
  {!shop&&slug&&page!=='contact'&&page!=='shop'&&page!=='cart'&&page!=='track'&&page!=='book'&&<div className="pw-mobile-action">{go(primary[0],<>{primary[1]}<ArrowRight size={18}/></>,{className:'pw-btn'})}{shop&&go('cart',<><ShoppingBag size={21}/> Cart</>,{className:'pw-outline','aria-label':'Shopping cart'})}{whatsapp&&<a className="pw-outline" href={whatsapp} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><MessageCircle size={21}/></a>}</div>}
 </article>
}
