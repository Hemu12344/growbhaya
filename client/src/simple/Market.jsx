import CoverStudio from '../v2/CoverStudio'
import {CoverStage} from '../v2/CoverStage'
import StoreCover from './StoreCover'
import {useReveal} from '../v2/useReveal'
import {Sparkles} from 'lucide-react'
import {designLabels} from './presentation.mjs'
import {visualVars} from './businessStudio.mjs'
import DesignPicker from './DesignPicker'
import './presentation.css'
import {useEffect,useRef,useState} from 'react'
import {sameSession} from '../sessionPolicy.mjs'
import {Link,useParams} from 'react-router-dom'
import {ArrowRight,CheckCircle2,Camera,MapPin,Minus,Plus,Share2,ShoppingBag,Store,Trash2,
  Coffee,Scissors,Shirt,BookOpen,Wrench,HeartPulse,Dumbbell,ShoppingBasket} from 'lucide-react'
import api from '../src/services/api'
import {publicOrigin} from '../publicOrigin.mjs'
import {scheduleEffect} from '../scheduleEffect'
import BasketLink from './BasketLink'
import {unpackSelection,changeSelection,selectionTotal} from './basketLink.mjs'
import CatalogueCapture from './CatalogueCapture'
import {businessKind} from './styles.mjs'
import {labels} from './copy.mjs'
import {marketText,paise,displayPrice,websiteList} from './marketText.mjs'
import './market.css'

