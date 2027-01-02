import {CalendarDays,ShoppingBag,MessagesSquare,Check,Palette,ChevronDown,RotateCcw} from 'lucide-react'
import {colorSets,visualWords,recommendVisual,applyVisual,recommendedGoal} from './businessStudio.mjs'
import {pageWords} from './storePages.mjs'
import './businessTools.css'

const icons={appointments:CalendarDays,orders:ShoppingBag,enquiries:MessagesSquare}
export function OrderOptions({value,choose,disabled,language,legacy}){
 const t=visualWords(language)
 const items=['arrange','pickup','delivery','both']
 if(legacy)items.unshift('original')
 return <div className="vt-options"><strong>{t.choices}</strong>
  <div>{items.map(key=><button type="button" key={key} disabled={disabled} aria-pressed={(value||'original')===key}
   onClick={()=>choose(key==='original'?undefined:key)}>{t[key]}</button>)}</div>
  <small>{t.consent}</small>
 </div>
}

export function BusinessGoals({language,kind,shop,booking,online,change,disabled,hint,shopHelp}){
 const t=visualWords(language),first=recommendedGoal(kind)
 const items=[first,...Object.keys(icons).filter(key=>key!==first)]
 const current=shop?'orders':booking?'appointments':'enquiries'
 return <section className="vt-goals">
  <strong>{t.action}</strong>
  <div>{items.map(key=>{
   const Icon=icons[key]
   return <button type="button" key={key} disabled={disabled||(online&&key!=='orders')} aria-pressed={key===current}
     onClick={()=>change(key==='orders',key==='appointments'||(key==='orders'&&shop&&booking))}>
     <Icon size={20}/><span>{t[key]}</span>{key===first&&<small>{hint}</small>}
    </button>
  })}</div>
  {booking&&!shop&&<button type="button" className="vt-extra" disabled={disabled} onClick={()=>change(true,true)}>
    <ShoppingBag size={16}/>{t.shopExtra}</button>}
  {shop&&<button type="button" className="vt-extra" disabled={disabled} aria-pressed={booking} onClick={()=>change(true,!booking)}>
    {booking&&<Check size={16}/>}{t.bookExtra}</button>}
  {shop&&<p>{shopHelp}</p>}
  {booking&&<p>{t.review}</p>}
 </section>
}

export function VisualTools({p,access,language,change,disabled}){
 const t=visualWords(language),pt=pageWords(language)
 const v=p.website.visual||recommendVisual(p,access)
 const set=values=>change({page:applyVisual(p,{...v,...values})})
 function buttons(key){
  if(access[key].length<2)return null
  return <fieldset data-field={key}><legend>{t[key]}</legend>
    <div>{access[key].map(option=><button type="button" key={option} disabled={disabled} data-option={option}
     aria-label={t[option]} title={t[option]} aria-pressed={v[key]===option}
     onClick={()=>set({[key]:option})}>
     {key==='tone'?<i style={{background:'linear-gradient(125deg,'+colorSets[option][2]+' 55%,'+colorSets[option][3]+' 55%)'}}/>:
      <>{key==='scene'&&<i/>}{t[option]}</>}
    </button>)}</div></fieldset>
 }
 return <details className="vt-style">
  <summary><Palette/>{t.visuals}<ChevronDown/></summary>
  <button type="button" disabled={disabled} onClick={()=>change({page:applyVisual(p,recommendVisual(p,access))})}>
    <RotateCcw/>{t.recommended}</button>
  {buttons('scene')}{buttons('tone')}{buttons('font')}{buttons('frame')}{buttons('motion')}
  {p.photos?.length>0&&<fieldset><legend>{pt.photo}</legend><div>
   <button type="button" disabled={disabled} aria-pressed={v.photo===undefined} onClick={()=>set({photo:undefined})}>{pt.art}</button>
   {p.photos.map((photo,i)=><button type="button" disabled={disabled} key={i} aria-label={pt.photo+' '+(i+1)}
    aria-pressed={v.photo===i} onClick={()=>set({photo:i})}><img src={photo.src} alt=""/></button>)}
  </div></fieldset>}
  {v.photo!==undefined&&buttons('focus')}
  {access.motion.length<3&&<small>{access.motion.length===1?t.crop:t.upgrade}</small>}
 </details>
}
