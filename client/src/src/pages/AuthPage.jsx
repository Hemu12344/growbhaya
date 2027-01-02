import {readBrief} from '../../v2/paths.mjs'
import {shopForRegistration,forgetRegistration} from '../../studio/shopEntry.mjs'
import SingleLogin from './SingleLogin'
import {firstWords} from '../../simple/firstWords.mjs'
import FirstReply from '../../simple/FirstReply'
import ShopPreview from '../../simple/ShopPreview'
import {emptyDraft} from '../../simple/draft.mjs'
import {FirstQuestion,LanguageChoice,LanguageWelcome,MobileEntry} from '../../simple/EntryConversation'
import {conversation} from '../../simple/entryConversation.mjs'
import {ProductStories, DemoPreference} from '../../landing/ProductStories'
import {registrationCopy} from './registrationCopy.mjs'
import {readChoice,publicRollout} from '../../simple/startChoice.mjs'
import {Wordmark} from '../components/BusinessPreview'
import {registrationDestination,entryLink} from '../../simple/entryDraft.mjs'
import { useSite } from '../../siteState'
import { useEffect, useRef, useState } from 'react'
import AuthFeedback from '../../AuthFeedback'
import { authFeedback, formatWait } from '../../authFeedback.mjs'
import { useCooldown } from '../../useCooldown'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {ArrowRight,Eye,EyeOff,ArrowLeft,ScanSearch,Smartphone} from 'lucide-react'
import { Theme } from '../Site'
import GoogleAccess from '../components/GoogleAccess'
import MfaLogin from '../components/MfaLogin'
import './access.css'
import { useAuth } from '../context/authState'