const price=(n,t)=>n==null||!Number.isFinite(n)?t.unknown:displayPrice(n)
const localPhone=value=>value.replace(/[०-९]/g,c=>String(c.charCodeAt(0)-2406)).replace(/[\s()-]/g,'').replace(/^\+91/,'')
const reload=()=>window.location.reload()
function Language({language,set}){
  return <select aria-label="Language" value={language} onChange={e=>set(e.target.value)}>
    <option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option>
  </select>
}
const icons={food:Coffee,retail:ShoppingBasket,beauty:Scissors,fashion:Shirt,learn:BookOpen,service:Wrench,care:HeartPulse,fitness:Dumbbell}
export function Catalogue({listing,t,counts,adjust,disabled,language=listing.language}){
  const [filter,setFilter]=useState('')
  const kind=businessKind([listing.name,...listing.items.map(i=>i.name)].join(' '))
  const Icon=icons[kind]||Store
  const visible=listing.items.map((item,index)=>({...item,index}))
    .filter(row=>row.name.toLowerCase().includes(filter.trim().toLowerCase()))
  const heading=useRef(null)
  const style=listing.presentation
  return <section className="mk-list" data-cover={style?.cover} data-spacing={style?.spacing} data-grid={style?.grid} data-style={style?.design} style={visualVars(style)}>
    {listing.canvas?<CoverStage design={listing.canvas} go={text=><button type="button" className="gc-link" onClick={()=>heading.current?.focus()}>{text}</button>}/>:style?.cover?<StoreCover style={language===listing.language?style:{...style,invitation:undefined}} language={language}
      onBrowse={adjust?()=>heading.current?.focus():undefined} name={listing.name} city={listing.city} items={listing.items.map(i=>i.name)}/>:<div className="mk-cover" data-kind={kind}><Icon size={34}/><h1>{listing.name}</h1>{listing.city&&<span><MapPin size={15}/>{listing.city}</span>}
     {style&&<strong>{language===listing.language&&style.invitation||designLabels(language)[style.intent]}</strong>}</div>}
    <div className="mk-body"><h2 tabIndex={-1} ref={heading}>{t.items}</h2>
      {adjust&&listing.items.length>5&&<label>{t.search}<input type="search" value={filter} onChange={e=>setFilter(e.target.value)}/></label>}
      {!visible.length&&<p role="status">{t.empty}</p>}
      {visible.map(({name,price:amount,index:i})=><div className="mk-product" key={i}>
        <div><strong>{name}</strong><small>{price(amount,t)}</small></div>
        {adjust&&<div className="mk-stepper">
          {counts[i]>0&&<><button disabled={disabled} aria-label={'− '+name} onClick={()=>adjust(i,-1)}><Minus/></button>
            <b>{counts[i]}</b></>}
          <button disabled={disabled||counts[i]>=99||(!counts[i]&&Object.keys(counts).length>=8)}
            aria-label={'+ '+name} onClick={()=>adjust(i,1)}><Plus/></button>
        </div>}
      </div>)}
    </div>
  </section>
}
function Buyer({data,path,slug}){
  const [pick,dismiss]=useState(()=>data.selectionVersion===data.version
    ?unpackSelection(location.hash,slug,data.version,data.listing.items.length):null)
  const selectedSum=pick?selectionTotal(data.listing.items,pick):null
  const [language,set]=useState(data.listing.language)
  const t=marketText(language)
  const [counts,update]=useState({})
  const [error,warn]=useState('')
  const [status,change]=useState('')
  const [id]=useState(()=>crypto.randomUUID())
  const [channel]=useState(()=>new URLSearchParams(location.search).get('via')==='qr'?'qr':'link')
  useEffect(()=>scheduleEffect(()=>{
    if(data.countViews)api.post(path+'/visit',{id,version:data.version,channel}).catch(()=>{})
  }),[data,path,id,channel])
  const basket=Object.entries(counts).map(([index,quantity])=>({index:Number(index),quantity}))
  const estimate=selectionTotal(data.listing.items,counts)
  const locked=!!status
  function adjust(i,delta){
    dismiss(null)
    update(previous=>changeSelection(previous,i,delta))
  }
  async function send(event){
    event.preventDefault()
    if(locked||!basket.length)return
    const form=new FormData(event.currentTarget)
    const phone=localPhone(form.get('mobile'))
    if(!/^[6-9]\d{9}$/.test(phone)||!form.get('name').trim())return warn(t.name+' · '+t.phone)
    change('sending');warn('')
    try{
      await api.post(path+'/enquiries',{id,...(data.countViews?{channel}:{}),version:data.version,name:form.get('name').trim(),
        phone:'+91'+phone,consent:form.has('consent'),basket})
      change('done')
    }catch(e){
      const stale=[404,409].includes(e.response?.status)
      change(stale?'stale':'')
      warn(stale?t.changed:e.response?.status===400?t.invalid:t.error)
    }
  }
  return <main className="mk mk-public" lang={language==='hi'?'hi':'en'}><div className="mk-shell">
    <header><Link to="/"><Store/> Growbhaya</Link><Language language={language} set={set}/></header>
    {pick===false&&<p role="status">{t.oldPick}</p>}
    {pick&&<section className="mk-picked">
      <h2>{t.fromLink}</h2>
      <ul>{Object.entries(pick).map(([i,qty])=>{
        const item=data.listing.items[i]
        return <li key={i}>{qty} × {item.name} · {price(item.price==null?null:item.price*qty,t)}</li>
      })}</ul>
      {selectedSum!==null&&<strong>{t.estimate} · {displayPrice(selectedSum)}</strong>}
      <p>{t.noOrder}</p>
      <div className="mk-actions">
        <button type="button" className="mk-primary" onClick={()=>{
          update(pick);dismiss(null);document.getElementById('enquiry')?.focus()
        }}>{t.usePick}</button>
        <button type="button" onClick={()=>dismiss(null)}>{t.skipPick}</button>
      </div>
    </section>}
    <div className="mk-columns"><Catalogue listing={data.listing} {...{counts,adjust,t,language}} disabled={locked}/>
      {!locked&&!!basket.length&&data.listing.items.length>5&&<a className="mk-jump" href="#enquiry"><ShoppingBag/>{t.basket} ({basket.length})<ArrowRight/></a>}
      <section id="enquiry" tabIndex={-1} className="mk-panel"><h2><ShoppingBag/>{t.basket}</h2>
        {status==='done'?<div className="mk-notice" role="status"><CheckCircle2/>{t.sent}</div>:<>
          <p>{t.select}</p>
          {basket.map(i=><div className="mk-total" key={i.index}><span>{i.quantity} × {data.listing.items[i.index].name}</span></div>)}
          {!!basket.length&&<form onSubmit={send}>
            {estimate!==null&&<div className="mk-total"><strong>{t.estimate}</strong><b>{price(estimate,t)}</b></div>}
            <label>{t.name}<input name="name" required autoComplete="name" maxLength={60} disabled={locked}/></label>
            <label>{t.phone}<input name="mobile" required type="tel" autoComplete="tel" maxLength={18} disabled={locked}/></label>
            <label className="mk-consent"><input name="consent" type="checkbox" required disabled={locked}/>{t.consent}</label>
            <button type="submit" className="mk-primary" disabled={locked}>{status==='sending'?'…':data.listing.presentation?designLabels(language)[data.listing.presentation.intent]:t.send}<ArrowRight/></button>
          </form>}
          {error&&<p role="alert">{error}</p>}
          {status==='stale'&&<button onClick={reload}>{t.retry}</button>}
        </>}
      </section>
    </div>
  </div></main>
}

