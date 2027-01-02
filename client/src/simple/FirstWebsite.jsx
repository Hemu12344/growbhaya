import LayoutBuild from '../v2/LayoutBuild'
import DesignPicker from './DesignPicker'
import {dress} from './presentation.mjs'
import {useEffect,useRef,useState} from 'react'
import {useLocation,useNavigate} from 'react-router-dom'
import {ArrowRight,Check,Languages,LockKeyhole,Mic,PenLine,Sparkles,Square} from 'lucide-react'
import {Wordmark} from '../src/components/BusinessPreview'
import {Theme} from '../src/Site'
import {useAuth} from '../src/context/authState'
import {rememberPreference} from '../src/services/experience'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import {labels} from './copy.mjs'
import {firstWords} from './firstWords.mjs'
import {providerName} from './designStudio.mjs'
import {draftKey} from './draft.mjs'
import {ChannelChoice,StoreSample} from './ChannelChoice'
import {firstStep} from './channel.mjs'
import {readWork,saveWork,forgetWork,directions} from './firstWebsite.mjs'
import {applyLook} from './styles.mjs'
import {enquiryGuide} from './enquiryGuide.mjs'
import EnquiryPreview from './EnquiryPreview'
import CoverPhoto from './CoverPhoto'
import {pendingCover} from './coverPhoto.mjs'
import FirstReply from './FirstReply'
import StudioCover,{ShopArt} from './StudioCover'
import useDictation from './useDictation'
import {spokenDesign,studioText} from './studio.mjs'
import './shop.css'
import './firstWebsite.css'

function VoiceChoice({language,session,options,choose}){
 const [message,update]=useState('')
 const t=labels(language),v=studioText(language)
 const {listening,speak}=useDictation({language,session,t,warn:update,
  write:(words,uncertain)=>{
   const index=uncertain?null:spokenDesign(words,options,[0,1,2],0)
   if(index===null||!options[index])return update(v.unclear)
   choose(options[index])
  }})
 return <div className="fw-voice-choice">
   <button className="fw-link" type="button" aria-pressed={listening} onClick={speak}>
    {listening?<Square size={18}/>:<Mic size={19}/>}{listening?t.stopMic:firstWords(language).voicePick}
   </button>
   <small aria-live="polite">{listening?t.listening:message}</small>
 </div>
}

function Choice({look,work,family,mark,t,w,index,choose,disabled,photo}){
 return <button className="fw-choice" onClick={()=>choose(look)} disabled={disabled}>
   <span className="fw-sample ds-cover" data-tone={look.theme} data-design={look.design} data-frame={photo?'photo':undefined}>
    <span className="fw-line"><b>{index+1}</b></span>
    <strong>{work}</strong>
    <span className="ds-visual">{photo?<img src={photo} alt=""/>:<ShopArt mark={mark} kind={family} style={look.design}/>}</span>
   </span>
   <span className="fw-footer"><span>{index===0&&<small><Sparkles size={14}/>{w.first}</small>}{t[look.design]}</span>
    <b>{w.use}<ArrowRight size={17}/></b></span>
 </button>
}

function ShopSample({look,work,family,mark,photo,language,name,city,presentation,interactive}){
 const [open,toggle]=useState(false)
 const [item,choose]=useState('')
 const profile=dress(applyLook({studioMark:mark,studioLanguage:language,industry:family,studioDesign:look.design,
  ...(photo?{photos:[{src:photo}],studioFrame:'photo'}:{}),
  name:name||work,about:name?work:'',location:city,catalogue:[]},look,work),presentation)
 const guide=interactive&&enquiryGuide(profile)
 return <div className="fw-preview" aria-live="polite">
   <StudioCover p={profile} actions={guide?<button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>
      {guide.action}<ArrowRight size={16}/></button>:<></>}/>
   {guide&&open&&<div className="pb-site fw-customer" data-tone={look.theme}>
     {guide.target==='services'&&<div className="fw-offers">
       <strong>{guide.title}</strong>
       {profile.catalogue.map((row,i)=><button key={i} type="button" aria-pressed={item===row}
        onClick={()=>choose(row)}>{row}<ArrowRight size={15}/></button>)}
     </div>}
     <EnquiryPreview {...{item,guide,choose}} p={profile}/>
   </div>}
 </div>
}