export default function AuthPage() {
const {content,trialDays,firstWebsite,dualSignup,loginMethods,phoneOptions}=useSite()
const unified=publicRollout(import.meta.env.VITE_UNIFIED_LOGIN)
const {search,state}=useLocation()
const assisted=publicRollout(import.meta.env.VITE_ASSISTED_SIGNUP)
const mobilePilot=!dualSignup&&assisted&&import.meta.env.VITE_MOBILE_SIGNUP_PILOT==='true'
const requestedLanguage=new URLSearchParams(search).get('lang')
const language=['hi','hinglish','en'].includes(requestedLanguage)?requestedLanguage:
  /^hi/i.test(navigator.language)?'hi':'en'
const choice=readChoice(search)||(assisted?{intent:'local',language}:null)
const guide=conversation(language)
const [handoff]=useState(()=>assisted&&!content.pauseSignup&&choice?.intent==='local'&&new URLSearchParams(search).get('mode')==='register'&&shopForRegistration(state?.shopRef,language))
useEffect(()=>{forgetRegistration()},[])
const [brief]=useState(()=>state?.v2&&choice&&readBrief(sessionStorage,choice.intent))
const [path,setPath]=useState(brief?'professional':handoff?(mobilePilot?'mobile':'professional'):'ask')
const [shop,setShop]=useState(()=>handoff||(brief&&choice.intent==='local'?{...emptyDraft(language),...brief,step:'review'}:emptyDraft(language)))
const draft={...shop,language}
const preview=path==='professional'&&choice?.intent==='local'&&(shop.step==='review'||shop.firstWork)?draft:null
function updateShop(changes){
  setShop(current=>({...current,...changes}))
}
const [languageChosen,setLanguageChosen]=useState(false)
const [detail,setDetail]=useState(0)
const [manual,showManual]=useState(false)
const [inboxFirst,chooseInbox]=useState(false)
const [mobileProof,setMobileProof]=useState('')
const [expired,setExpired]=useState(false)
function resetAccount(retry=false){
  chooseInbox(false)
  setMobileProof('')
  showManual(false)
  setExpired(retry)
  setDetail(0)
  setForm(f=>({...f,password:'',workspaceName:''}))
  setShowPassword(false)
  setError(null)
}
const [phoneBusy,setPhoneBusy]=useState(false)
const t=registrationCopy(choice)
const withChoice=path=>choice?entryLink(path,choice.intent,choice.language):path
const navigate = useNavigate()
const { login, register } = useAuth()

const [mode, setMode] = useState(new URLSearchParams(window.location.search).get('mode')==='register'?'register':'login')
const [showPassword, setShowPassword] = useState(false)
const [loading, setLoading] = useState(false)
const [error, setError] = useState(null)
const cooldown = useCooldown('auth')
const inFlight = useRef(false)
const showValidation = message => setError({ title: t.check, message, tone: 'error' })
const [challenge,setChallenge]=useState('')

const [form, setForm] = useState({
name: '',
email: '',
password: '',
workspaceName: '',
})

const quickSignup = publicRollout(import.meta.env.VITE_QUICK_SIGNUP)
const isRegister = !content.pauseSignup && mode === 'register'

const asking=assisted&&isRegister&&path==='ask'
const mobile=mobilePilot&&path==='mobile'&&!challenge&&(mode==='login'||isRegister)
const workPrompt=assisted&&isRegister&&path==='work'
const designing=assisted&&isRegister&&path==='design'
const signup=assisted&&isRegister&&path==='professional'?choice:undefined
const welcome=asking&&!languageChosen
const firstPhone=dualSignup&&signup?.intent==='local'&&!mobileProof&&!inboxFirst
const guided=Boolean(signup)
const localAccount=unified&&signup?.intent==='local'&&!mobilePilot
function selectPath(intent,nextLanguage=language,go=true){
  if(loading||phoneBusy)return
  if(go){
    setPath(intent==='local'&&firstWebsite&&!mobilePilot?'work':intent==='local'&&!dualSignup?(mobilePilot?'mobile':'design'):intent?'professional':'later')
    setShop(emptyDraft(nextLanguage))
    resetAccount()
  }
  const base=isRegister?'/login?mode=register':'/login'
  navigate(!intent||(!go&&path==='later')?base+(isRegister?'&':'?')+'lang='+nextLanguage:entryLink(base,intent,nextLanguage),{replace:true})
}
const updateField = (event) => {
  const { name, value } = event.target

  setForm((previous) => ({
    ...previous,
    [name]: value,
  }))

  if (error && !cooldown.remaining) setError(null)
}

const handleSubmit = async (event) => {
  event.preventDefault()

  if (inFlight.current || cooldown.remaining) return

  setError(null)

  const email = form.email.trim().toLowerCase()
  const password = form.password
  const name = form.name.trim()
  const workspaceName = form.workspaceName.trim()

  // Registration validation

  if (isRegister && name.length < 2) {
    showValidation(t.validName)
    return
  }

  if (isRegister && workspaceName && workspaceName.length < 2) {
    showValidation(t.validTeam)
    return
  }

  if(guided&&detail===0)return setDetail(1)

  // Email validation

  if (!email) {
    showValidation(t.validEmail)
    return
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (!emailRegex.test(email)) {
    showValidation(t.validEmail)
    return
  }

  if(guided&&detail===1)return setDetail(2)

  // Password validation

  if (!password) {
    showValidation(t.validPassword)
    return
  }

  if (isRegister && password.length < 8) {
    showValidation(
      t.validPassword
    )
    return
  }

  if (
    isRegister &&
    new TextEncoder().encode(password).length > 72
  ) {
    showValidation(t.longPassword)
    return
  }

  inFlight.current = true
  setLoading(true)

  try {
    if (isRegister) {
      const destination=registrationDestination(window.location.search)
      await register({
        name,
        email,
        password,
        ...(workspaceName ? {workspaceName} : {}),
        ...(signup?{signup}:{}),
        ...(mobileProof?{mobileProof}:{}),
        ...(inboxFirst?{verifyPhoneAfterEmail:true}:{}),
      },preview)

      navigate(destination, {
        replace: true,
      })
    } else {
      const result=await login({email,password})
      if(result.mfaRequired){setChallenge(result.challenge);setForm(f=>({...f,password:''}));return}

      navigate('/dashboard', {
        replace: true,
      })
    }
  } catch (err) {
    if(err.response?.data?.code==='PHONE_PROOF_REQUIRED')return resetAccount(true)
    const feedback = authFeedback(err, isRegister ? 'register' : 'login')
    setError(feedback)
    if (feedback.retryAfter) cooldown.start(feedback.retryAfter)
  } finally {
    inFlight.current = false
    setLoading(false)
  }
}
const switchMode = () => {
  setPath('ask')
  setShop(emptyDraft(language))
  setMode(isRegister?'login':'register')
  resetAccount()
  if (!cooldown.remaining) setError(null)
  navigate(withChoice(isRegister?'/login':'/login?mode=register'),{replace:true})
}
const journey=isRegister&&t.journey
const showcase=isRegister&&publicRollout(import.meta.env.VITE_ADAPTIVE_HOME)&&publicRollout(import.meta.env.VITE_LANDING_TOOLS)
return <main className="ga ga-access" lang={choice?.language==='hi'?'hi':'en'}>
  <header><Link to={withChoice('/')} className="ga-logo"><Wordmark/></Link><Theme/></header>
  <div className="ga-grid">
    {showcase?<aside className="ga-stories">
      <ProductStories key={choice?.intent} start={choice?.intent} language={choice?.language} placement="signup"/>
      <DemoPreference language={choice?.language}/>
    </aside>:journey?<aside className="ga-journey">
      <img src={choice.intent==='local'?'/growth/merchant.webp':'/growth/meadow.webp'} width="1100" height="733" alt=""/>
      <h1>{journey[1]}</h1>
      <ol>{journey.slice(2).map((line,i)=><li key={i}><span>{i+1}</span>{line}</li>)}</ol>
    </aside>:<aside>
      <span className="ga-tag">Search &amp; AI visibility</span>
      <h1>See what your<br/> customers <em>see.</em></h1>
      <p>Check which questions bring up your business, who else appears and what to improve next.</p>
      <article>
        <div><b><ScanSearch size={17}/> AI mentions</b><small>Sample scan</small></div>
        <strong>12 <small>of 20 answers</small></strong>
        <svg viewBox="0 0 390 105" aria-label="Sample mentions across seven scans" role="img">
          <defs><linearGradient id="gaFill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a889ff" stopOpacity=".45"/><stop offset="1" stopColor="#8555ff" stopOpacity="0"/></linearGradient></defs>
          {[20,55,90].map(y=><path key={y} d={'M0 '+y+'H390'} stroke="currentColor" strokeOpacity=".12" strokeDasharray="4 5"/>)}
          <path d="M5 84L67 52 129 68 193 44 257 28 321 44 385 12V105H5Z" fill="url(#gaFill)"/>
          <path d="M5 84L67 52 129 68 193 44 257 28 321 44 385 12" stroke="#9979ff" strokeWidth="3" strokeLinejoin="round" fill="none"/>
          {[84,52,68,44,28,44,12].map((y,i)=><circle key={i} cy={y} cx={[5,67,129,193,257,321,385][i]} r="4" stroke="#9979ff" strokeWidth="2" fill="var(--paper)"/>)}
        </svg>
        <div><small>First scan</small><small>Latest scan</small></div>
      </article>
    </aside>}
    <section>
      {assisted&&!challenge&&!welcome&&<LanguageChoice language={language} disabled={loading||phoneBusy}
        change={next=>selectPath(choice.intent,next,false)}/>}
      {asking||workPrompt||mobile||designing||firstPhone?<>{welcome?
        <LanguageWelcome language={language} choose={next=>{selectPath(choice.intent,next,false);setLanguageChosen(true)}}/>:
        asking?<FirstQuestion key={language} language={language} onPick={selectPath} mobilePilot={mobilePilot} dualSignup={dualSignup}/>:
        workPrompt?<div className="gb-intake fw-guest">
          <button className="gb-return" type="button" onClick={()=>{setShop(emptyDraft(language));setPath('ask')}}><ArrowLeft size={16}/>{guide.switch}</button>
          <FirstReply guest language={language} initial={shop.firstWork||''}
           done={firstWork=>{updateShop({firstWork});setPath('professional')}}/>
          <button className="gb-later" type="button" onClick={()=>{setShop(emptyDraft(language));setPath('professional')}}>{firstWords(language).skip}</button>
        </div>:firstPhone?<><MobileEntry kind="first" language={language} expired={expired} register onBusy={setPhoneBusy}
          alternatives={phoneOptions?.whatsapp&&<>
            <GoogleAccess register verifyPhoneAfterEmail signup={signup} preview={preview} language={language} busy={phoneBusy} divider={language==='hi'?'या':language==='hinglish'?'ya':'or'}/>
            <button type="button" className="gb-channel gb-channel-email" disabled={phoneBusy} onClick={()=>{chooseInbox(true);showManual(true)}}>{guide.emailInstead}</button>
          </>} onBack={()=>{resetAccount();setPath(shop.firstWork?'work':'ask')}} onVerified={({proof})=>{setMobileProof(proof);setExpired(false)}}/>
          {!firstWebsite&&<button type="button" className="gb-return" disabled={phoneBusy} onClick={()=>setPath('design')}>{guide.guest}</button>}</>:
        designing?<ShopPreview draft={draft} update={updateShop} onBack={()=>{setShop(emptyDraft(language));setPath('ask')}}
          onAccount={()=>setPath('professional')}/>:
        <MobileEntry {...{language}} register={isRegister} onBusy={setPhoneBusy}
          onBack={()=>setPath('ask')} onEmail={()=>setPath('professional')}
          onVerified={result=>{
            if(result.mfaRequired){setChallenge(result.challenge);setPath('professional');return}
            navigate(result.created?entryLink('/onboarding','local',language):'/dashboard',{replace:true})
          }}/>}
        {!content.pauseSignup&&<footer>{isRegister?t.existing:t.newUser} <button disabled={phoneBusy} onClick={switchMode}>{isRegister?t.signin:t.create}</button></footer>}
      </>:unified&&!isRegister&&!challenge&&!mobilePilot?<><SingleLogin
        {...{language,t}} intent={choice?.intent||'local'} methods={loginMethods} onChallenge={setChallenge}
        busy={loading} setBusy={setLoading}/>
        {!content.pauseSignup&&<footer>{t.newUser} <button type="button" disabled={loading} onClick={switchMode}>{t.create}</button></footer>}
      </>:<>
      <div className="gb-journey-nav">
      {assisted&&!challenge&&(isRegister?
        <button className="gb-return" type="button" disabled={loading} onClick={()=>{
          resetAccount()
          setPath(shop.firstWork?'work':preview?'design':'ask')
        }}><ArrowLeft size={16}/>{preview?guide.revise:guide.switch}</button>:
        mobilePilot&&<button className="gb-speak" type="button" disabled={loading} onClick={()=>selectPath('local')}>{guide.signIn}</button>)}
      {journey&&(!assisted||signup)&&<Link className="ga-choice" to={withChoice('/')}>{journey[0]}<ArrowRight size={15}/></Link>}
      </div>
      <h2 aria-live="polite">{isRegister?[t.register,guide.askEmail,guide.askPassword][detail]:t.welcome}</h2>
      <p>{isRegister?(detail===0?(trialDays?t.trial.replace('30',String(trialDays)):guide.nextCode):detail===1?guide.nextCode:form.email):t.login}</p>
      {localAccount&&!dualSignup&&!manual&&<div className="gb-sms-state">
        <Smartphone size={19}/><div><strong>{guide.mobileTitle}</strong><small>{guide.smsPending}</small></div>
      </div>}
      {isRegister&&detail===0&&dualSignup&&<p role="status">{mobileProof?guide.finish:guide.both}</p>}
      {challenge?<MfaLogin language={choice?.language} challenge={challenge} onCancel={()=>setChallenge('')}/>:<>
      {isRegister&&detail!==1&&<p className="ga-terms">{t.legal}<Link to="/terms" target="_blank" rel="noopener">{t.terms}</Link>{t.and}<Link to="/privacy" target="_blank" rel="noopener">{t.privacy}</Link>{t.end}</p>}
      {detail===0&&<GoogleAccess verifyPhoneAfterEmail={inboxFirst} mobileProof={mobileProof} onProofExpired={()=>resetAccount(true)} signup={signup} preview={preview} language={choice?.language} key={String(isRegister)} register={isRegister} busy={loading || cooldown.remaining > 0}/>}
      {localAccount&&!manual?<button type="button" className="gb-code-option" onClick={()=>showManual(true)}>
        {guide.emailInstead}<ArrowRight size={17}/></button>:
      <form onSubmit={handleSubmit}>
        {guided&&<div>
          <div className="gb-detail-track" aria-hidden="true">{[0,1,2].map(n=><i key={n} data-filled={n<=detail}/>)}</div>
          {detail>0&&<button type="button" className="gb-detail-back gb-return" disabled={loading}
            onClick={()=>{setDetail(detail-1);setError(null);setShowPassword(false)}}><ArrowLeft size={15}/>{guide.back}</button>}
        </div>}
        {isRegister&&detail===0&&<>
          <label>{t.name}<input name="name" required autoComplete="name" maxLength={100} placeholder={t.nameHint} value={form.name} onChange={updateField}/></label>
          {signup?.intent!=='local'&&<details className="ga-workspace" open={!quickSignup}>
            <summary>{t.workspace}</summary>
            <label>{t.workspaceName}<input name="workspaceName" minLength={2} maxLength={100} placeholder={t.workspaceHint} value={form.workspaceName} onChange={updateField}/></label>
            <small>{t.leaveBlank}</small>
          </details>}
        </>}
        {(!guided||detail===1)&&<label>{t.email}<input type="email" required autoComplete="email" name="email" maxLength={254} placeholder="you@company.com" value={form.email} autoFocus={guided} onChange={updateField}/></label>}
        {(!guided||detail===2)&&<div><div className="ga-between"><label htmlFor="ga-pass">{t.password}</label>{!isRegister&&<Link to="/account/forgot">{t.forgot}</Link>}</div>
        <div className="ga-pass"><input id="ga-pass" autoFocus={guided} name="password" required type={showPassword?'text':'password'} autoComplete={isRegister?'new-password':'current-password'} placeholder={isRegister?t.minimum:t.password} value={form.password} onChange={updateField}/>
        <button type="button" aria-label={showPassword?t.hide:t.show} onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></div>}
        <AuthFeedback language={error?.title===t.check?undefined:choice?.language} feedback={error || (cooldown.remaining ? {title: 'Too many attempts', message: 'For your security, please wait before trying again.', tone: 'warning', retryAfter: cooldown.remaining} : null)} remaining={cooldown.remaining}/>
        <button className="ga-submit" disabled={loading || cooldown.remaining > 0}>{loading?t.wait:cooldown.remaining?t.again+formatWait(cooldown.remaining):guided&&detail<2?guide.forward:isRegister?t.create:t.signin} <ArrowRight size={17}/></button>
      </form>}
      {content.pauseSignup?<p>New registrations are paused.</p>:<footer>{isRegister?t.existing:t.newUser} <button disabled={loading} onClick={switchMode}>{isRegister?t.signin:t.create}</button></footer>}
      </>}
      </>}
    </section>
  </div>
  <Link className="ga-back" to={withChoice('/')}><ArrowLeft size={15}/> {t.back}</Link>
</main>
}


