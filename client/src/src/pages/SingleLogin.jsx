import {phoneCopy} from '../../simple/phoneCopy.mjs'
import {MessageCircle} from 'lucide-react'
import '../../simple/phoneDelivery.css'
import {useEffect,useRef,useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {ArrowRight,Eye,EyeOff,KeyRound,Mail,Smartphone} from 'lucide-react'
import {identifier,signInCopy} from '../../simple/loginIdentifier.mjs'
import {codeInput,listenForCode} from '../../simple/otp.mjs'
import {conversation} from '../../simple/entryConversation.mjs'
import {useAuth} from '../context/authState'
import {authFeedback,formatWait} from '../../authFeedback.mjs'
import {useCooldown} from '../../useCooldown'
import GoogleAccess from '../components/GoogleAccess'
import VerificationDemo from '../../simple/VerificationDemo'
import api from '../services/api'
import './singleLogin.css'

export default function SingleLogin({language,t,intent,methods={},onChallenge,busy,setBusy}){
  const ui=signInCopy(language),guide=conversation(language)
  const [input,write]=useState('')
  const [via,setVia]=useState('')
  const [emailFirst,emailMode]=useState(false)
  const field=useRef(null)
  const copy=phoneCopy(language)
  const [step,show]=useState('identify')
  const [password,setPassword]=useState('')
  const [visible,reveal]=useState(false)
  const [code,setCode]=useState('')
  const [challenge,setChallenge]=useState('')
  const [error,warn]=useState('')
  const [waiting,wait]=useState(0)
  const controller=useRef(null),listener=useRef(null)
  const {login}=useAuth(),navigate=useNavigate(),cooldown=useCooldown('auth')
  const account=identifier(input)
  const mobile=Boolean(account?.phone)
  const primary=methods.whatsapp&&!emailFirst&&!input.includes('@')
  const whatsApp=mobile&&methods.whatsapp
  const otp=mobile?methods.mobile:methods.emailCode
  const disabled=busy||cooldown.remaining>0
  const blocked=mobile&&!methods.mobile
  const label=mobile?'+91 •••••• '+account.phone.slice(-4):account?.email
  const submitting=busy?t.wait:cooldown.remaining?t.again+formatWait(cooldown.remaining):null

  useEffect(()=>()=>{controller.current?.abort();listener.current?.stop()},[])
  useEffect(()=>{
    if(!waiting)return
    const timer=setTimeout(()=>wait(n=>n-1),1000)
    return ()=>clearTimeout(timer)
  },[waiting])

  function cancelListener(){
    listener.current?.stop()
    listener.current=null
  }
  function change(next){
    cancelListener()
    show(next);warn('');setPassword('');reveal(false);setCode('')
    if(next==='identify'){setChallenge('');setVia('')}
  }
  function next(e){
    e.preventDefault()
    if(!account)return warn('invalid')
    if(blocked)return warn('mobileOff')
    if(whatsApp){
      if(waiting)return warn('wrong')
      return submit('send',undefined,undefined,'whatsapp')
    }
    change('password')
  }
  async function submit(action,value=code,slot=challenge,delivery=via){
    if(controller.current||disabled||!account||blocked)return
    if(action==='send'&&(!otp||waiting))return
    if(action==='verify'&&(!slot||value.length!==6))return
    const job=new AbortController()
    controller.current=job
    cancelListener()
    setBusy(true);warn('')
    try{
      if(action==='send'){
        const whatsapp=mobile&&delivery==='whatsapp'
        const pending=mobile&&!whatsapp?listenForCode(window):null
        listener.current=pending
        const {data}=await api.post('/auth/login/code/send',{
          identifier:account.phone||account.email,language,consent:true,...(whatsapp?{delivery}:{}),
        },{signal:job.signal})
        if(job.signal.aborted)return
        if(!data.challenge)throw Error()
        setVia(whatsapp?'whatsapp':mobile?'sms':'email');setChallenge(data.challenge);setPassword('');reveal(false);setCode('');wait(60);show('code')
        pending?.code.then(received=>{
          if(!job.signal.aborted&&listener.current===pending&&received){
            setCode(received)
            void submit('verify',received,data.challenge)
          }
        })
        return
      }
      const byCode=action==='verify'
      const result=await login(byCode?{challenge:slot,code:value}:{...account,password},{byCode,signal:job.signal})
      if(job.signal.aborted)return
      if(result.mfaRequired)onChallenge(result.challenge)
      else navigate('/dashboard',{replace:true})
    }catch(e){
      cancelListener()
      if(job.signal.aborted)return
      const feedback=authFeedback(e,'login')
      if(feedback.retryAfter)cooldown.start(feedback.retryAfter)
      if(action==='verify')setCode('')
      warn(action==='send'?'unavailable':action==='verify'?'wrong':'failed')
    }finally{
      controller.current=null
      if(!job.signal.aborted)setBusy(false)
    }
  }
  const notice=error&&<p role="alert">{ui[error]}</p>
  return <div className="gb-login">
    <h2 aria-live="polite">{step==='identify'?t.welcome:step==='code'?guide.verify:otp?ui.method:t.password}</h2>
    {step==='identify'?<>
      <p>{primary?copy.prompted:t.login}</p>
      <form onSubmit={next}>
        <label>{emailFirst?t.email:ui.id}<input ref={field} name="username" type={emailFirst?'email':'text'} inputMode={primary?'tel':emailFirst?'email':'text'} autoComplete="username" autoCapitalize="none"
          spellCheck={false} maxLength={254} placeholder={emailFirst?'you@example.com':ui.hint} value={input} required
          onChange={e=>{write(e.target.value);warn('');wait(0)}}/></label>
        {notice}
        <button className={'ga-submit'+(primary?' gb-whatsapp':'')} disabled={disabled||Boolean(primary&&waiting)}>
          {primary&&<MessageCircle size={19}/>}{submitting||(primary?copy.send+(waiting?' ('+waiting+')':''):guide.forward)}<ArrowRight size={17}/></button>
        {whatsApp&&<button type="button" className="gb-channel" disabled={disabled} onClick={()=>change('password')}>
          <KeyRound size={16}/>{methods.sms?copy.alt:copy.pass}</button>}
      </form>
      <GoogleAccess language={language} register={false} busy={disabled} divider={ui.or}/>
      {methods.whatsapp&&<button type="button" className="gb-channel gb-channel-email" disabled={busy}
        onClick={()=>{emailMode(!emailFirst);write('');wait(0);warn('');field.current?.focus()}}>
        {emailFirst?<Smartphone size={17}/>:<Mail size={17}/>}{emailFirst?copy.phone:guide.emailInstead}</button>}
    </>:<>
      <div className="gb-login-id">{mobile?<Smartphone size={17}/>:<Mail size={17}/>}
        <span>{label}</span><button type="button" disabled={busy} onClick={()=>change('identify')}>{ui.edit}</button>
      </div>
      {blocked?<p role="alert">{ui.mobileOff}</p>:step==='code'?<>
        <p>{ui.sent}</p>
        {via==='whatsapp'&&<div className="gb-channel-help"><MessageCircle size={17}/>{copy.help}</div>}
        <form onSubmit={e=>{e.preventDefault();submit('verify')}}>
          <label>{guide.otp}<input autoFocus autoComplete="one-time-code" inputMode="numeric" maxLength={12}
            disabled={busy} value={code} onChange={e=>{
              cancelListener()
              const entered=codeInput(e.target.value)
              setCode(entered);warn('')
              if(entered.length===6&&!e.nativeEvent.isComposing)void submit('verify',entered)
            }}/></label>
          {notice}
          <button className="ga-submit" disabled={disabled||code.length!==6}>{submitting||guide.next}<ArrowRight size={17}/></button>
          <div className="gb-retry">
            <button type="button" disabled={disabled||waiting>0} onClick={()=>submit('send')}>{guide.retry}{waiting?' ('+waiting+')':''}</button>
            <button type="button" disabled={busy} onClick={()=>change('password')}>{ui.pass}</button>
          </div>
        </form>
        <VerificationDemo intent={intent} language={language}/>
      </>:<>
        {otp&&(!whatsApp||methods.sms||challenge)&&<button type="button" className="gb-code-option" disabled={disabled}
          onClick={()=>challenge?change('code'):submit('send',undefined,undefined,mobile?'sms':'email')}>{mobile?<Smartphone size={19}/>:<Mail size={19}/>}
          {challenge?guide.verify:whatsApp?copy.other:ui.otp}<ArrowRight size={17}/></button>}
        {otp&&(!whatsApp||methods.sms||challenge)&&<div className="ga-or">{ui.or}</div>}
        <form onSubmit={e=>{e.preventDefault();submit('password')}}>
          <input hidden autoComplete="username" name="username" value={input} readOnly/>
          <div>
            <div className="ga-between"><label htmlFor="gb-login-pass">{t.password}</label><Link to="/account/forgot">{t.forgot}</Link></div>
            <div className="ga-pass">
              <input id="gb-login-pass" required name="password" type={visible?'text':'password'} autoComplete="current-password"
                disabled={busy} value={password} onChange={e=>{setPassword(e.target.value);warn('')}}/>
              <button type="button" aria-label={visible?t.hide:t.show} onClick={()=>reveal(v=>!v)}>{visible?<EyeOff size={17}/>:<Eye size={17}/>}</button>
            </div>
          </div>
          {notice}
          <button className="ga-submit" disabled={disabled}><KeyRound size={17}/>{submitting||t.signin}</button>
        </form>
      </>}
    </>}
  </div>
}
