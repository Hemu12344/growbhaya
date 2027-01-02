import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,Check,Layers,RotateCcw,ShoppingBag,MessageCircle,Smartphone} from 'lucide-react'
import {providerName,sourceNames,rhythmStyle} from './designStudio.mjs'
import {ShopArt} from './StudioCover'
import './designStudio.css'

export function Direction({offer,t,advice,blend,toggle,balance,disabled,writing,request}){
  const n=offer.providers.length
  const shown=advice?advice.votes.length:n
  const cost=t.costs+' · '+n
  const short=!balance||balance.remaining<n
  const send=()=>{
    if(window.confirm(t.consent+' '+offer.providers.map(providerName).join(', ')+'?\n'+t.preview+'\n'+cost+' · '+t.credits))request()
  }
  return <section className="ds-direction" aria-busy={writing}>
    <div className="ds-stamp"><Layers size={18}/>{offer.tier} · {shown===offer.limit?shown:shown+' / '+offer.limit} {offer.limit===1?t.modelsOne:t.models}</div>
    {!advice?<><h3>{t.heading}</h3>
      {n>0?<><div className="ds-providers">{n<offer.limit&&<small>{t.short}</small>}
        {offer.providers.map(id=><span key={id}>{providerName(id)}</span>)}</div>
        <p>{t.preview} {t.credits}</p>
        <button type="button" disabled={disabled||short} onClick={send}>
          {writing?t.thinking:t.ask} · {cost}<ArrowRight size={16}/>
        </button>
        {short&&<p role="status">{t.low}</p>}</>:<p>{t.manual}</p>}
      {offer.limit<4&&<Link target="_blank" rel="noopener" to="/dashboard/subscription">
        {offer.limit===1?t.basic:t.premium}<ArrowUpRight size={16}/></Link>}
    </>:<div role="status">
      <h3>{blend===null?t.choice:blend?t.selected:t.original}</h3>
      {advice.missing.length>0&&<p>{t.unavailable} · {advice.missing.map(providerName).join(', ')}</p>}
      {blend!==null&&<><p>{advice.votes.length>1&&!advice.visual?t.reason:t.one}</p>
        <div className="ds-pair">{[false,true].map(value=><button type="button" key={String(value)} onClick={()=>toggle(value)}
          disabled={disabled} aria-pressed={value===blend}>{value===blend&&<Check size={16}/>}{value?t.blend:t.keep}</button>)}</div></>}
    </div>}
  </section>
}

export function DesignCredit({advice,index,t}){
  const names=sourceNames(advice.votes,index)
  return <small className="ds-credit">{advice.best===index&&<b>{t.best}</b>}{names.join(' · ')}</small>
}

// This is a private rehearsal. It has no session, analytics, network, cart or payment action.
export function CustomerRun({p,shop,booking,t}){
  const [item,choose]=useState(-1)
  const [review,show]=useState(false)
  const Icon=shop?ShoppingBag:MessageCircle
  const step=review?3:item===-1?1:2
  const reset=()=>{choose(-1);show(false)}
  if(!p.catalogue.length)return null
  return <section className="ds-run" data-tone={p.theme} data-design={p.studioDesign} style={rhythmStyle(p.studioRhythm)}>
    <div className="ds-run-heading"><Smartphone size={17}/>{t.test}<small>{step} / 3</small></div>
    <div className="ds-run-card">
      <div className="ds-run-art">
        {p.photos?.[0]?<img src={p.photos[0].src} alt=""/>:<ShopArt detailed={!!p.website?.visual} kind={p.industry} style={p.studioDesign}/>}
        <div><small>{p.location}</small><strong>{p.name}</strong></div>
      </div>
      <div className="ds-run-body" aria-live="polite">
        {step===1?<><b>{t.pick}</b><div className="ds-run-items">
          {p.catalogue.map((name,i)=><button key={i} type="button" onClick={()=>choose(i)}>{name} {p.prices?.[i]}<ArrowRight size={17}/></button>)}
        </div></>:<>
          <small><Icon size={17}/>{shop?t.order:booking?t.appointments:t.enquiry}</small>
          <strong>{p.catalogue[item]} {p.prices?.[item]}</strong>
          {review?<p>{shop?t.endOrder:booking?t.bookingDemo:t.endEnquiry}</p>:
            <button className="ds-run-next" type="button" onClick={()=>show(true)}>{shop?t.add:booking?t.appointment:t.askFor}<ArrowRight size={16}/></button>}
          <button className="ds-run-back" type="button" onClick={reset}><RotateCcw size={14}/>{review?t.reset:t.back}</button>
        </>}
      </div>
    </div>
    <small>{t.demo}</small>
  </section>
}
