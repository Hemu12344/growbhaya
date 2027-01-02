import CoverStudio from './v2/CoverStudio'
import TrialSite from './v2/TrialSite'
import WebsiteStart from './v2/WebsiteStart'
import {applyLayout} from './v2/siteDirections.mjs'
import CopyReview from './simple/CopyReview'
import {applySuggestions} from './simple/copyReview.mjs'
import EnquiryPreview,{Questions} from './simple/EnquiryPreview'
import {enquiryGuide} from './simple/enquiryGuide.mjs'
import StudioCover from './simple/StudioCover'
import {studioText} from './simple/studio.mjs'
import Market,{CheckPanel} from './simple/Market'
import {conversation} from './simple/entryConversation.mjs'
import {ShieldCheck} from 'lucide-react'
import ShopHistory from './simple/ShopHistory'
import {sameSession} from './sessionPolicy.mjs'
import {applyPublicationInfo} from './simple/shopMetadata.mjs'
import PublishedShop,{PageEditLink} from './simple/PublishedShop'
import OwnerReview from './simple/OwnerReview'
import {labels} from './simple/copy.mjs'
import {draftKey} from './simple/draft.mjs'
import {designLabels} from './simple/presentation.mjs'
import SiteAssistant from './simple/SiteAssistant'
import {useAuth} from './src/context/authState'
import {publicOrigin} from './publicOrigin.mjs'
import Registration from './Registration'
import PhoneField from './PhoneField'
import Storefront from './Storefront'
import OrderTracking from './OrderTracking'
import StoreManager from './StoreManager'
import WebsiteCommerceSetup from './WebsiteCommerceSetup'
import {BookingManager,BookingRequest} from './WebsiteBookings'
import {Layouts,SiteExtras,Prices,SiteStats,SocialProof} from './SiteExtras'
import PremiumWebsite,{PremiumEditor} from './PremiumWebsite'
import {validHandle,pricedList,visitId,maps,trafficSource,trackedSection} from './siteTools.mjs'
import {useEffect,useRef,useState} from 'react'
import {Link,useParams,useOutletContext,useSearchParams} from 'react-router-dom'
import {MapPin,Clock,ArrowUpRight,MessageCircle,Download} from 'lucide-react'
import api from './src/services/api'
import {place} from './growthPlan.mjs'
import './presence.css'

