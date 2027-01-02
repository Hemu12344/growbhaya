import StoreCover from './StoreCover'
import {visualVars} from './businessStudio.mjs'
import {designLabels} from './presentation.mjs'
import {useState} from 'react'
import {Store,PanelsTopLeft,Mic,Square,ChevronRight,PenLine,MapPin} from 'lucide-react'
import {spokenChannel} from './channel.mjs'
import {products} from './merchantAnswers.mjs'
import useDictation from './useDictation'
import './channel.css'

export function ChannelChoice({language,session,t,w,work,choose,edit}){
 const [message,say]=useState('')
 const {listening,speak}=useDictation({language,session,t,warn:say,write:(text,uncertain)=>{
  const path=spokenChannel(text,uncertain)
  if(path)choose(path)
  else say(w.unclearChannel)
 }})
 return <>
  <h1>{w.startWhere}</h1>
  <div className="fw-summary"><strong dir="auto">{work}</strong>
   <button className="fw-link" onClick={edit}><PenLine size={16}/>{w.change}</button>
  </div>
  <div className="lc-choice">
   {[[Store,'store',w.store,w.storeHint],[PanelsTopLeft,'website',w.ownSite,w.siteHint]].map(([Icon,id,title,hint])=>
    <button key={id} type="button" data-path={id} onClick={()=>choose(id)}>
     <span><Icon size={24}/></span><span><b>{title}</b>{hint}</span><ChevronRight size={19}/>
    </button>)}
  </div>
  <button className="fw-speak" type="button" onClick={speak} aria-pressed={listening}>
   {listening?<Square size={18}/>:<Mic size={20}/>}{listening?t.stopMic:w.sayChannel}
  </button>
  <p role="status">{listening?t.listening:message||w.moveLater}</p>
 </>
}

export function StoreSample({w,name,work,city,edit,language,presentation}){
 return <div className="lc-sample" data-cover={presentation?.cover} data-grid={presentation?.grid} style={visualVars(presentation)}>
  {presentation?.cover?<StoreCover {...{name,language,city}} items={products(work)} style={presentation}/>:<><header><Store size={28}/><strong dir="auto">{name||w.store}</strong>{city&&<span><MapPin size={16}/>{city}</span>}</header>
  {presentation&&<strong>{presentation.invitation||designLabels(language)[presentation.intent]}</strong>}</>}
  <div>{products(work).slice(0,5).map(item=><b key={item} dir="auto">{item}</b>)}</div>
  <button className="fw-link" onClick={edit}><PenLine size={15}/>{w.change}</button>
 </div>
}
