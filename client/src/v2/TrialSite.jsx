import {useEffect,useRef,useState} from 'react'
import {Check,Mic,Sparkles} from 'lucide-react'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import {labels} from '../simple/copy.mjs'
import {validWork} from '../simple/firstWebsite.mjs'
import useDictation from '../simple/useDictation'
import {words} from './paths.mjs'
import {labels as providers} from './modelChoice.mjs'
import LayoutBuild from './LayoutBuild'
import {useReveal} from './useReveal'

const copy={
 title:['Design with AI','AI से डिज़ाइन बनवाएँ','AI se design banwayein'],
 note:['Tell us your preferences (optional)','अपनी पसंद बताएँ (ज़रूरी नहीं)','Apni pasand batayein (optional)'],
 notice:['Share these details, your note and language with','ये जानकारी, आपका सुझाव और भाषा भेजें','Ye details, aapki pasand aur language bhejein'],
 cost:['2 designs · 1 credit','2 डिज़ाइन · 1 क्रेडिट','2 designs · 1 credit'],
 balance:['Credits left','बचे क्रेडिट','Credits bache hain'],
 use:['Use this introduction too','यह परिचय भी रखें','Ye introduction bhi rakhein'],
 apply:['See private preview','निजी झलक देखें','Private preview dekhein'],
 keep:['Choose a layout','लेआउट चुनें','Layout chunein'],
 discard:['Discard suggestions','सुझाव हटाएँ','Sujhaav hatayein'],
 fail:['No designs available. Check your answers and try again later.','डिज़ाइन नहीं मिले। जवाब जाँचें और बाद में कोशिश करें।','Designs nahi mile. Details check karke baad mein try karein.'],
 Classic:['Classic','सादा','Simple'],Consultancy:['Services','सेवाएँ','Services'],
 Restaurant:['Food & dining','खाना और रेस्टोरेंट','Food aur dining'],Studio:['Portfolio','पोर्टफ़ोलियो','Portfolio']
}
export default function TrialSite({language,choice,b,session,busy,lock,apply,credits,refresh}){
 const t=k=>words(language,copy[k])
 const common=labels(language)
 const [note,write]=useState(''),[options,show]=useState([]),[selected,pick]=useState(null)
 const [useText,include]=useState(false),[error,warn]=useState(''),[pending,wait]=useState(false)
 const ref=useRef(null)
 useEffect(()=>()=>ref.current?.abort(),[])
 const {speak,listening}=useDictation({language,session,t:common,warn,write})
 const work=b.localOffer
 const provider=providers[choice.provider]
 const summary=t('notice')+' '+provider
 const direction=note.trim()
 const valid=validWork(work)&&(!direction||validWork(direction))
 const current=()=>sameSession(session,localStorage.getItem('rankai_token'))
 const results=useReveal(options.length)
 async function request(){
  if(ref.current||busy||listening||!valid||!credits?.remaining)return
  if(!current())return warn(common.expired)
  if(!confirm([summary+'?',work,direction,language,t('cost')].filter(Boolean).join('\n')))return
  const controller=new AbortController()
  ref.current=controller;lock(true);wait(true);warn('')
  try{
   const {data}=await api.post('/experience/simple/trial-site',{businessId:b._id,language,work,
    approval:{...choice,consent:true},...(direction?{note:direction}:{})},
    {expectedSession:session,signal:controller.signal,timeout:25000})
   if(!current()||controller.signal.aborted)return
   if(data.data?.choices?.length!==2)throw Error('Invalid options')
   show(data.data.choices)
  }catch{if(current()&&!controller.signal.aborted)warn(t('fail'))}
  finally{
   if(current()&&!controller.signal.aborted)await refresh()
   ref.current=null;lock(false);wait(false)
  }
 }
 return <div className="gb-writer ls-trial">
  <strong><Sparkles size={18}/> {t('title')} · {provider}</strong>
  {pending?<LayoutBuild language={language} work={work} name={b.name}/>:<div className="gb-writing">
   {options.length?<><h3 ref={results} role="status">{t('keep')}</h3>
    <div className="ls-picks">{options.map(option=><button type="button" key={option.layout} data-theme={option.theme} data-layout={option.layout}
     disabled={busy} aria-pressed={option===selected} onClick={()=>{pick(selected===option?null:option);include(false)}}>
     <span className="ls-swatch"><small dir="auto">{b.city}</small><b dir="auto">{b.name}</b>
      <span dir="auto">{option.about}</span></span>
     <b>{t(option.layout)} · {option.theme}{option===selected&&<Check size={16}/>}</b>
    </button>)}</div>
    {selected&&<label className="gb-suggestion"><input type="checkbox" checked={useText} disabled={busy} onChange={e=>include(e.target.checked)}/>{t('use')}</label>}
    <button type="button" className="gb-apply" disabled={busy||!selected} onClick={()=>{
     if(!current())return warn(common.expired)
     apply({layout:selected.layout,theme:selected.theme,...(useText?{about:selected.about}:{})})
    }}>{t('apply')}</button>
    <button type="button" disabled={busy} onClick={()=>{show([]);pick(null);include(false)}}>{t('discard')}</button>
   </>:<>
    <label>{t('note')}<input type="text" value={note} disabled={busy||listening} maxLength={180} onChange={e=>{warn('');write(e.target.value)}}/></label>
    <button type="button" disabled={busy} onClick={speak} aria-pressed={listening}><Mic size={17}/>{listening?common.listening:common.speak}</button>
    <div className="gb-share"><p>{summary}</p><b dir="auto">{work}</b></div>
    <button type="button" className="gb-apply" disabled={busy||listening||!valid||!credits?.remaining} onClick={request}>
     <Sparkles size={16}/>{t('cost')}</button>
    {credits&&<p>{t('balance')} · {credits.remaining}</p>}
    {!valid&&<p role="alert">{common.sensitive}</p>}
   </>}
   {error&&<p role="alert">{error}</p>}
  </div>}
 </div>
}
