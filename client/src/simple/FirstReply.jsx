import {useState,useEffect,useRef} from 'react'
import {ArrowRight,Mic,Square,Volume2} from 'lucide-react'
import {labels} from './copy.mjs'
import {firstWords} from './firstWords.mjs'
import {validWork} from './firstWebsite.mjs'
import {privateInput} from '../landing/freeTools.mjs'
import useDictation from './useDictation'
import './firstWebsite.css'

export default function FirstReply({language,field='work',done,session,initial='',guest=false}){
 const t=labels(language),w=firstWords(language)
 const [answer,set]=useState(initial)
 const [error,warn]=useState('')
 const max=field==='name'?120:field==='city'?100:180
 function enter(value){
  const text=value.trim().replace(/\s+/gu,' ')
  if(privateInput(text))return warn(t.sensitive)
  if(!/\p{L}/u.test(text)||text.length>max||(field==='work'&&!validWork(text)))return warn(field==='work'?w.invalid:t.invalid)
  done(text)
 }
 const {listening,speak}=useDictation({language,session,t,warn,preview:guest,
  write:(spoken,uncertain)=>{
   const next=[answer.trim(),spoken].filter(Boolean).join(field==='work'?', ':' ')
   set(next)
   if(!uncertain&&(!answer.trim()||field==='work'))enter(next)
  }})
 const question=field==='work'?w.work:w['ask_'+field]
 // Only speak the built-in question. Never send a merchant's answer to TTS.
 const spoken=useRef(null)
 const synth=window.speechSynthesis
 useEffect(()=>()=>{
  if(spoken.current)synth?.cancel()
  spoken.current=null
 },[language,synth])
 function listen(){
  if(!synth||listening)return
  if(spoken.current)synth.cancel()
  const prompt=new SpeechSynthesisUtterance(question)
  spoken.current=prompt
  prompt.lang=language==='hi'?'hi-IN':'en-IN'
  prompt.rate=.9
  prompt.onend=prompt.onerror=()=>{if(spoken.current===prompt)spoken.current=null}
  synth.speak(prompt)
 }
 const submit=guest?w.next:field==='work'?w.continue:w.nextReply
 return <div className="fw-question" data-prompt={field}>
  <h2>{question}</h2>
  {synth&&window.SpeechSynthesisUtterance&&<button className="fw-link fw-listen" type="button" disabled={listening} onClick={listen}><Volume2 size={18}/>{w.listen}</button>}
  {field==='work'&&<p>{guest?w.start:w.hint}</p>}
  <button type="button" className="fw-speak" aria-pressed={listening} onClick={()=>{if(spoken.current)synth.cancel();speak()}}>
   {listening?<Square size={20}/>:<Mic size={23}/>}{listening?t.stopMic:w.say}
  </button>
  <label><span>{w.or}</span>
   <textarea autoComplete="off" aria-label={question} rows={field==='work'?2:1} maxLength={max} value={answer}
    disabled={listening} placeholder={field==='work'?w.example:field==='name'?w.title:w.place}
    onChange={e=>{set(e.target.value);warn('')}}
    onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();enter(answer)}}}/>
  </label>
  <small aria-live="polite">{listening?t.listening:w.safe}</small>
  {error&&<p role="alert">{error}</p>}
  <button className="fw-main" type="button" onClick={()=>enter(answer)} disabled={listening||!answer.trim()}>{submit}<ArrowRight size={19}/></button>
 </div>
}
