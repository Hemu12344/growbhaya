import {useSite} from '../siteState'
import {phoneCopy} from './phoneCopy.mjs'
import {MessageCircle} from 'lucide-react'
import './phoneDelivery.css'
import {finalSpeech} from './merchantAnswers.mjs'
import VerificationDemo from './VerificationDemo'
import {codeInput,listenForCode} from './otp.mjs'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Building2,Check,ChevronRight,Globe2,Mic,Smartphone,Sparkles,Square,Store} from 'lucide-react'
import {Link} from 'react-router-dom'
import {conversation,digits,spokenIntent} from './entryConversation.mjs'
import api from '../src/services/api'
import {useAuth} from '../src/context/authState'
import {registrationCopy} from '../src/pages/registrationCopy.mjs'
import './entryConversation.css'

export function LanguageChoice({language,change,disabled}){
  return <div className="gb-language-choice" role="group" aria-label={conversation(language).language}>
    {Object.entries({hi:'हिन्दी',hinglish:'Hinglish',en:'English'}).map(([id,label])=>
      <button key={id} type="button" disabled={disabled} lang={id==='hi'?'hi':'en'}
        aria-pressed={id===language} onClick={()=>change(id)}>{label}</button>)}
  </div>
}

export function LanguageWelcome({language,choose}){
  const t=conversation(language)
  return <div className="gb-intake gb-language-start">
    <div className="gb-guide"><Sparkles size={17}/>{t.guide}</div>
    <h2>{t.choose}</h2>
    {Object.entries({hi:'हिन्दी',hinglish:'Hinglish',en:'English'}).map(([id,label])=>
      <button key={id} type="button" className="gb-language-card" lang={id==='hi'?'hi':'en'}
        data-language={id} data-suggest={language===id} onClick={()=>choose(id)}>
        <span>{id==='hi'?'अ':id==='hinglish'?'Aa':'A'}</span>
        <span><strong>{label}</strong><small>{conversation(id).hello}</small></span>
        <ChevronRight size={18}/>
      </button>)}
  </div>
}

export function FirstQuestion({language,onPick,mobilePilot,dualSignup}){
  const t=conversation(language)
  const wa=useSite().phoneOptions?.whatsapp
  const [suggest,setSuggest]=useState(null)
  const [listening,hear]=useState(false)
  const mic=useRef(null)
  useEffect(()=>()=>{const active=mic.current;mic.current=null;active?.abort()},[])
  function speak(){
    if(mic.current){mic.current.stop();return}
    const Voice=window.SpeechRecognition||window.webkitSpeechRecognition
    if(!Voice)return setSuggest('unknown')
    if(!window.confirm(t.permission))return
    try{
      const voice=new Voice()
      mic.current=voice
      voice.lang=language==='en'?'en-IN':'hi-IN'
      voice.interimResults=false
      voice.onresult=e=>{
        if(mic.current!==voice)return
        const result=finalSpeech(e)
        if(!result)return
        const intent=spokenIntent(result.text)
        if(!intent||result.uncertain)return setSuggest(intent||'unknown')
        mic.current=null
        hear(false)
        onPick(intent)
      }
      voice.onerror=()=>{if(mic.current===voice){mic.current=null;hear(false);setSuggest('unknown')}}
      voice.onend=()=>{if(mic.current===voice){mic.current=null;hear(false)}}
      setSuggest(null);hear(true);voice.start()
    }catch{mic.current=null;hear(false);setSuggest('unknown')}
  }
  return <div className="gb-intake">
    <div className="gb-guide"><Sparkles size={17}/>{t.guide}</div>
    <h2>{t.welcome}</h2>
    {[[Store,'local'],[Globe2,'web'],[Building2,'team']].map(([Icon,id])=>
      <button className="gb-path" key={id} type="button" data-suggest={suggest===id} onClick={()=>onPick(id)}>
        <span><Icon size={21}/></span><span><strong>{t[id]}</strong><small>{id==='local'&&dualSignup?(wa?phoneCopy(language).first:t.first):id==='local'&&!mobilePilot?t.previewNote:t[id+'Note']}</small></span>
        {suggest===id?<Check size={18}/>:<ChevronRight size={18}/>}
      </button>)}
    <button type="button" className="gb-speak" aria-pressed={listening} onClick={speak}>
      {listening?<Square size={17}/>:<Mic size={17}/>}{listening?t.stop:t.say}
    </button>
    <button type="button" className="gb-later" onClick={()=>onPick(null)}>{t.decideLater}</button>
    {suggest&&<p role="status">{suggest==='unknown'?t.noMic:t.heard}</p>}
  </div>
}

