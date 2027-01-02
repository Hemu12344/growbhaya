import BriefReview from './BriefReview'
import {useEffect,useMemo,useRef,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {ArrowLeft,ArrowRight,ArrowUp,Check,ChevronDown,Cloud,Eye,FilePlus2,Layers,Monitor,Palette,Redo2,Smartphone,Sparkles,Text,Undo2,X} from 'lucide-react'
import {guestCanvas,clearGuestCanvas,clearBrief,peekBrief} from './entry.mjs'
import {acceptable,directions,picture,plan,samples,words} from './planner.mjs'
import {documentFor,images,downloadSite,validEmail} from './site.mjs'
import {Design,Sections,TextFields} from './Controls'
import Account from './Access'
import {token,useAccess} from './useAccess'
import {premium} from './workspace.mjs'
import Writer from './Writer'
import {localIntent,localEdit} from './coauthor.mjs'
import './studio.css'

function Intro({t,create,cancel,lang,openExisting}){
 const [name,setName]=useState('')
 const [prompt,write]=useState('')
 const [error,warn]=useState(false)
 function build(e){
  e.preventDefault()
  if(!acceptable(prompt)||name&&!acceptable(name))return warn(true)
  create(plan(prompt.trim(),name,lang))
 }
 return <main className="gbsx-welcome">
  <div className="gbsx-intro">
   <span><Sparkles size={18}/>Growbhaya Agent</span>
   <h1>{t(['What are we building?','कैसी वेबसाइट बनाएँ?','Kaisi website banayein?'])}</h1>
   <p>{t(['Tell me about your work. I’ll suggest a layout and build a first draft you can edit.',
    'अपने काम के बारे में बताइए। मैं लेआउट चुनकर पहला ड्राफ़्ट बनाऊँगा जिसे आप बदल सकते हैं।',
    'Apna kaam batao. Main layout chunta hoon aur pehla draft banata hoon. Tum sab kuch edit kar sakte ho.'])}</p>
   <form onSubmit={build} autoComplete="off">
    <input value={name} onChange={e=>setName(e.target.value)} maxLength={60} aria-label={t(['Business name','नाम','Naam'])}
     placeholder={t(['Business name (optional)','व्यवसाय का नाम (वैकल्पिक)','Business ka naam (optional)'])}/>
    <textarea maxLength={500} rows={4} value={prompt} onChange={e=>write(e.target.value)} aria-label={t(['Website brief','वेबसाइट का विवरण','Website brief'])}
      placeholder={t(['I teach yoga in Pune. I want a calm, green site for private and group classes.',
       'पुणे में मेरा योग स्टूडियो है। ग्रुप और निजी क्लास के लिए हरी थीम चाहिए।','Pune mein mera yoga studio hai. Group classes aur private sessions ke liye green website chahiye.'])}/>
    {error&&<small role="alert">{t(['Use a short description without links or private details.','निजी जानकारी और लिंक के बिना काम लिखें।','Bina link ya private details ke kaam likhein.'])}</small>}
    <button className="gbsx-primary" type="submit">{t(['Build my website','वेबसाइट बनाएँ','Website banayein'])}<ArrowRight size={18}/></button>
   </form>
   <small>{t(['Local layout suggestions · No signup or credit used','लेआउट इसी डिवाइस पर · बिना खाते या क्रेडिट के','Layout isi device par · Bina signup ya credit'])}</small>
   <div className="gbsx-examples">{samples.map(([brand,...line],i)=>
    <button key={brand} type="button" onClick={()=>{setName(brand);write(t(line));warn(false)}}>
     <img src={picture(['arch','yoga','wedding'][i])} alt=""/>{brand}</button>)}</div>
   {openExisting&&<button className="gbsx-back" onClick={openExisting}><Cloud size={16}/>{t(['Update my website','मेरी वेबसाइट बदलें','Apni website update karein'])}</button>}
   {cancel&&<button type="button" className="gbsx-back" onClick={cancel}><ArrowLeft size={16}/>{t(['Back to draft','ड्राफ़्ट पर लौटें','Draft par lautein'])}</button>}
  </div>
 </main>
}

function Agent({site,t,command,message,apply,start,access}){
 const [request,ask]=useState('')
 const [input,write]=useState('')
 function send(e){
  e.preventDefault()
  if(!input.trim())return
  if(command(input.trim())===false&&acceptable(input))ask(input.trim())
  else ask('')
  write('')
 }
 return <>
  <div className="gbsx-agent-id"><span><Sparkles size={19}/></span><strong>Growbhaya Agent</strong></div>
  <div className="gbsx-said" role="status">{message||t(['Tell me what to change. Try “dark theme”, “gallery first” or “Headline: Made in Goa”.',
   'बदलाव लिखें। जैसे “गैलरी पहले”, “हरा रंग” या “शीर्षक: हमारी कहानी”।','Badlav likho. Jaise “dark theme”, “gallery pehle” ya “Headline: Made in Goa”.'])}</div>
  <form onSubmit={send} className="gbsx-command">
   <input aria-label={t(['Ask Agent','एजेंट से पूछें','Agent ko batao'])} maxLength={180} autoComplete="off" value={input} onChange={e=>write(e.target.value)}
     placeholder={t(['Ask for a change','बदलाव लिखें','Kya badlein?'])}/>
   <button type="submit" disabled={!input.trim()} aria-label={t(['Apply','बदलें','Badlein'])}><ArrowUp size={18}/></button>
  </form>
  <div className="gbsx-quick">
   {[['Dark theme','डार्क थीम','Dark theme'],['Gallery first','गैलरी पहले','Gallery pehle'],['Modern layout','मॉडर्न लेआउट','Modern layout']].map(line=>
    <button key={line[0]} type="button" onClick={()=>command(t(line))}>{t(line)}</button>)}
  </div>
  <Writer key={request} intent={localIntent(request)} {...{site,t,apply,access,request}}/>
  <button className="gbsx-light" onClick={start}><FilePlus2 size={17}/>{t(['New website','नई वेबसाइट','Nayi website'])}</button>
 </>
}

function Canvas({site,t}){
 const html=useMemo(()=>documentFor(site,images(site).map(path=>new URL(path,location.href).href)),[site])
 const ref=useRef(null)
 useEffect(()=>{
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}))
  const timer=setTimeout(()=>{if(ref.current)ref.current.src=url},100)
  return ()=>{clearTimeout(timer);URL.revokeObjectURL(url)}
 },[html])
 return <iframe ref={ref} referrerPolicy="no-referrer" sandbox="" title={t(['Website preview','वेबसाइट की झलक','Website preview'])}/>
}

