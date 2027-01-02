import {MapPin,ArrowRight,ArrowLeft} from 'lucide-react'
import {useState} from 'react'
import {rhythmStyle} from './designStudio.mjs'
import {visualVars,visualWords} from './businessStudio.mjs'
import {pageWords} from './storePages.mjs'
import './businessCover.css'

export default function BusinessCover({p,actions,art}){
 const [index,setIndex]=useState(0)
 const {visual:v,finish,headline,tagline}=p.website
 const photo=p.photos?.[v.photo]
 const style={...visualVars(v),...rhythmStyle(p.studioRhythm)}
 const t=pageWords(p.studioLanguage),w=visualWords(p.studioLanguage)
 const featured=finish==='showcase'&&p.catalogue.length>0
 const i=index%Math.max(1,p.catalogue.length)
 return <section className="ds-cover bv" data-rhythm={p.studioRhythm?true:undefined} style={style}
   data-scene={v.scene} data-frame={v.frame} data-font={v.font} data-motion={v.motion} data-kind={p.industry}>
  <div className="ds-intro">
   <div className="bv-place">
    <b>{t[p.industry]||t.catalogue}</b>
    {p.location&&<span><MapPin size={15}/>{p.location}</span>}
   </div>
   <h1>{headline||p.name}</h1>
   {(tagline||p.about)&&<p>{tagline||p.about}</p>}
   <div className="ds-cta">{actions}</div>
   {p.hours&&<small>{p.hours}</small>}
  </div>
  <div className="bv-stage" key={v.motion}>
   <div className="bv-window" data-photo={!!photo}>
    {photo?<img className="bv-photo" src={photo.src} alt={photo.alt||p.name}/>:art}
   </div>
   <span className="bv-stamp" aria-hidden="true">{p.logo?<img src={p.logo} alt=""/>:Array.from(p.name||'').slice(0,1).join('').toUpperCase()}</span>
  </div>
  {featured&&<div className="bv-shelf">
    <button type="button" aria-label={w.previous} onClick={()=>setIndex((i+p.catalogue.length-1)%p.catalogue.length)}><ArrowLeft/></button>
    <div aria-live="polite"><small>{String(i+1).padStart(2,'0')} / {p.catalogue.length}</small><strong>{p.catalogue[i]}</strong>{p.prices?.[i]}</div>
    <button type="button" aria-label={w.next} onClick={()=>setIndex((i+1)%p.catalogue.length)}><ArrowRight/></button>
  </div>}
 </section>
}