export default function FirstWebsite(){
 const {workspace,user,refreshUser}=useAuth()
 const key=draftKey(user.id||user._id,workspace.id)
 const [entry,setEntry]=useState(()=>readWork(sessionStorage,key))
 const [language,setLanguage]=useState(entry.language||workspace.guidedLanguage||'en')
 const [work,setWork]=useState(entry.work||'')
 const [changing,change]=useState('')
 const [expired,expire]=useState(false)
 const [name,setName]=useState('')
 const [city,setCity]=useState('')
 const [proposal,suggest]=useState(null)
 const [recent,remember]=useState(null)
 const [busy,lock]=useState('')
 const [warning,warn]=useState('')
 const [session]=useState(()=>localStorage.getItem('rankai_token'))
 const coverPreview=!!workspace.simpleSetup.coverPreview
 const [photo,setPhoto]=useState(()=>coverPreview&&entry.design?pendingCover.read(key,session,'choice'):'')
 const [framing,setFraming]=useState(false)
 const current=()=>sameSession(session,localStorage.getItem('rankai_token'))
 const flight=useRef(null)
 const navigate=useNavigate()
 const {pathname}=useLocation()
 const {provider}=workspace.simpleSetup.firstWebsite
 const t=labels(language),w=firstWords(language)
 const {family,mark,options}=directions(work,proposal||entry)
 const look=options.find(option=>option.design===entry.design)
 const channelChoice=!!(workspace.simpleSetup.market&&workspace.simpleSetup.firstWebsite.channelChoice)
 const channel=channelChoice?(entry.channel||(look?'website':'')):''
 const store=channel==='store'
 const planner=(store&&workspace.simpleSetup.storeDesign)||workspace.simpleSetup.actionDesign
 const presentation=planner?entry.presentation:undefined
 const field=changing||(planner&&work&&store&&!presentation?'design':firstStep({work,channelChoice,channel,look,name,city}))
 const heading=useRef(null)
 useEffect(()=>{
  pendingCover.clear()
  const check=()=>{
   if(sameSession(session,localStorage.getItem('rankai_token')))return
   flight.current?.abort()
   forgetWork(sessionStorage)
   pendingCover.clear()
   expire(true)
  }
  window.addEventListener('storage',check)
  window.addEventListener('pageshow',check)
  return ()=>{
   flight.current?.abort()
   window.removeEventListener('storage',check)
   window.removeEventListener('pageshow',check)
  }
 },[session])
 useEffect(()=>{
  heading.current?.focus({preventScroll:true})
  window.scrollTo(0,0)
 },[field])
 function keep(values){
  if(!current())return warn('expired')
  const data={language,work,...(channel?{channel}:{}),...values}
  setEntry(data)
  warn('')
  return saveWork(sessionStorage,key,data)
 }
 function reply(text){
  if(!current())return warn('expired')
  warn('')
  if(field==='work'){
   if(text!==work)setPhoto('')
   setWork(text)
   suggest(null)
   change('')
   keep({work:text})
  }else if(field==='name'){
   setName(text)
   change(changing?'city':'')
  }else{
   setCity(text)
   change('')
  }
 }
 function selectChannel(value){
  if(flight.current||framing||!current())return
  if(value!==channel){
   setPhoto('')
   suggest(null)
  }
  keep(value===channel?{...entry,language,work,channel:value}:{channel:value})
  change('')
 }
 function choose(option){
  if(framing||flight.current)return
  if(keep({presentation:option.presentation,design:option.design,family,mark,order:options.map(look=>look.design)})&&pathname!=='/dashboard/presence'){
   if(photo)pendingCover.offer(key,session,'choice',photo)
   navigate('/dashboard/presence?start=first')
  }
 }
 async function submit(action){
  if(framing||flight.current)return
  if(!current())return warn('expired')
  if(action==='ai'&&!window.confirm(w.consent.replace('{provider}',providerName(provider))))return
  const controller=new AbortController()
  flight.current=controller
  const config={expectedSession:session,signal:controller.signal}
  lock(action)
  warn('')
  try{
   if(action==='ai'){
    const {data}=await api.post('/experience/simple/first-design',{work,provider,consent:true},config)
    if(!current()||controller.signal.aborted)return warn('expired')
    if(!data.data?.family)throw Error()
    suggest(data.data)
   }else{
    const {data}=await api.post('/experience/simple/confirm',{approved:true,language,name,city,offer:work,
     category:work,...(presentation?{firstPresentation:presentation}:{}),...(channel?{startWith:channel}:{}),
     ...(!store?{firstIndustry:family,firstMark:mark,preferredDesign:look.design}:{})},config)
    if(!current()||controller.signal.aborted)return warn('expired')
    if(!data.businessId)throw Error()
    if(!data.replayed)rememberPreference(user,workspace,{mode:'simple',language,goal:'sales',businessType:'small'})
    forgetWork(sessionStorage)
    if(!store&&photo)pendingCover.offer(key,session,data.businessId,photo)
    localStorage.removeItem('rankai_onboarding_pending')
    navigate('/dashboard/presence?business='+encodeURIComponent(data.businessId)+(store?'&tool=market':'&tool=launch'),{replace:true})
    void refreshUser()
   }
  }catch(err){
   if(!controller.signal.aborted)warn(!current()?'expired':action==='ai'?'fallback':err.response?.status===409?'existing':'failed')
  }finally{
   flight.current=null
   lock('')
  }
 }
 const tools=coverPreview&&<CoverPhoto {...{language,session,photo}} change={setPhoto} disabled={!!busy} lock={setFraming}/>
 const locked=!!busy||framing
 if(expired)return <main className="gs-shell fw-shell"><p role="alert">{t.expired}</p></main>
 return <main className="gs-shell fw-shell" lang={language==='hi'?'hi':'en'}>
  <header><Wordmark/><div className="gs-choices"><label className="gs-language"><Languages size={17}/>
   <select aria-label={t.language} value={language} disabled={locked} onChange={e=>setLanguage(e.target.value)}>
    <option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option>
   </select></label><Theme/></div></header>
  <section className="fw-start" ref={heading} tabIndex={-1} aria-busy={!!busy}>
   <div className="fw-status"><LockKeyhole size={15}/>{w.private}</div>
   {warning&&<p role="alert">{w[warning]||t[warning]} {warning==='existing'&&<button onClick={()=>void refreshUser()}>{w.reload}</button>}</p>}
   {field==='work'?<div className="fw-card">
     <FirstReply key="work" {...{language,session}} done={reply} initial={work}/>
     {work&&<button className="fw-link" onClick={()=>change('')}>{t.back}</button>}
    </div>:field==='channel'?<ChannelChoice key={language} {...{language,session,t,w,work}}
      choose={selectChannel} edit={()=>change('work')}/>:field==='design'?<>
     <h1>{w.pick}</h1>
     <div className="fw-summary"><strong dir="auto">{work}</strong>
      <button className="fw-link" disabled={locked} onClick={()=>change('work')}><PenLine size={15}/>{w.change}</button>
     </div>
     {channelChoice&&<button className="fw-link ap-channel" disabled={locked} onClick={()=>change('channel')}>{w.changeChannel}</button>}
     {planner?<>{!store&&tools}
       <DesignPicker key={language+work+channel} initial options={planner.options} provider={planner.provider} onBusy={v=>lock(v?'planner':'')} recent={recent} remember={remember} channel={store?'store':'website'}
         {...{work,language,session,photo}} disabled={locked} onPick={p=>choose({design:p.design,presentation:p})}/>
     </>:<>
     {provider&&<div className="fw-ai" aria-live="polite">{proposal?<span>{w.matched.replace('{provider}',providerName(provider))}</span>:
      <button className="fw-link" disabled={locked||workspace.simpleSetup.credits?.remaining===0} onClick={()=>submit('ai')}>
       <Sparkles size={17}/>{busy?t.loading:w.ai+' · '+providerName(provider)+' · '+w.one}
      </button>}</div>}
     {tools}
     {busy==='ai'&&<LayoutBuild {...{language,name,work}}/>}
     {!locked&&<VoiceChoice key={language+work+options[0].design} {...{language,session,options,choose}}/>}
     <div className="fw-layouts">{options.map((option,index)=>
      <Choice key={option.design} look={option} {...{index,work,family,mark,t,w,choose,photo}} disabled={locked}/>)}</div></>}
    </>:<div className="fw-stage">
     <div className="fw-screen">
      {channelChoice&&<button className="fw-link" disabled={locked} onClick={()=>change('channel')}>{w.changeChannel}</button>}
      {store?<><StoreSample {...{w,work,name,city,presentation,language}} edit={()=>{if(!locked)change('work')}}/>
       {planner&&<button className="fw-link" disabled={locked} onClick={()=>{change('');keep({})}}>{w.choices}</button>}</>:<>
      <div className="fw-bar"><Sparkles size={17}/>{w.builder}</div>
      <ShopSample key={field+language} {...{look,work,family,mark,photo,language,name,city,presentation}}
        interactive={field==='review'&&workspace.simpleSetup.firstWebsite.quickEnquiry}/>
      {field==='review'&&tools}
      <button className="fw-link" disabled={locked} onClick={()=>{change('');keep({family,mark,order:options.map(look=>look.design)})}}>{w.choices}</button></>}
     </div>
     <div className="fw-card">{field==='review'?<>
       <h2>{w.confirm}</h2>
       <p>{store?w.storeHold:w.hold}</p>
       <button className="fw-main" disabled={locked} onClick={()=>submit('save')}><Check size={20}/>{busy?t.loading:store?w.storeNext:t.confirm}</button>
       <button className="fw-link" disabled={locked} onClick={()=>change('name')}>{w.changeName}</button>
      </>:<FirstReply key={field} initial={field==='name'?name:city} {...{field,language,session}} done={reply}/>}</div>
    </div>}
  </section>
 </main>
}