const initial=(lang,brief)=>brief&&acceptable(brief)?plan(brief,'',lang):plan(words(lang,samples[0].slice(1)),samples[0][0],lang)
export default function Studio(){
 const [params]=useSearchParams()
 const lang=['hi','hinglish'].includes(params.get('lang'))?params.get('lang'):'en'
 const t=options=>words(lang,options)
 const [arrival]=useState(peekBrief)
 const [carried]=useState(()=>guestCanvas(token()))
 const [start,show]=useState(!carried&&params.get('agent')==='1')
 const [hasSite,created]=useState(!start)
 const [view,focus]=useState(false)
 const [compact,phone]=useState(false)
 const [panel,choose]=useState(()=>carried||params.get('account')==='1'?'account':window.matchMedia('(max-width: 780px)').matches?'':'agent')
 const access=useAccess((panel==='account'||panel==='agent')&&!start)
 const [history,set]=useState(()=>({past:[],site:carried||initial(lang,arrival),future:[]}))
 const {site,past,future}=history
 const [msg,say]=useState('')
 const [problem,warn]=useState('')
 const [saving,busy]=useState(false)
 const [saved,success]=useState(false)
 const last=useRef({})
 const fields=useRef(null)
 useEffect(()=>{
  clearBrief();clearGuestCanvas()
  const old=document.title
  document.title='Growbhaya Studio'
  return ()=>{document.title=old}
 },[])
 useEffect(()=>{if(fields.current)fields.current.scrollTop=0},[panel,start])
 function commit(next,key){
  const now=window.performance.now()
  const group=key&&key===last.current.key&&now-last.current.time<900
  last.current={key,time:now}
  set(old=>({past:group?old.past:[...old.past.slice(-24),old.site],site:typeof next==='function'?next(old.site):next,future:[]}))
  success(false);warn('')
 }
 const edit=(patch,key)=>commit(old=>({...old,...patch}),key)
 function onSaved(original,source,version){
  set(st=>st.site===original?{...st,site:{...st.site,source,version}}:st)
 }
 function travel(forward){
  if(forward&&!future.length||!forward&&!past.length)return
  last.current={}
  set(forward?{past:[...past,site],site:future[0],future:future.slice(1)}:{past:past.slice(0,-1),site:past.at(-1),future:[site,...future]})
  say('');warn('');success(false)
 }
 function command(input){
  const next=acceptable(input)&&localEdit(site,input)
  if(!next){
   say(!acceptable(input)?t(['Leave out private details and links.','लिंक व निजी जानकारी हटाएँ।','Private details aur links hataayein.']):
    t(['No change yet. Try a writing suggestion below or use “Headline: Your words”.','अभी बदलाव नहीं हुआ। नीचे सुझाव चुनें या “शीर्षक: आपके शब्द” लिखें।','Abhi change nahi hua. Neeche suggestion chunein ya “Headline: Aapke words” likhein.']))
   return false
  }
  commit(next)
  say(t(['Applied','बदल दिया','Badal diya'])+' · '+input)
 }
 function create(next,source){
  commit(next)
  created(true);show(false)
  choose(window.matchMedia('(max-width:780px)').matches?'':'agent')
  say(source?source+' · '+t(['Review the new draft. Undo restores the previous site.','ड्राफ़्ट जाँचें। पिछली वेबसाइट वापस ला सकते हैं।','Draft check karein. Undo se purani website la sakte hain.']):'')
 }
 async function download(){
  if(saving||!premium(access.page)||!access.eligible)return
  if(!site.name.trim()||!site.headline.trim()||!site.action.trim()||(site.email&&!validEmail(site.email))){
   choose('text')
   return warn(t(['Check your name, headline, button and email.','नाम, शीर्षक, बटन और ईमेल जाँचें।','Naam, headline, button aur email check karein.']))
  }
  busy(true);warn('')
  try{
   if(!await access.checkExport())return warn(t(['Check your plan and try again.','प्लान जाँचें और फिर कोशिश करें।','Plan check karke try karein.']))
   await downloadSite(site);success(true)
  }
  catch{warn(t(['Download failed. Check your connection.','डाउनलोड नहीं हुआ। कनेक्शन जाँचें।','Download nahi hua. Connection check karein.']))}
  finally{busy(false)}
 }
 const tabs=[
  ['agent',Sparkles,'Agent'],['text',Text,t(['Content','सामग्री','Content'])],['design',Palette,t(['Design','डिज़ाइन','Design'])],['sections',Layers,t(['Sections','भाग','Sections'])],['account',Cloud,t(['Save','सेव','Save'])]
 ]
 const undo=t(['Undo','पीछे','Undo']),redo=t(['Redo','आगे','Redo'])
 const look=t(['Preview','झलक','Preview'])
 const openAccount=()=>{focus(false);show(false);choose('account');if(fields.current)fields.current.scrollTop=0}
 const goHome='/?lang='+lang
 return <div className="gbsx" data-start={start} data-preview={view} data-panel={!!panel} lang={lang==='hi'?'hi':'en'}>
  <header className="gbsx-bar">
   <Link className="gbsx-logo" to={goHome} aria-label="Growbhaya home"><span><i/><i/><i/></span><b>Growbhaya</b> Studio</Link>
   {!start&&<>
    <div className="gbsx-devices">
     <button aria-label="Desktop" aria-pressed={!compact} onClick={()=>phone(false)}><Monitor size={17}/></button>
     <button aria-label="Phone" aria-pressed={compact} onClick={()=>phone(true)}><Smartphone size={17}/></button>
    </div>
    <div className="gbsx-actions">
     {!view&&<>
      <button aria-label={undo} title={undo} disabled={!past.length} onClick={()=>travel(false)}><Undo2 size={18}/></button>
      <button aria-label={redo} title={redo} disabled={!future.length} onClick={()=>travel(true)}><Redo2 size={18}/></button>
     </>}
     <button aria-label={view?t(['Edit','बदलें','Edit']):look} onClick={()=>focus(!view)}>{view?<X size={20}/>:<Eye size={19}/>}<span>{view?t(['Edit','बदलें','Edit']):look}</span></button>
     <button className="gbsx-primary" aria-label={t(['Save & export','सेव और डाउनलोड','Save aur download'])} onClick={openAccount}>{saved?<Check size={18}/>:<Cloud size={17}/>}<span>{t(['Save & export','सेव और डाउनलोड','Save aur download'])}</span></button>
    </div>
   </>}
   {start&&<Link className="gbsx-exit" to={goHome}><X size={20}/></Link>}
  </header>
  {start?<Intro {...{t,lang,create}} openExisting={access.eligible?openAccount:null} cancel={hasSite?()=>show(false):null}/>:<>
   {problem&&<div className="gbsx-issue" role="alert">{problem}</div>}
   <div className="gbsx-desk">
    {!view&&<nav className="gbsx-tabs">{tabs.map(([id,Icon,label])=><button key={id} aria-pressed={id===panel} onClick={()=>choose(id===panel?'':id)}><Icon size={20}/>{label}</button>)}</nav>}
    {!view&&panel&&<aside className="gbsx-panel">
     <div className="gbsx-panel-title"><b>{tabs.find(tab=>tab[0]===panel)[2]}</b>
      <button aria-label={t(['Close panel','बंद करें','Band karein'])} onClick={()=>choose('')}><ChevronDown size={18}/></button></div>
     <div className="gbsx-fields" ref={fields}>
      {panel==='account'&&<Account key={access.pick} {...{access,t,site,saving,download,onSaved}} apply={create}/>}
      {panel==='agent'&&<Agent access={access} site={site} t={t} command={command} start={()=>show(true)} apply={create} message={msg}/>}
      {panel==='text'&&<TextFields {...{site,edit,t}}/>}
      {panel==='design'&&<Design {...{site,edit,t}}/>}
      {panel==='sections'&&<Sections {...{site,edit,t}}/>}
      {(panel==='sections'||panel==='account')&&<BriefReview {...{site,t,edit,choose}}/>}
     </div>
    </aside>}
    <main className="gbsx-stage" data-phone={compact}>
     {!view&&<div className="gbsx-caption">
      <button onClick={()=>show(true)}><FilePlus2 size={15}/>{t(['New site','नई साइट','Nayi site'])}</button>
      <span>{directions.find(d=>d.id===site.category).name} · {site.layout}</span>
     </div>}
     <div className="gbsx-frame"><Canvas {...{site,t}}/></div>
     {!view&&<div className="gbsx-status">{saved?t(['HTML download started','डाउनलोड शुरू हुआ','Download shuru hua']):
       t(['Preview · Unsaved changes disappear on refresh','झलक · रिफ़्रेश करने पर बदलाव हटेंगे','Preview · Refresh par unsaved changes hatenge'])}</div>}
    </main>
   </div>
  </>}
 </div>
}
