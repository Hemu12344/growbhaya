import {bindBrief} from '../../v2/paths.mjs'
import {keepPreview} from '../../simple/shopHandoff.mjs'
import {accessLanguage} from '../../simple/accessLanguage.mjs'
import {registrationDestination} from '../../simple/entryDraft.mjs'
import {useEffect,useRef,useState} from 'react'
import AuthFeedback from '../../AuthFeedback'
import { authFeedback, formatWait } from '../../authFeedback.mjs'
import { useCooldown } from '../../useCooldown'
import {useNavigate} from 'react-router-dom'
import api from '../services/api'
import MfaLogin from './MfaLogin'
import {useAuth} from '../context/authState'
import {scheduleEffect} from '../../scheduleEffect'

let loading
function loadGoogle(){
  if(window.google?.accounts?.id)return Promise.resolve(window.google.accounts.id)
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    script.async=true
    const timer=setTimeout(()=>{script.remove();reject(Error())},12000)
    script.onload=()=>{
      clearTimeout(timer)
      if(window.google?.accounts?.id)resolve(window.google.accounts.id)
      else reject(Error())
    }
    script.onerror=()=>{clearTimeout(timer);reject(Error())}
    document.head.appendChild(script)
  }).catch(e=>{loading=null;throw e})
  return loading
}

export default function GoogleAccess({register,busy,language,divider,signup,preview,mobileProof,verifyPhoneAfterEmail,onProofExpired}){
  const t=accessLanguage(language)
  const target=useRef(null)
  const navigate=useNavigate()
  const {refreshUser}=useAuth()
  const [status,setStatus]=useState('waiting')
  const [error,setError]=useState(null)
  const {remaining:cooldownRemaining,start:startCooldown}=useCooldown('auth')
  const inFlight=useRef(false)
  const [attempt,retry]=useState(0)
  const [pending,setPending]=useState(null)
  const [challenge,setChallenge]=useState('')
  const [working,setWorking]=useState(false)
  const run=useRef(null)
  const reset=()=>{setChallenge('');setPending(null);setError(null);setStatus('waiting');retry(v=>v+1)}
  async function submit(credential,password){
    if(busy||inFlight.current||cooldownRemaining)return
    inFlight.current=true
    setWorking(true)
    setError(null)
    try{
      const destination=registrationDestination(window.location.search)
      const {data}=await api.post('/auth/google/'+(register?'register':'login'),{credential,password,...(register&&signup?{signup}:{}),...(register&&mobileProof?{mobileProof}:{}),...(register&&verifyPhoneAfterEmail?{verifyPhoneAfterEmail:true}:{})})
      if(data?.data?.mfaRequired){setPending(null);setChallenge(data.data.challenge);return}
      if(!data?.data?.token)throw Error()
      localStorage.setItem('rankai_token',data.data.token)
      if(signup?.intent)bindBrief(sessionStorage,data.data,signup.intent)
      if(data.data.created&&preview)keepPreview(sessionStorage,data.data,preview)
      if(data.data.created)localStorage.setItem('rankai_onboarding_pending','true')
      else localStorage.removeItem('rankai_onboarding_pending')
      if(!await refreshUser())throw Error()
      navigate(data.data.created?destination:'/dashboard',{replace:true})
    }catch(e){
      const result=e.response?.data
      if(result?.code==='PHONE_PROOF_REQUIRED'&&onProofExpired)return onProofExpired()
      if(result?.code==='CONFIRM_LINK'){
        setPending(credential)
        setError({title:'Confirm your account',message:'Enter your existing password to link Google securely.',tone:'warning'})
      }else{
        const next=authFeedback(e,'login')
        if(next.retryAfter){
          startCooldown(next.retryAfter)
          setStatus('api')
        }else reset()
        setError(next)
      }
    }finally{inFlight.current=false;setWorking(false)}
  }
  useEffect(()=>{run.current=submit})
  useEffect(()=>scheduleEffect(()=>{
    let live=true
    const el=target.current
    let renderTimer
    api.post('/auth/google/challenge',{},{timeout:12000}).then(async({data})=>{
      if(!live)return
      if(data?.enabled===false){setStatus('off');return}
      if(data?.enabled!==true||!data.clientId||!data.nonce){setStatus('api');return}
      const id=await loadGoogle()
      if(!live)return
      id.initialize({client_id:data.clientId,nonce:data.nonce,auto_select:false,
        callback:r=>{if(live)run.current(r.credential)}})
      el.replaceChildren()
      id.renderButton(el,{type:'standard',theme:'outline',size:'large',shape:'pill',
        text:register?'signup_with':'signin_with',width:Math.min(380,el.clientWidth||275)})
      setStatus('ready')
      renderTimer=setTimeout(()=>{
        if(live&&!el.querySelector('iframe,button,[role=button]'))setStatus('failed')
      },4000)
    }).catch(e=>{
      if(!live)return
      setStatus(e.isAxiosError?'api':'failed')
      if(e.response?.status===429){
        const next=authFeedback(e,'login')
        startCooldown(next.retryAfter)
        setError(next)
      }
    })
    return ()=>{live=false;clearTimeout(renderTimer);el?.replaceChildren()}
  }),[register,attempt,startCooldown])
  if(challenge)return <MfaLogin language={language} challenge={challenge} onCancel={reset}/>
  return <div className="ga-google" hidden={status==='off'&&!pending&&!error}>
    {divider&&status==='ready'&&<div className="ga-or">{divider}</div>}
    <div className="ga-google-target" ref={target} inert={working||busy||cooldownRemaining>0} hidden={Boolean(pending)}/>
    {status==='waiting'&&<small role="status">{t.google}</small>}
    {['api','failed'].includes(status)&&<div role="status">
      <p>{status==='api'?t.unavailable:t.load}</p>
      <small>{t.below}<button type="button" disabled={working||busy||cooldownRemaining>0} onClick={reset}>{cooldownRemaining?t.retry+formatWait(cooldownRemaining):t.again}</button>.</small>
    </div>}
    {working&&<small role="status">{t.check}</small>}
    <AuthFeedback language={language} feedback={error} remaining={cooldownRemaining}/>
    {pending&&<form onSubmit={e=>{e.preventDefault();submit(pending,e.currentTarget.elements.confirm.value)}}>
      <label>{t.existing}<input type="password" name="confirm" required autoComplete="current-password"/></label>
      <button className="ga-submit" disabled={working||busy||cooldownRemaining>0}>{t.link}</button>
      <button type="button" disabled={working} onClick={reset}>{t.cancel}</button>
    </form>}
    {!divider&&(status==='ready'||pending)&&<div className="ga-or">{t.or}</div>}
  </div>
}

