import {designLabels} from './presentation.mjs'
import {visualVars} from './businessStudio.mjs'
import './presentation.css'
import {trades} from './tradeDirections.mjs'
import WorkArt from './WorkArt'
import TradeArt from './TradeArt'
import BusinessArt from './BusinessArt'
import BusinessCover from './BusinessCover'
import Ceramics from './Ceramics'
import {useState} from 'react'
import {MapPin,ArrowUpRight,ArrowLeft,ArrowRight,GraduationCap,Scissors,HeartPulse,Sun,Wrench,Store} from 'lucide-react'
import {studioText} from './studio.mjs'
import './studio.css'
import './designStudio.css'
import {rhythmStyle} from './designStudio.mjs'

const marks={learn:GraduationCap,beauty:Scissors,care:HeartPulse,fitness:Sun,service:Wrench}
// Original illustrations are decorative. A real cover photo or logo supplied
// by the merchant always takes precedence over the category artwork.
export function ShopArt({kind,style,detailed,mark}){
 if(kind==='other'&&mark)return <WorkArt mark={mark} style={style}/>
 if(trades[kind])return <TradeArt kind={kind}/>
 if(detailed&&['beauty','fitness','learn','care','service'].includes(kind))return <BusinessArt kind={kind}/>
 if(kind==='craft')return <Ceramics style={style}/>
 const Mark=marks[kind]||Store
 return <svg className="ds-art" viewBox="0 0 320 295" aria-hidden="true" fill="none">
  <circle cx="157" cy="149" r="134" fill="currentColor" opacity=".1"/>
  <circle cx="157" cy="149" r="123" stroke="currentColor" opacity=".5" strokeDasharray="2 7"/>
  <path d="m251 31 4 15 15 5-15 4-4 16-5-16-15-4 15-5ZM54 76l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z" fill="var(--sun)"/>
  <ellipse cx="163" cy="239" rx="113" ry="18" fill="#140909" opacity=".19"/>
  {kind==='food'?<g>
    <path d="M214 214Q243 146 275 108Q282 149 244 176Q293 146 302 155Q284 198 232 201Z" fill="#9ab89b"/>
    <ellipse cx="151" cy="217" rx="121" ry="24" fill="var(--sun)"/>
    <ellipse cx="151" cy="213" rx="110" ry="18" fill="#fff1d1"/>
    <ellipse cx="151" cy="218" rx="74" ry="11" fill="#bc7949" opacity=".52"/>
    <path d="M216 130C293 97 284 187 213 179" stroke="#f8e4bc" strokeWidth="14"/>
    <path d="M62 119Q62 180 113 213Q144 223 181 213Q231 186 232 119Z" fill="#fff8e9"/>
    <path d="M62 119Q62 180 113 213Q144 223 181 213Q121 207 103 129Z" fill="#e5c29d"/>
    <ellipse cx="147" cy="118" rx="85" ry="21" fill="#f6ddb8"/>
    <ellipse cx="147" cy="119" rx="76" ry="15" fill="#63341d"/>
    <ellipse cx="147" cy="121" rx="62" ry="11" fill="#b26a3a"/>
    <path d="M147 130Q105 117 122 114Q135 112 147 121Q161 111 174 114Q184 119 147 130" fill="#fff3dd"/>
    <path d="M132 84C105 58 150 57 132 30M167 79C150 60 179 56 170 41" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/>
    <path d="M163 168q20-30 10 1q-4 9-17 14q-24-16-13-22q8-4 13 6" fill="#b36241"/>
  </g>:kind==='fashion'?<g>
    <path d="M148 56a12 12 0 1 1 13 12v13L70 125h179l-88-44" stroke="var(--sun)" strokeWidth="5" strokeLinejoin="round"/>
    <path d="m124 93 13-8q20 32 46 0l14 7 9 33-20 27 51 74q-73 30-151 0l50-74-20-27Z" fill="#fff1d5"/>
    <path d="M136 151h50l-26 88-32-4z" fill="#e9b584"/>
    <path d="m123 97 63 56 36 78-37 7-28-79z" fill="#d66b60"/>
    <path d="M135 151h52" stroke="#774033" strokeWidth="6"/>
  </g>:kind==='retail'?<g>
    <path d="M104 164C93 113 40 64 76 62Q92 59 114 96Q102 34 128 34Q157 39 154 157" fill="#91bb83"/>
    <rect x="211" y="28" width="41" height="140" rx="20" transform="rotate(22 211 28)" fill="#ffcd83"/>
    <path d="m213 61 19 2m-27 21 18 3m-30 20 19 2" stroke="#b25b30" strokeWidth="6" strokeLinecap="round"/>
    <circle cx="170" cy="101" r="35" fill="#e36445"/>
    <path d="M169 72q-18-39-49-19q12 24 49 19" fill="#409571"/>
    <path d="M71 109H247L227 237H91Z" fill="#fae4bb"/>
    <path d="M71 109H104L121 237H91Z" fill="#e0ad71"/>
    <path d="M121 129q34 98 78 0" stroke="#69351e" strokeWidth="7" strokeLinecap="round"/>
  </g>:<g color="var(--sun)"><Mark x="82" y="66" width="155" height="155" strokeWidth={1.1}/></g>}
 </svg>
}

export default function StudioCover({p,actions}){
 const t=studioText(p.studioLanguage)
 const [index,select]=useState(0)
 const c=p.website?.enabled?p.website:{}
 const featured=c.finish==='showcase'&&p.catalogue.length
 const i=index%Math.max(1,p.catalogue.length)
 const image=p.photos?.[0]
 const style=c.design||p.studioDesign||({Restaurant:'Editorial',Studio:'Modern',Consultancy:'Elegant'}[p.layout]||'Modern')
 if(c.visual)return <BusinessCover p={p} actions={actions} art={<ShopArt detailed mark={p.studioMark} kind={p.industry} style={style}/>}/>
 return <section className="ds-cover" data-frame={image&&!c.finish?p.studioFrame:undefined} data-rhythm={p.studioRhythm?true:undefined} style={{...rhythmStyle(p.studioRhythm),...visualVars(p.presentation)}} data-cut={p.presentation?.frame} data-design={style} data-tone={p.theme} data-finish={c.finish||'classic'}>
   <div className="ds-intro">
     {p.location&&<span><MapPin size={14}/>{p.location}</span>}
     <h1>{c.headline||p.name}</h1>
     {(c.tagline||p.about)&&<p>{c.tagline||p.about}</p>}
     <div className="ds-cta">{actions||<a href="#enquire">{p.presentation?(p.presentation.invitation||designLabels(p.studioLanguage)[p.presentation.intent]):t.ask}<ArrowUpRight size={17}/></a>}</div>
   </div>
   <div className="ds-visual">{image?<img src={image.src} alt={image.alt||p.name}/>:p.logo?<img className="ds-logo" src={p.logo} alt={p.name}/>:<ShopArt mark={p.studioMark} kind={p.industry} style={style}/>}</div>
   {Boolean(featured)&&<div className="ds-feature">
     <button type="button" aria-label="Previous" onClick={()=>select((i+p.catalogue.length-1)%p.catalogue.length)}><ArrowLeft/></button>
     <div aria-live="polite"><small>{String(i+1).padStart(2,'0')} / {p.catalogue.length}</small>
       <strong>{p.catalogue[i]}</strong> {p.prices?.[i]}</div>
     <button type="button" aria-label="Next" onClick={()=>select((i+1)%p.catalogue.length)}><ArrowRight/></button>
   </div>}
 </section>
}