function initial(b,tier){
 const fresh=b.entryChannel==='website'&&!b.firstIndustry
 return {name:b.name,location:place(b),about:fresh?'':(b.description||'').slice(0,700),hours:'',whatsapp:'',theme:fresh?'':'Ocean',
  ...(tier&&tier!=='basic'?{website:{enabled:true,design:fresh?'':'Editorial',headline:'',tagline:'',cta:'',aboutTitle:'',gallery:tier==='advanced'&&Boolean(b.siteChoices?.includes('gallery')),booking:tier==='advanced'&&Boolean(b.siteChoices?.includes('booking')),services:[],faq:[]}}:{}),
  catalogue:fresh?[]:[...new Set([...(b.services||[]),...(b.products||[])])].slice(0,20).map(x=>x.slice(0,150))}
}
function usePage(path,session){
 const [page,set]=useState(null)
 useEffect(()=>{
  const controller=new AbortController()
  const changed=()=>session!==undefined&&!sameSession(session,localStorage.getItem('rankai_token'))
  const invalidate=()=>{if(changed()){controller.abort();set(false)}}
  if(session!==undefined)window.addEventListener('storage',invalidate)
  api.get(path,{expectedSession:session,signal:controller.signal}).then(r=>{
   if(!controller.signal.aborted)set(changed()?false:r.data)
  }).catch(()=>{if(!controller.signal.aborted)set(false)})
  return ()=>{window.removeEventListener('storage',invalidate);controller.abort()}
 },[path,session])
 return [page,set]
}
export default function Presence({b}){
 return <BusinessPresence key={b._id} b={b}/>
}
function BusinessPresence({b}){
 const path='/presence/manage/'+b._id
 const [session]=useState(()=>localStorage.getItem('rankai_token'))
 const [page,set]=usePage(path,session)
 if(!page)return <p>{page===false?'Unable to load this page. Reload to try again.':'Opening your page…'}</p>
 return <Builder key={b._id} {...{b,path,page,set,session}}/>
}
function Builder({b,path,page,set,session}){
 const {experienceMode,language}=useOutletContext()||{}
 const {user,workspace}=useAuth()
 const verification=page.verificationPending?.length
   ?<p className="gb-verify-hold" role="status"><ShieldCheck size={21}/>{conversation(language).hold}</p>
   :null
 const [restoreCount,resetAssistant]=useState(0)
 const [manual,setManual]=useState(false)
 const [reviewing,review]=useState(false)
 const localShop=Boolean(b.localOffer)
 const simple=experienceMode==='simple'
 const [params,navigate]=useSearchParams()
 const tool=params.get('tool')
 const websiteOnly=tool==='editor'||b.entryChannel==='website'
 const firstWebsite=websiteOnly&&b.firstIndustry&&!page.draft&&!page.live
 const direct=!websiteOnly&&page.websiteTier==='advanced' && ['products','orders','offers','overview'].includes(tool)
 const visualEdit=!!((page.studio?.visuals||workspace?.simpleSetup?.actionDesign)&&tool==='visual'&&page.draft)
 const appointments=tool==='appointments'&&page.websiteTier==='advanced'&&workspace?.simpleSetup?.actionDesign&&
   (page.draft?.website?.booking||page.live?.website?.booking)
 const planOpen=params.get('design')==='1'&&!!workspace?.simpleSetup?.actionDesign
 const [tab,setTab]=useState(direct?'orders':'design'),[device,setDevice]=useState('desktop')
 const [p,update]=useState(()=>page.draft||initial(b,page.websiteTier))
 const [list,type]=useState(()=>p.catalogue.join('\n'))
 const [note,say]=useState(''),[busy,lock]=useState(false)
 const [credits,setCredits]=useState(workspace?.simpleSetup?.credits)
 const [alias,rename]=useState(page.handle||'')
 const url=publicOrigin(location.origin)+'/p/'+(page.handle||page.slug||'')
 const local=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
 const dirty=JSON.stringify(page.draft)!==JSON.stringify(p)
 const [past,setPast]=useState([]),[future,setFuture]=useState([])
 function edit(values){
  setPast(history=>[...history.slice(-29),{p,list}])
  setFuture([])
  update({...p,...values});say('')
 }
 function restore(stack,pop,push){
  const entry=stack.at(-1)
  if(!entry||busy)return
  push(history=>[...history,{p,list}])
  pop(stack.slice(0,-1))
  update(entry.p);type(entry.list);say('')
 }
 async function save(action,profile=p,approved=false){
  if(action==='publish'&&alias&&!validHandle(alias))return say('Use 3–48 lowercase letters, numbers or single hyphens for your address.')
  if(action==='publish'&&localShop&&!approved){
   if(!page.draft||dirty)return say(labels(language).saveBeforeReview)
   say('');review(true);return
  }
  if(action==='publish'&&!localShop&&!confirm('Publish the preview, including photos, quotes and contact details?'+(alias&&!page.handle?' Your address /p/'+alias+' will be permanent.':'')))return
  if(action==='unpublish'&&!confirm(localShop?labels(language).hideAsk:'Hide this page and stop new enquiries?'))return
  lock(true);say('')
  try{
   const r=await api.put(path,{action,...(action==='publish'&&localShop&&approved?{ownerApproved:true}:{}),...(action==='publish'&&alias?{handle:alias}:{}),revision:page.revision,...(action==='unpublish'?{}:{profile})},{expectedSession:session})
   if(!sameSession(session,localStorage.getItem('rankai_token'))){set(false);return false}
   review(false)
   if(localShop&&action==='publish'){
     setManual(false)
     if(visualEdit){const next=new URLSearchParams(params);next.delete('design');next.delete('tool');navigate(next)}
   }
   set({...r.data,coverStudio:page.coverStudio,verificationSandbox:page.verificationSandbox,needsRegistration:page.needsRegistration,verificationPending:page.verificationPending})
   if(action!=='unpublish'){setPast([]);setFuture([]);update(r.data.draft);type(r.data.draft.catalogue.join('\n'))}
   say(localShop&&localBuilder&&action==='draft'&&!manual&&!direct?'':localShop&&action==='publish'?'':action==='publish'?'Published. Open your link to check the page.':action==='draft'?'Draft saved. Public content unchanged.':'Page hidden.')
   return true
  }catch(e){
   if(e.response?.data?.code==='MANAGED_VERIFICATION_REQUIRED')set({...page,verificationPending:e.response.data.pending})
   if(e.response?.data?.code==='REGISTRATION_REQUIRED')set({...page,needsRegistration:true})
   say(e.response?.data?.message||'Could not save. Check your connection.')
  }
  finally{lock(false)}
 }
 const localBuilder=simple&&workspace?.simpleSetup&&workspace.advancedAccess&&user.workspaceRole==='owner'&&b.localOffer
 const history=localBuilder&&page.historyPilot&&page.draft&&!dirty?
  <ShopHistory key={page.revision} quotePilot={page.quotePilot} Site={Site} t={labels(language)} revision={page.revision} {...{path,session,language,busy}}
    onRestore={data=>{
     set({...data,coverStudio:page.coverStudio,verificationSandbox:page.verificationSandbox,needsRegistration:page.needsRegistration,verificationPending:page.verificationPending})
     setPast([]);setFuture([]);update(data.draft);type(data.draft.catalogue.join('\n'))
     resetAssistant(n=>n+1);say(labels(language).savedPage)
    }}/>:null
 if(localBuilder&&appointments)return <BookingManager key={b._id} path={path}/>
 if(b.entryChannel!=='website'&&localShop&&tool==='market'&&workspace?.simpleSetup?.market&&user.workspaceRole==='owner')
   return <Market coverStudio={page.coverStudio} key={b._id} planOpen={planOpen||params.get('design')==='1'&&!!workspace.simpleSetup.storeDesign} business={b} planner={workspace.simpleSetup.storeDesign||workspace.simpleSetup.actionDesign} {...{path,language,session,Code}}
     websiteRevision={params.get('from')==='website'&&workspace.simpleSetup.siteToStore&&page.draft?page.revision:undefined}
     backToSite={()=>{const next=new URLSearchParams(params);next.delete('design');next.delete('tool');next.delete('from');navigate(next)}} previewWebsite={localBuilder&&!page.draft&&!page.live&&!manual?values=>{
     update({...initial(b,page.websiteTier),...values})
     type(values.catalogue.join('\n'))
     const next=new URLSearchParams(params)
     next.delete('design');next.delete('tool')
     navigate(next)
     window.scrollTo({top:0,behavior:'instant'})
   }:undefined}/>
 const checks=page.verificationSandbox?<CheckPanel {...{path,language,session,busy}} pending={page.verificationPending}
   refresh={pending=>set({...page,verificationPending:pending})}/>:null
 if(reviewing)return <OwnerReview Site={Site} language={language} page={page} busy={busy} note={note}
   address={publicOrigin(location.origin)+'/p/'+(alias||page.slug)}
   close={()=>{review(false);say('')}} publish={()=>save('publish',page.draft,true)}/>
 if(localBuilder&&tool!=='setup'&&!websiteOnly&&!direct&&!manual&&page.live&&!visualEdit&&tool!=='catalogue')return <PublishedShop history={history}
   visual={(page.studio?.visuals||workspace?.simpleSetup?.actionDesign)&&page.draft?<PageEditLink language={language} business={b._id}/>:null}
   reviewDraft={(history||page.studio?.visuals||workspace.simpleSetup?.actionDesign)&&!verification&&!page.needsRegistration?()=>save('publish'):null} business={b._id} Code={Code}
   {...{language,url,local,page,busy,note}} edit={()=>setManual(true)} hide={()=>save('unpublish')}/>
 if(localBuilder&&tool!=='setup'&&(!websiteOnly||firstWebsite)&&!direct&&!manual&&(!page.live||visualEdit||tool==='catalogue'&&page.draft)) return <SiteAssistant coverStudio={page.coverStudio} planOpen={planOpen}
   openStore={!websiteOnly&&workspace.simpleSetup.siteToStore&&page.draft&&!dirty?()=>{
    const next=new URLSearchParams(params)
    next.delete('design');next.set('business',b._id);next.set('tool','market');next.set('from','website');navigate(next)
    window.scrollTo(0,0)
   }:null}
   quickEnquiry={page.quickEnquiry} coverKey={workspace.simpleSetup.coverPreview?draftKey(user.id||user._id,workspace.id):null}
   launch={tool==='launch'&&!!b.firstIndustry&&!page.draft} done={visualEdit?()=>{const next=new URLSearchParams(params);next.delete('design');next.delete('tool');navigate(next)}:null} studio={page.studio} key={restoreCount} history={history} manage={()=>{setTab('orders');setManual(true)}} quotePilot={page.quotePilot} revision={page.revision} catalogueStart={tool==='catalogue'} live={!!page.live} b={b} language={language} Site={Site} profile={p}
   setup={workspace.simpleSetup} session={session} advanced={page.websiteTier==='advanced'} stored={!!page.draft} busy={busy} note={note} save={save}
   sandbox={checks} registration={verification||(page.needsRegistration?<Registration business={b} onDone={()=>set({...page,needsRegistration:false})}/>:null)}
   edit={candidate=>{edit(candidate);type(candidate.catalogue.join('\n'));setManual(true)}}/>
 const fresh=b.entryChannel==='website'&&!page.draft&&!page.live&&!p.theme
 async function refresh(){
   try{setCredits((await api.get('/experience/simple/credits',{expectedSession:session})).data)}
   catch{setCredits(null)}
 }
 const reviewedWriter=localShop&&workspace?.simpleSetup?.copyReview?<CopyReview
    key={JSON.stringify([b._id,language,p.about,p.catalogue,p.website?.design,p.website?.headline,p.website?.tagline,p.website?.cta,p.website?.aboutTitle,p.website?.services,p.website?.faq])}
    {...{b,p,language,session,lock,credits,fresh}} locked={busy} provider={workspace.simpleSetup.websiteAI} choice={workspace.simpleSetup.writerChoice}
    advanced={page.websiteTier==='advanced'} apply={(rows,layout)=>edit(applyLayout(applySuggestions(p,rows,page.websiteTier==='advanced'),layout))}
    refresh={refresh}/>:null
 if(fresh){
   const setup=workspace?.simpleSetup
   const writer=p.website?.enabled?setup?.websiteAI&&setup.writerChoice&&reviewedWriter:
     setup?.trialSite&&<TrialSite key={language} {...{language,b,session,busy,lock,credits,refresh}} choice={setup.trialSite} apply={edit}/>
   return <WebsiteStart {...{language,busy,writer}} profile={p} apply={edit}
     redo={future.length?()=>restore(future,setFuture,setPast):null}/>
 }
 return <div className="pb">
  <section className="gh-panel">
   <div className="gh-between"><h2>{page.live?'Published version':'Private draft'}</h2>
    <Link to={'/dashboard/leads?business='+b._id}>Lead CRM →</Link></div>
   <p>Only the published version is public. Active trial or paid access is required for visitors to view it. Review all details before sharing.</p>
   {page.live&&<div className="pb-share">
    <Code key={url} url={url}/>
    <div><a href={url} target="_blank" rel="noreferrer">{url} ↗</a>
     {local&&<p>Local preview only. Generate the QR again on your deployed frontend before sharing.</p>}
     <div className="pb-row"><button onClick={async()=>{try{await navigator.clipboard.writeText(url);say('Link copied.')}catch{say('Select the link above to copy it.')}}}>Copy link</button>
     <button disabled={busy} onClick={()=>save('unpublish')}>Unpublish</button></div></div>
   </div>}
  </section>
  {localBuilder&&manual&&tab==='orders'&&!direct&&<button type="button" className="pb-primary" onClick={()=>{setManual(false);setTab('design')}}>{labels(language).viewWebsite}</button>}
  <nav className="pb-work-tabs" aria-label="Website workspace">{[['design','Create & edit website'],...(!websiteOnly&&page.websiteTier==='advanced'?[['orders','Products, orders & bookings']]:[]),...(page.slug?[['stats','Website performance']]:[])].map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</nav>
  {page.slug&&tab==='stats'&&<SiteStats path={path}/>}
  {!websiteOnly&&page.websiteTier==='advanced'&&tab==='orders'&&<><StoreManager key={b._id} path={path} initialView={direct?tool:localBuilder?'products':undefined}/><BookingManager path={path}/></>}
  {tab==='design'&&<CoverStudio profile={p} access={page.coverStudio} {...{language,session}} business={b._id} apply={edit} disabled={busy}/>}
  <div className="pb-grid" hidden={tab!=='design'}>
   <fieldset disabled={busy} className="gh-panel">
    <div className="gvrow">
     <button type="button" disabled={busy||!past.length} onClick={()=>restore(past,setPast,setFuture)}>Undo edit</button>
     <button type="button" disabled={busy||!future.length} onClick={()=>restore(future,setFuture,setPast)}>Redo edit</button>
     <small>Last 30 page edits until you save or publish.</small>
    </div>
    <div className="pb-editor-intro"><h2>{simple?'Make your business page':'Website studio'}</h2><p>Fill in your details, choose a design, preview and publish.</p></div>
    {!simple&&<PremiumEditor reviewedWriter={reviewedWriter} websiteOnly={websiteOnly} studio p={p} edit={edit} tier={page.websiteTier||'basic'} b={b} lock={lock}/>}
    {!p.website?.enabled&&<><h2>Choose a page style</h2><Layouts p={p} edit={edit}/></>}
    <label>Custom address · /p/<input disabled={!!page.handle} maxLength={48} placeholder="your-business" value={alias} onChange={e=>rename(e.target.value.toLowerCase())}/></label>
    <p>{page.handle?'Address locked. Your original link also works.':'Optional. Reserved only when published, then permanent. Drafts do not reserve or store this field.'}</p>
    <h2>Page details</h2>
    <label>Business name<input value={p.name} maxLength={200} onChange={e=>edit({name:e.target.value})}/></label>
    <label>Public location<input value={p.location} maxLength={150} onChange={e=>edit({location:e.target.value})}/></label>
    <label>About the business<textarea rows={4} value={p.about} maxLength={700} onChange={e=>edit({about:e.target.value})}/></label>
    <label>{websiteOnly?'Services':'Products & services'} · one per line ({p.catalogue.length}/20)<textarea rows={5} value={list} onChange={e=>{type(e.target.value);edit(pricedList(p,e.target.value))}}/></label>
    {!websiteOnly&&<Prices p={p} edit={edit}/>}
    <label>Opening hours<input maxLength={160} value={p.hours} onChange={e=>edit({hours:e.target.value})}/></label>
    <PhoneField label="Public WhatsApp (optional)" defaultCountry={b.country} value={p.whatsapp} onChange={whatsapp=>edit({whatsapp})}/>
    <label>Colour palette<select value={p.theme} onChange={e=>edit({theme:e.target.value})}>{['Ocean','Plum','Forest'].map(x=><option key={x}>{x}</option>)}</select></label>
    <details className="pb-extra-details"><summary>Photos, logo, reviews & location</summary><SiteExtras {...{p,edit,lock}}/></details>
    {simple&&<details className="pb-extra-details"><summary>Premium website design & AI</summary><PremiumEditor reviewedWriter={reviewedWriter} websiteOnly={websiteOnly} studio={websiteOnly} p={p} edit={edit} tier={page.websiteTier||'basic'} b={b} lock={lock}/></details>}
    {!websiteOnly&&page.websiteTier==='advanced'&&<details className="pb-extra-details"><summary>Online orders & owner payment settings</summary><WebsiteCommerceSetup p={p} edit={edit} path={path} published={!!page.live}/></details>}
    {checks}{verification}
    {!verification&&page.needsRegistration&&<Registration business={b} onDone={()=>set({...page,needsRegistration:false})}/>}
    <div className="pb-row"><button onClick={()=>save('draft')}>Save draft</button><button className="pb-primary" disabled={Boolean(verification)||page.needsRegistration||localShop&&dirty} onClick={()=>save('publish')}>{localShop?labels(language).continuePage:page.live?'Publish changes':'Publish page'} <ArrowUpRight size={15}/></button></div>
    <p role="status">{busy?'Saving…':note||(dirty&&localShop?labels(language).saveBeforeReview:dirty?'Save before changing businesses or leaving.':'Draft saved.')}</p>
   </fieldset>
   <div className="pb-preview-pane"><div className="pb-preview-bar"><strong>Website preview</strong><div>{[['desktop','Desktop'],['mobile','Mobile']].map(([key,label])=><button type="button" key={key} aria-pressed={device===key} onClick={()=>setDevice(key)}>{label}</button>)}</div></div><p className="pb-preview">Private preview · no real enquiries, orders or bookings</p><div className={'pb-device pb-device-'+device}><Site p={p}/></div></div>
  </div>
 </div>
}

export function Code({url,filename='business-qr.png'}){
 const [image,set]=useState('')
 useEffect(()=>{
  let active=true
  import('./presenceQR/index.js').then(({default:QR})=>{
   const q=new QR(-1,0)
   q.addData(url);q.make()
   const size=q.getModuleCount(),c=document.createElement('canvas')
   c.width=c.height=(size+8)*12
   const ctx=c.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black'
   for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(q.isDark(y,x))ctx.fillRect((x+4)*12,(y+4)*12,12,12)
   if(active)set(c.toDataURL())
  }).catch(()=>{if(active)set(false)})
  return ()=>{active=false}
 },[url])
 return image?<a download={filename} href={image}><img width="120" src={image} alt="Business page QR"/><Download size={15}/> Save QR</a>:<span>{image===false?'QR unavailable':'Preparing QR…'}</span>
}

export function PublicPresence(){
 const {slug,section}=useParams()
 return <Visitor key={slug} slug={slug} section={section}/>
}
function Visitor({slug,section}){
 const [visit]=useState(visitId)
 const [source]=useState(()=>trafficSource(document.referrer,location.hostname))
 const [p]=usePage('/presence/public/'+encodeURIComponent(slug)+'?include=store')
 useEffect(()=>{
  const old=document.title
  if(p?.canonicalShop)return applyPublicationInfo(p,section,location.origin)
  if(p)document.title=p.name
  return ()=>{document.title=old}
 },[p,section])
 useEffect(()=>{
  if(p)api.post('/presence/public/'+encodeURIComponent(slug)+'/visit',{visit,source,section:trackedSection(section)}).catch(()=>{})
 },[p,slug,visit,source,section])
 return <main className="pb-public">{p?<><Site p={p} slug={slug} visit={visit} section={section} shop={p.storeEnabled?<Storefront slug={slug} name={p.name} visit={visit} section={section||'home'}/>:null} tracking={p.trackingEnabled||p.storeEnabled?<OrderTracking slug={slug}/>:null} booking={p.bookingEnabled?<BookingRequest p={p} slug={slug} visit={visit}/>:null}/></>:<p>{p===false?'Page unavailable. Please check the link or try again later.':'Loading…'}</p>}</main>
}
function Site({p,slug,visit,section,shop,booking,tracking,editor,storePreview}){
 const [item,choose]=useState('')
 const article=useRef(null)
 if(!slug&&p.website?.enabled){if(['manual','online'].includes(p.website.commerce?.mode))shop=<section className="pb-preview-shop"><h2>Shop preview</h2><p>Live products are managed separately in Products, orders & bookings. This preview shows your draft catalogue only.</p>{p.catalogue.map((name,i)=><article key={i}><strong>{name}</strong><span>{p.prices?.[i]||'Price set in product manager'}</span><button disabled>Add to cart</button></article>)}</section>;if(p.website.booking)booking=<section className="pb-preview-shop"><h2>Appointment request</h2><p>Visitors can request a time once the page is published with bookings enabled.</p><button disabled>Request appointment</button></section>}
 if(!slug&&shop)tracking=<section className="pb-preview-shop"><h2>Order tracking preview</h2><p>Customers enter their reference and mobile number to view fulfilment progress and submit feedback after delivery.</p><button disabled>Find my order</button></section>
 if(booking&&slug&&p.website?.visual)booking=<BookingRequest p={p} slug={slug} visit={visit} service={item}/>
 if(p.website?.enabled)return <PremiumWebsite p={p} storePreview={storePreview} editor={editor} slug={slug} section={section} choose={choose} shop={shop} tracking={tracking} booking={booking} enquiry={<Enquiry {...{slug,item,choose,p,visit}}/>}/>
 const guide=p.studioEnquiry==='quick'&&p.studioLanguage?enquiryGuide(p):null
 function jump(to){
   const target=article.current?.querySelector(to)
   target?.focus({preventScroll:true})
   target?.scrollIntoView({behavior:'instant',block:'center'})
 }
 function askAbout(product) {
   choose(product)
   if(guide&&!slug)return jump('[data-enquiry-preview]')
   // Transfer keyboard focus and finish moving before the customer starts typing.
   const form=document.getElementById('enquire')
   form?.focus({preventScroll:true})
   form?.scrollIntoView({behavior:'instant',block:'start'})
 }
 const cover=p.photos?.[0]
 const studio=p.studioLanguage?studioText(p.studioLanguage):null
 const enquiryLabel=p.presentation&&(p.presentation.invitation||designLabels(p.studioLanguage)[p.presentation.intent])
 const trialAction=guide&&<button type="button" onClick={()=>guide.target==='services'?jump('.wb-catalogue'):askAbout('')}>
   {guide.action}<ArrowUpRight size={17}/></button>
 const title=guide?guide.title:studio?(p.industry==='food'?studio.menu:studio.items):({Restaurant:'On the menu',Studio:'Our collection',Consultancy:'How we can help'}[p.layout]||'Products & services')
 return <article ref={article} lang={guide?(p.studioLanguage==='hi'?'hi':'en'):undefined} className={'pb-site pb-simple-site'+(studio?' ds-basic':'')} data-tone={p.theme} data-layout={p.layout||'Classic'}>
  {studio&&!p.whatsapp&&!p.map&&!p.hours?<StudioCover p={p} actions={guide?trialAction:slug?null:<button type="button" disabled>{enquiryLabel||studio.ask}<ArrowUpRight size={17}/></button>}/>:<>
  {cover&&<img className="wb-cover" src={cover.src} alt={cover.alt||p.name}/>}
  <header>
   {p.logo&&<img className="wb-logo" src={p.logo} alt={p.name+' logo'}/>}
   {p.location&&<span><MapPin size={16}/>{p.location}</span>}
   <h1>{p.name}</h1><p>{p.about}</p>
   {p.hours&&<span><Clock size={16}/>{p.hours}</span>}
   <div className="pb-row">{guide?trialAction:<a href={slug?'#enquire':undefined}>{enquiryLabel||'Send enquiry'} ↓</a>}
    {p.whatsapp&&<a target="_blank" rel="noreferrer" href={slug?'https://wa.me/'+p.whatsapp.slice(1)+'?text='+encodeURIComponent('Hello '+p.name+', I would like details'+(item?' about '+item:'')+'.'):undefined}><MessageCircle size={16}/>WhatsApp</a>}</div>
   {p.map?.trim()&&<a className="wb-map" target="_blank" rel="noreferrer" href={slug?maps(p.map):undefined}><MapPin size={15}/>Open Google Maps · {p.map}</a>}
  </header></>}
  {(p.catalogue.length>0||guide||studio||!p.layout)&&<section className="wb-catalogue" tabIndex={guide?-1:undefined}><h2>{title}</h2><div className="pb-simple-catalogue" data-grid={p.presentation?.grid}>
   {p.catalogue.map((x,i)=><button className="pb-item" disabled={!slug&&!guide} key={i} onClick={()=>askAbout(x)}><span>{x}</span>{p.prices?.[i]&&<strong>{p.prices[i]}</strong>}<ArrowUpRight size={18}/></button>)}
   {!p.catalogue.length&&<p>{slug?'Contact the business to learn more.':'Add a product or service to get started.'}</p>}</div>
  </section>}
  <SocialProof p={p}/>
  {!slug&&guide?<EnquiryPreview key={p.industry+p.studioLanguage} {...{guide,p,item,choose}}/>:<Enquiry {...{slug,item,choose,p,visit,guide}}/>}
  {slug&&<div className="pb-simple-action"><a href="#enquire">{guide?(guide.target==='contact'?guide.action:studio.ask):'Send enquiry'} <ArrowUpRight size={16}/></a>{p.whatsapp&&<a aria-label="Chat on WhatsApp" href={'https://wa.me/'+p.whatsapp.slice(1)} target="_blank" rel="noreferrer"><MessageCircle size={20}/></a>}</div>}
 </article>
}
function Enquiry({slug,item,choose,p,visit,guide}){
 const [message,setMessage]=useState('')
 function pick(question){
  if(message.trim()&&!guide.questions.includes(message)&&!confirm(guide.replace))return
  setMessage(question)
 }
 const [busy,lock]=useState(false),[error,fail]=useState(''),[done,finish]=useState(false)
 async function submit(e){
  e.preventDefault()
  if(busy||!slug)return
  const data=new FormData(e.currentTarget)
  lock(true);fail('')
  try{
   await api.post('/presence/public/'+slug+'/enquiries',{
    visit,name:data.get('name'),phone:data.get('phone').replace(/[\s()-]/g,''),
    message:[item,data.get('message').trim()].filter(Boolean).join(' · '),consent:data.has('consent')
   })
   finish(true)
  }catch(err){fail(guide?.error||err.response?.data?.message||'Could not confirm submission. Check your connection.')}
  finally{lock(false)}
 }
 if(!slug&&p.studioLanguage)return <div className="ds-placeholder">{studioText(p.studioLanguage).contact}</div>
 return <section id="enquire" tabIndex={-1} aria-label={guide?.message||'Request a callback'}><h2>{guide?.message||'Request a callback'}</h2>
  {done?<p role="status">{guide?guide.sent.replace('{name}',()=>p.name):<>Thank you. Your enquiry was sent to {p.name}.</>}</p>:<form onSubmit={submit}><fieldset disabled={busy||!slug}>
   <label>{guide?.interested||'Interested in'}<select value={item} onChange={e=>choose(e.target.value)}><option value="">{guide?.general||'General enquiry'}</option>{p.catalogue.map((x,i)=><option key={i}>{x}</option>)}</select></label>
   {guide&&<Questions {...{guide,pick}} selected={message}/>}
   <label>{guide?.name||'Your name'}<input name="name" autoComplete="name" required maxLength={100}/></label>
   <PhoneField label={guide?.mobile||'Mobile number'} language={guide?p.studioLanguage:undefined} name="phone" required/>
   <label>{guide?.message||'How can we help?'}<textarea name="message" value={message} onChange={e=>setMessage(e.target.value)} rows={3} required maxLength={290}/></label>
   <label className="pb-consent"><input type="checkbox" name="consent" required
     onInvalid={e=>e.currentTarget.setCustomValidity(guide?.required||'')}
     onChange={e=>e.currentTarget.setCustomValidity('')}/> {guide?guide.consent.replace('{name}',()=>p.name):<>I agree to share my details with {p.name} so they can contact me about this enquiry.</>}</label>
   {error&&<p role="alert">{error}</p>}
   <button type="submit">{busy?guide?.sending||'Sending…':guide?.send||'Send request'}</button>
  </fieldset></form>}
 </section>
}