export function MobileEntry({language,kind,alternatives,intent='local',expired,register,onBack,onEmail,onVerified,onBusy}){
  const t=conversation(language),legal=registrationCopy({language})
  const {phoneOptions}=useSite()
  const copy=phoneCopy(language)
  const [sms,selectSMS]=useState(false)
  const [sentVia,setSentVia]=useState(null)
  const wa=sentVia?sentVia==='whatsapp':Boolean(kind&&phoneOptions?.whatsapp&&(!sms||!phoneOptions.sms))
  const [ready,setReady]=useState(kind?true:null)
  const [session]=useState(()=>kind==='member'?localStorage.getItem('rankai_token'):undefined)
  const [phone,setPhone]=useState('')
  const [code,setCode]=useState('')
  const [challenge,setChallenge]=useState('')
  const [waiting,setWaiting]=useState(0)
  const [error,warn]=useState('')
  const [busy,setBusy]=useState(false)
  const {verifyMobile}=useAuth()
  const flight=useRef(null)
  const listener=useRef(null)
  function stopListening(){
    listener.current?.stop()
    listener.current=null
  }
  const purpose=kind||(register?'register':'login')
  useEffect(()=>{
    const controller=new AbortController()
    if(!kind)api.get('/auth/mobile/ready',{signal:controller.signal,timeout:8000})
      .then(({data})=>setReady(data.available===true)).catch(()=>{if(!controller.signal.aborted)setReady(false)})
    return ()=>{controller.abort();flight.current?.abort();stopListening()}
  },[kind])
  useEffect(()=>{
    if(!waiting)return
    const id=setTimeout(()=>setWaiting(n=>Math.max(0,n-1)),1000)
    return ()=>clearTimeout(id)
  },[waiting])
  async function respond(verify,value=code,slot=challenge){
    if(flight.current||!ready||(!verify&&waiting))return
    if(!/^[6-9][0-9]{9}$/.test(phone))return warn('invalid')
    if(verify&&(!slot||!/^[0-9]{6}$/.test(value)))return warn('incorrect')
    stopListening()
    const controller=new AbortController()
    flight.current=controller
    setBusy(true);onBusy(true);warn('')
    try{
      if(verify){
        const payload={challenge:slot,code:value}
        const result=kind?(await api.post('/auth/mobile/'+kind+'/verify',payload,
          {signal:controller.signal,expectedSession:session})).data.data:
          await verifyMobile(purpose,payload,controller.signal)
        if(kind==='member'&&localStorage.getItem('rankai_token')!==session)return
        if(!controller.signal.aborted)onVerified(result)
      }else{
        const pending=wa?null:listenForCode(window)
        listener.current=pending
        const {data}=await api.post('/auth/mobile/'+purpose+'/send',{phone,language,consent:true,...(wa?{delivery:'whatsapp'}:{})},{signal:controller.signal,expectedSession:session})
        if(controller.signal.aborted)return
        if(!data.challenge)throw Error()
        setSentVia(wa?'whatsapp':'sms');setChallenge(data.challenge);setCode('');setWaiting(data.wait)
        if(pending)pending.code.then(received=>{
          if(listener.current!==pending||!received)return
          setCode(received)
          void respond(true,received,data.challenge)
        })
      }
    }catch(e){
      stopListening()
      if(controller.signal.aborted)return
      const response=e.response
      if(response?.status===429){
        setWaiting(Math.min(86400,Number(response.headers?.['retry-after'])||60));warn('limit')
      }else if(response?.data?.code==='MOBILE_SIGNUP_REQUIRED')warn('missing')
      else warn(response?.status===400?(verify?'incorrect':'invalid'):'unavailable')
    }finally{
      flight.current=null;setBusy(false);onBusy(false)
    }
  }
  return <div className="gb-intake">
    <button type="button" className="gb-return" disabled={busy} onClick={onBack}><ArrowLeft size={16}/>{kind==='member'?t.exit:register?t.switch:t.alternative}</button>
    <div className="gb-guide"><Smartphone size={17}/>{kind?t.guide:t.local}</div>
    <h2 aria-live="polite">{challenge?t.verify:t.phone}</h2>
    {ready===null?<p role="status">{t.wait}</p>:!ready?<p role="alert">{t.unavailable}</p>:
      <form onSubmit={e=>{e.preventDefault();respond(Boolean(challenge))}} aria-busy={busy}>
        {!kind&&<small className="gb-pilot">{t.sandbox}</small>}
        {expired&&!challenge&&<p role="alert">{t.expired}</p>}
        {challenge?<><p>{t.sent} <strong>•••• {phone.slice(-4)}</strong></p>
          <label>{t.otp}<input autoFocus key="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={12}
            value={code} disabled={busy} onChange={e=>{
              stopListening()
              const next=codeInput(e.target.value)
              setCode(next);warn('')
              if(next.length===6&&!e.nativeEvent.isComposing)void respond(true,next)
            }}/></label>
          {wa&&<p className="gb-channel-help"><MessageCircle size={17}/>{copy.help}</p>}
          <small>{t.expire}</small>
        </>:<><p>{kind?(wa?copy[kind]:t[kind]):t.hint}</p><label>{t.number}
          <span className="gb-number"><span>+91</span><input key="tel" type="tel" inputMode="numeric" autoComplete="tel-national"
            value={phone} maxLength={15} disabled={busy} onChange={e=>{
              const value=digits(e.target.value).replace(/[\s()-]/g,'').replace(/^\+91/,'')
              setPhone(value);warn('')
            }}/></span>
          </label>
          {register&&<small>{legal.legal}<Link to="/terms" target="_blank" rel="noopener">{legal.terms}</Link>{legal.and}<Link to="/privacy" target="_blank" rel="noopener">{legal.privacy}</Link>{legal.end}</small>}
        </>}
        {error&&<p role="alert">{kind&&error==='unavailable'?(wa?copy.failed:t.delivery):t[error]}</p>}
        <button className={'ga-submit'+(wa&&!challenge?' gb-whatsapp':'')} disabled={busy||(challenge?code.length!==6:waiting>0)}>
          {wa&&!challenge&&<MessageCircle size={19}/>}{busy?t.wait:challenge?t.next:(wa?copy.send:t.send)+(waiting?' ('+waiting+')':'')}<ArrowRight size={17}/>
        </button>
        {challenge&&<div className="gb-retry"><button type="button" disabled={busy||waiting>0} onClick={()=>respond(false)}>{t.retry} {waiting>0&&'('+waiting+')'}</button>
          <button type="button" disabled={busy} onClick={()=>{stopListening();setSentVia(null);setChallenge('');setCode('');warn('');setWaiting(0)}}>{t.edit}</button></div>}
      </form>}
    {!challenge&&kind&&phoneOptions?.sms&&<div className="gb-channel-row">
      <button type="button" className="gb-channel" disabled={busy} onClick={()=>{selectSMS(!sms);warn('')}}>{wa?copy.other:copy.back}</button>
    </div>}
    {!challenge&&alternatives&&<div className="gb-methods"><small>{copy.later}</small>{alternatives}</div>}
    {challenge&&<VerificationDemo intent={intent} language={language}/>}
    {register&&!kind&&<button type="button" className="gb-return" onClick={onEmail} disabled={busy}>{t.alternative}</button>}
  </div>
}