const inputs=draft=>draft.items.map(item=>({name:item.name,
  amount:item.price===null?'':(item.price/100).toFixed(item.price%100?2:0)}))
function Merchant({coverStudio,data,path,session,Code,language,planOpen,business,planner,previewWebsite,backToSite,websiteRevision}){
  const [page,set]=useState(data)
  const [canvas,design]=useState(data.draft.canvas)
  const [presentation,apply]=useState(data.draft.presentation)
  const auto=!!planner?.options?.length
  const [planning,openPlanner]=useState(Boolean(planOpen||(auto&&!data.draft.presentation)))
  const [designing,designBusy]=useState(false)
  const [recent,remember]=useState(null)
  const d=designLabels(language)
  const [rows,edit]=useState(()=>inputs(data.draft))
  const [name,rename]=useState(data.draft.name)
  const [city,relocate]=useState(data.draft.city||'')
  const [review,show]=useState(false)
  const [editing,customize]=useState(()=>!data.draft.items.length||data.draft.items.length>data.plan.limit||!data.draft.city)
  const [saving,lock]=useState(false)
  const busy=saving||designing
  const [message,say]=useState('')
  const [error,warn]=useState('')
  const [capture,open]=useState(false)
  const t=marketText(language)
  const {plan,draft,visible,slug}=page
  const result=useReveal(presentation!==draft.presentation&&!planning)
  const url=publicOrigin(location.origin)+'/store/'+slug
  const over=rows.length>plan.limit
  const candidates=page.revision===0?page.candidates:undefined
  const items=rows.map(({name,amount})=>({name:name.trim(),price:paise(amount)}))
  function leaveStore(){
    const dirty=canvas!==draft.canvas||presentation!==draft.presentation||name!==draft.name||city!==(draft.city||'')||JSON.stringify(rows)!==JSON.stringify(inputs(draft))
    if(!dirty||confirm(t.discard))backToSite()
  }
  function update(index,fields){
    edit(rows.map((r,i)=>i===index?{...r,...fields}:r));warn('')
  }
  async function share(){
    try{
      if(navigator.share)await navigator.share({title:draft.name,url})
      else {await navigator.clipboard.writeText(url);say(t.copied)}
    }catch(e){if(e.name!=='AbortError')say(url)}
  }
  async function save(action){
    if(busy)return
    warn('');say('')
    if(action==='hide'&&!confirm(t.hideAsk))return
    if(action==='save'&&(!name.trim()||!city.trim()||!items.length||items.some(row=>!row.name||Number.isNaN(row.price))))return warn(t.invalid)
    lock(true)
    try{
      const {data:updated}=await api.put(path,{action,revision:page.revision,
        ...(action==='save'?{draft:{name,city,language,items,...(canvas?{canvas}:{}),...(presentation?{presentation}:{})}}:action==='share'?{approved:true}:{})},{expectedSession:session})
      if(!sameSession(session,localStorage.getItem('rankai_token')))return
      set(updated)
      if(action!=='hide'){openPlanner(false);apply(updated.draft.presentation);design(updated.draft.canvas);edit(inputs(updated.draft));rename(updated.draft.name);relocate(updated.draft.city)}
      show(action==='save')
      if(action==='share'){customize(false);window.scrollTo({top:0,behavior:'instant'})}
    }catch(e){warn(e.response?.status===409?t.changed:e.response?.status===400?t.invalid:
      e.response?.status===402?t.expired:e.response?.status===403?t.limit:t.error)}
    finally{lock(false)}
  }
  return <section className="mk mk-shell" lang={language==='hi'?'hi':'en'}>
    <header><h1><Store/>{t.title}</h1><span className="mk-badge">{plan.name}{plan.active&&' · '+rows.length+'/'+plan.limit}</span></header>
    <p>{t.summary}</p>
    {websiteRevision&&<div className="mk-source">
      {page.existing&&<p role="status">{t.kept}</p>}
      {page.transfer&&<div role="status"><strong>{t.fromSite}</strong>
        {page.transfer.omitted>0&&<p>{t.omitted} · {page.transfer.omitted}</p>}
        {page.transfer.ask>0&&<p>{t.askPrice} · {page.transfer.ask}</p>}
      </div>}
      <button type="button" disabled={busy} onClick={leaveStore}>{t.backSite}</button>
    </div>}
    {plan.active&&<small>{t.until} · {new Date(plan.endsAt).toLocaleDateString(language==='hi'?'hi-IN':'en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'})}</small>}
    {slug&&<div className="mk-link">
      {visible&&<><Code key={url} url={url+'?via=qr'} filename="growbhaya-store.png"/><div><h2><CheckCircle2/>{t.online}</h2>
        <a href={url} target="_blank" rel="noreferrer">{url}</a>
        <button onClick={share} disabled={busy}><Share2/>{t.share}</button>
        {message&&<p role="status">{message}</p>}</div></>}
      <button onClick={()=>save('hide')} disabled={busy}>{t.hide}</button>
    </div>}
    {visible&&page.selectionVersion&&!busy&&<BasketLink key={slug+':'+page.selectionVersion}
      listing={page.live} version={page.selectionVersion} {...{slug,url,t,Catalogue}}/>}
    {visible&&previewWebsite&&<div className="mk-panel mk-preview">
      <button disabled={busy} onClick={()=>previewWebsite({...websiteList(page.live),...(planner&&page.live.presentation?{presentation:page.live.presentation}:{})})}>{t.website}<ArrowRight/></button>
      <p>{t.transfer} {page.live.items.length>20&&t.firstTwenty}</p>
    </div>}
    {plan.active&&!review&&!capture&&<CoverStudio catalogue profile={{website:{enabled:true,commerce:{mode:'manual'},canvas}}} access={coverStudio} language={language} session={session} business={business._id} apply={p=>{design(p.website.canvas);customize(true)}} disabled={busy}/>}
    {plan.active&&planner&&business?.localOffer&&!review&&!capture&&<>
      <button type="button" className="ap-open" aria-expanded={planning} disabled={busy} onClick={()=>openPlanner(!planning)}>{auto?<><Sparkles/>{planning?d.close:d.storeAi}</>:d.edit}</button>
      {planning&&<DesignPicker key={business._id+language} businessId={business._id} name={name} work={business.localOffer} current={presentation}
        provider={planner.provider} options={planner.options} items={items.map(i=>i.name)} city={city} onBusy={designBusy} channel="store" recent={recent} remember={remember} {...{session,language}} disabled={busy}
        onPick={p=>{apply(p);openPlanner(false)}}/>}
      {presentation!==draft.presentation&&<div className="ap-result" ref={result} role="status">{d.applied}
       <button type="button" disabled={busy} onClick={()=>apply(draft.presentation)}>{d.undo}</button>
      </div>}
    </>}
    {!plan.active?<><p role="status">{t.expired}</p><Link to="/dashboard/subscription">{t.plans}<ArrowRight/></Link></>:<div className="mk-columns">
      <div className="mk-panel">
        {review?<><h2>{t.preview}</h2><p>{t.confirm}</p>
          <Catalogue listing={draft} t={t}/>
          <div className="mk-actions"><button disabled={busy} onClick={()=>{customize(true);show(false)}}>{t.edit}</button>
            <button className="mk-primary" disabled={busy} onClick={()=>save('share')}>{busy?'…':t.publish}<ArrowRight/></button></div>
        </>:<>
          {candidates?.length>0&&<fieldset className="ls-items" disabled={busy}>
            <legend>{t.chooseFromBrief}</legend>
            {candidates.map(item=>{
              const added=rows.some(r=>r.name.trim()===item)
              return <button key={item} type="button" aria-pressed={added} disabled={added||rows.length>=plan.limit}
                onClick={()=>{edit([...rows,{name:item,amount:''}]);warn('')}}>
                {added?<CheckCircle2 size={16}/>:<Plus size={16}/>}{item}</button>
            })}
            {!rows.length&&<p>{t.emptyList}</p>}
          </fieldset>}
          {presentation&&<Catalogue listing={{name,city,language,items,presentation}} t={t}/>}
          <h2>{t.items}</h2><p>{t.saved}</p>
          <fieldset disabled={busy}>
            {!editing?<>
              {!presentation&&<div className="mk-ready">
                <strong>{name} · {city}</strong>
                {items.map((item,i)=><div key={i}><span>{item.name}</span><small>{price(item.price,t)}</small></div>)}
              </div>}
              <div className="mk-actions"><button className="mk-edit" onClick={()=>customize(true)}>{t.adjust}</button>
                {rows.length<Math.min(plan.limit,20)&&<button onClick={()=>open(true)}><Camera/>{t.capture}</button>}</div>
            </>:<>
            <details open={!draft.city||!draft.name}>
              <summary>{name} · {city} · {t.edit}</summary>
              <label>{t.storeName}<input value={name} maxLength={120} onChange={e=>rename(e.target.value)}/></label>
              <label>{t.city}<input value={city} maxLength={100} onChange={e=>relocate(e.target.value)}/></label>
            </details>
            <div className="mk-inputs"><small>{t.item}</small><small>{t.price}</small></div>
            {rows.map((row,i)=><div className="mk-inputs" key={i}>
              <input aria-label={t.item+' '+(i+1)} maxLength={50} placeholder={t.item} value={row.name} onChange={e=>update(i,{name:e.target.value})}/>
              <input aria-label={t.price+' '+(i+1)} inputMode="decimal" placeholder="₹" maxLength={10} value={row.amount} onChange={e=>update(i,{amount:e.target.value})}/>
              <button aria-label={t.remove+' '+row.name} onClick={()=>edit(rows.filter((_,ix)=>ix!==i))}><Trash2/></button>
            </div>)}
            <div className="mk-actions">
              <button disabled={rows.length>=plan.limit} onClick={()=>edit([...rows,{name:'',amount:''}])}><Plus/>{t.add}</button>
              {rows.length<Math.min(plan.limit,20)&&<button onClick={()=>open(true)}><Camera/>{t.capture}</button>}
            </div>
            </>}
            {over&&<p role="alert">{t.limit}</p>}
            <button className="mk-primary" disabled={over||!rows.length} onClick={()=>save('save')}>{busy?'…':t.review}<ArrowRight/></button>
          </fieldset>
          {capture&&<CatalogueCapture existing={rows.map(row=>row.name)} {...{language,session}} t={labels(language)}
            close={()=>open(false)} apply={names=>{customize(true);edit([...rows,...names.map(name=>({name,amount:''}))]);open(false)}}/>}
        </>}
        {error&&<p role="alert">{error} {error===t.changed&&<button onClick={reload}>{t.retry}</button>}</p>}
      </div>
      <div className="mk-panel mk-plans"><h2>{t.plans}</h2><p>{t.benefits}</p>
        <table><thead><tr><th/><th>{t.items}</th><th>{t.credits}</th></tr></thead><tbody>
          {plan.tiers.map(row=><tr key={row.name} data-active={row.name===plan.name}><th scope="row">{row.name}</th><td>{row.limit}</td><td>{row.credits}</td></tr>)}
        </tbody></table>
        <Link to="/dashboard/subscription">{t.plans}<ArrowRight/></Link>
      </div>
    </div>}
  </section>
}
export default function Market(props){
  const {slug}=useParams()
  const path=props.path?props.path+'/market':'/presence/market/'+slug
  const source=props.path&&props.websiteRevision?path+'?websiteRevision='+props.websiteRevision:path
  const [result,receive]=useState(null)
  const session=props.session
  useEffect(()=>scheduleEffect(()=>{
    const controller=new AbortController()
    api.get(source,{signal:controller.signal,expectedSession:session,timeout:12000})
      .then(({data})=>{if(!controller.signal.aborted&&(!session||sameSession(session,localStorage.getItem('rankai_token'))))receive({source,data})})
      .catch(e=>{if(!controller.signal.aborted)receive({source,missing:e.response?.status===404,stale:e.response?.status===409})})
    return ()=>controller.abort()
  }),[source,session])
  const t=marketText(props.language||navigator.language.split('-')[0])
  if(result?.source!==source||!result.data)return <section role="status" className="mk mk-panel">
    {result?.source!==source?t.loading:result.missing?t.closed:<>{result.stale?t.changed:t.error}<button onClick={reload}>{t.retry}</button></>}
  </section>
  return props.path?<Merchant {...props} key={source} path={path} data={result.data}/>:<Buyer key={path} slug={slug} path={path} data={result.data}/>
}

export function CheckPanel({path,pending,language,session,busy,refresh}){
  const [running,run]=useState(false)
  const [error,warn]=useState('')
  const t=marketText(language)
  async function simulate(scenario){
    run(true);warn('')
    try{
      const {data}=await api.post(path+'/check-rehearsal',{scenario},{expectedSession:session})
      if(data.testOnly)refresh(data.pending)
    }catch{warn(t.error)}
    finally{run(false)}
  }
  return <div className="mk mk-panel"><strong>{t.checks}</strong><p role="status">{['udyam','aadhaar','gst'].map(key=>
    key.toUpperCase()+(pending.includes(key)?' ○':' ✓')).join(' · ')}</p>
    <div className="mk-actions">{['reject','complete','expire','revoke'].map(key=>
      <button type="button" disabled={busy||running} key={key} onClick={()=>simulate(key)}>{t[key]}</button>)}</div>
    {error&&<p role="alert">{error}</p>}
  </div>
}
