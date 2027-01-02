import DesignPicker from './DesignPicker'
import {StoreSample} from './ChannelChoice'
import {designLabels} from './presentation.mjs'
import {firstWords} from './firstWords.mjs'
import {setupApproval} from '../v2/modelChoice.mjs'
import {boundBrief} from '../v2/paths.mjs'
import Nearby from '../v2/Nearby'
import {conversation} from './entryConversation.mjs'
import {ShopDesign} from './ShopPreview'
import {readPreview,clearPreview} from './shopHandoff.mjs'
import './entryConversation.css'
import BusinessEntry from './BusinessEntry'
import {applyEntryHint,sensitive} from './entryDraft.mjs'
import ShopChat from './ShopChat'
import {useEffect, useRef, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, Building2, CheckCheck, ChevronRight, Compass, Eye,
  Globe2, LockKeyhole, MapPin, Sparkles, Store,
} from 'lucide-react'
import api from '../src/services/api'
import SetupFrame from './SetupFrame'
import {useAuth} from '../src/context/authState'
import {readExperiencePreference, rememberPreference} from '../src/services/experience'
import {sameSession} from '../sessionPolicy.mjs'
import {labels} from './copy.mjs'
import {draftKey, emptyDraft, readDraft, validDetails} from './draft.mjs'
import './shop.css'

const options = [
  ['local',Store], ['web',Globe2], ['team',Building2],
]

function loadDraft(key,language,adaptive) {
  const fallback=emptyDraft(language,navigator.language)
  try {
    const raw=key && localStorage.getItem(key)
    const draft=readDraft(raw,fallback)
    if (raw && draft===fallback) localStorage.removeItem(key)
    if (draft===fallback) return applyEntryHint(fallback,window.location.search,adaptive)
    if (!adaptive&&['web','team'].includes(draft.step)) return {...draft,step:'intent'}
    return draft
  } catch { return fallback }
}

export default function GuidedSetup({FullSetup,review}) {
  const {user,workspace,refreshUser}=useAuth()
  const navigate=useNavigate()
  const key=draftKey(user.id || user._id,workspace.id)
  const adaptive=workspace.simpleSetup.adaptive
  const managed=user.mobileVerified||workspace.guidedStart==='local'
  const professional=['web','team'].includes(workspace.guidedStart)
  const [draft,setDraft]=useState(()=>{
    const language=workspace.guidedLanguage||readExperiencePreference(user,workspace).language
    const saved=loadDraft(key,language,adaptive)
    if(managed){
      const preview=review||(workspace.guidedStart==='local'&&readPreview(sessionStorage,key))
      if(preview)return preview
      if(saved.step==='review')return saved
      return {...saved,step:'details',language:!saved.name&&workspace.guidedLanguage?workspace.guidedLanguage:saved.language}
    }
    if(professional)return {...saved,step:workspace.guidedStart,language}
    return saved
  })
  const [credits,setCredits]=useState(workspace.simpleSetup.credits)
  const [alternate,setAlternate]=useState('')
  const [preview,setPreview]=useState(false)
  const [saving,setSaving]=useState('')
  const [warning,setWarning]=useState('')
  const [suggestions,setSuggestions]=useState([])
  const [proposed,setProposed]=useState('')
  const [storage,setStorage]=useState(draft.step==='intent'?null:true)
  const [session]=useState(()=>localStorage.getItem('rankai_token'))
  const current=()=>sameSession(session,localStorage.getItem('rankai_token'))
  const flight=useRef(null)
  const heading=useRef(null)
  const {step,name,city,offer,category,language,about}=draft
  const businessEntry=step==='team'||step==='web'
  const t=labels(language)
  const guide=conversation(language)
  const choices=draft.siteChoices||[]
  const [entry]=useState(()=>managed&&workspace.guidedStart==='local'?(draft.channel?{channel:draft.channel}:boundBrief(sessionStorage,key,'local')):null)
  const workOnly=entry?.channel==='work'
  const storeOptions=entry?.channel==='store'?workspace.simpleSetup.storeDesign?.options:null
  const [picked,pick]=useState(null)
  const [recent,remember]=useState(null)
  const [designing,designBusy]=useState(false)
  const identity=JSON.stringify([name,city,offer,category,language])
  const active=picked?.identity===identity?picked.style:null
  const title=preview?'sample':step==='intent'?'title':step==='details'?'shop':'review'
  const index=['intent','details','review'].indexOf(step)
  useEffect(()=>()=>flight.current?.abort(),[])
  useEffect(()=>{heading.current?.focus()},[title])

  function update(changes) {
    if (flight.current) return
    if (!current()) return setWarning('expired')
    if ([changes.category,changes.about].some(value=>value&&sensitive(value))) return setWarning('sensitive')
    const next={...draft,...changes}
    if(['name','city','offer','category','language'].some(k=>Object.hasOwn(changes,k)&&changes[k]!==draft[k]))pick(null)
    if(managed)clearPreview(sessionStorage)
    setDraft(next)
    setWarning('')
    if (changes.step || changes.language) {
      setSuggestions([])
      setProposed('')
    }
    try {
      if (!key) throw Error()
      localStorage.setItem(key,JSON.stringify({...next,until:Date.now()+7*86400000}))
      setStorage(true)
    } catch { setStorage(false) }
  }
  function clear() {
    if (!confirm(t.clearAsk)) return
    try {localStorage.removeItem(key)} catch {setStorage(false);return}
    if(managed)clearPreview(sessionStorage)
    pick(null);remember(null)
    setDraft({...emptyDraft(language),step:managed?'details':'intent'})
    setSuggestions([])
    setWarning('')
    setStorage(null)
  }
  function choose(choice) {
    if (choice==='local') update({step:'details'})
    else if(adaptive)update({step:choice})
    else setAlternate(choice==='web'?'medium':'agency')
  }
  async function refresh() {
    if(!credits||!current())return
    try {
      const r=await api.get('/experience/simple/credits',{expectedSession:session})
      if(current())setCredits(r.data)
    } catch {setCredits(null)}
  }
  function dashboard(id) {
    if (!current()) return setWarning('expired')
    localStorage.removeItem('rankai_onboarding_pending')
    navigate('/dashboard'+(id?'?business='+encodeURIComponent(id):''),{replace:true})
  }
  function finish(data) {
    if (!current()) return setWarning('expired')
    if (!data.replayed) {
      const preference=businessEntry?
        {mode:'advanced',language,goal:'visibility',businessType:step==='team'?'agency':'medium'}:
        {mode:'simple',language,goal:'sales',businessType:'small'}
      rememberPreference(user,workspace,preference)
    }
    if(managed)clearPreview(sessionStorage)
    try {
      for(const suffix of ['',':web',':team'])localStorage.removeItem(key+suffix)
    }catch{ /* server receipt is authoritative */ }
    dashboard(data.businessId)
    void refreshUser()
  }
  async function submit(action) {
    if (flight.current) return
    if (!current()) return setWarning('expired')
    if (!validDetails(draft) || (action==='save'&&!category.trim())) return setWarning('invalid')
    const approval=action==='suggest'?setupApproval(workspace.simpleSetup.setupChoice,language,[name,city,'India',offer,language]):{}
    if(!approval)return
    const controller=new AbortController()
    flight.current=controller
    setSaving(action)
    setWarning('')
    const config={signal:controller.signal,expectedSession:session}
    try {
      if (action==='suggest') {
        const {data}=await api.post('/businesses/setup-suggestions',{...approval,name,city,country:'India',services:offer,language},config)
        if (!current() || controller.signal.aborted) return setWarning('expired')
        const choices=data.data?.categories || []
        setSuggestions(choices)
        const description=data.data?.description || ''
        setProposed(description)
        if (!choices.length && !description) setWarning('unavailable')
      } else {
        const {data}=await api.post('/experience/simple/confirm',{name,city,offer,category,language,...(managed?{siteChoices:choices,...(entry?{entryChannel:entry.channel}:{}),preferredDesign:active?.design||draft.preferredDesign,...(active?{firstPresentation:active}:{})}:{}),...(about.trim()?{about:about.trim()}:{}),approved:true},config)
        if (!current() || controller.signal.aborted) return setWarning('expired')
        if (!data.businessId) throw Error()
        finish(data)
      }
    } catch (err) {
      if (!controller.signal.aborted) setWarning(!current()?'expired':action==='suggest'?'unavailable':
        err.response?.status===409?'existing':'failed')
    } finally {
      if(action==='suggest')void refresh()
      flight.current=null
      if (!controller.signal.aborted) setSaving('')
    }
  }
  if (alternate) return <FullSetup initialType={alternate} initialLanguage={language} onBack={()=>setAlternate('')}/>
  const busy=Boolean(saving)||designing
  const back=()=>preview?setPreview(false):update({step:index===2?'details':'intent'})
  return <SetupFrame {...{t,language,busy}} setLanguage={value=>update({language:value})}
    title={businessEntry?t[step]:name || t.local} subtitle={businessEntry?t.assistant:city||'India'}>
        {businessEntry?<BusinessEntry key={step} {...{t,language,session}} intent={step} storageKey={key} setWorking={setSaving}
          onExit={()=>update({step:professional?(step==='web'?'team':'web'):'intent'})} onDone={finish} onLater={()=>dashboard()}/>:<>
        <div className="gs-progress">
          {(preview||index>0)&&(!managed||index!==1)&&<button type="button" disabled={busy} onClick={back}><ArrowLeft size={17}/>{t.back}</button>}
          {!preview&&<div aria-hidden="true">{[0,1,2].map(n=><i key={n} data-done={index>=n}/>)}</div>}
        </div>
        <h1 ref={heading} tabIndex={-1}>{t[title]}</h1>
        {credits&&!preview&&index>0&&<div className="gs-credits"><small>{t.credits} <strong>{credits.remaining} / {credits.limit}</strong></small><small>{storeOptions?.length?guide.creditHint:t.free}</small></div>}
        {preview?<div className="gs-preview">
          <p>{t.sampleNote}</p>
          <div className="gs-proof"><strong>Sharma Kirana</strong><span><MapPin size={15}/>Mathura</span><p>{t.example}</p></div>
          <h2>{t.today}</h2>
          <button type="button" className="gs-primary" onClick={()=>{setPreview(false);choose('local')}}>{t.resume}<ArrowRight size={18}/></button>
        </div>:step==='intent'?<>
          <p>{t.note}</p>
          <div className="gs-options">{options.map(([id,Icon])=>
            <button key={id} type="button" onClick={()=>choose(id)}>
              <span className="gs-icon"><Icon size={22}/></span>
              <span><strong>{t[id]}</strong><small>{t[id+'Hint']}</small></span>
              <ChevronRight size={18}/>
            </button>)}</div>
          <div className="gs-footer">
            <button type="button" onClick={()=>choose('local')}><Compass size={17}/>{t.unsure}</button>
            <button type="button" onClick={()=>setPreview(true)}><Eye size={17}/>{t.peek}</button>
          </div>
        </>:step==='details'?<>
          <ShopChat {...{draft,t,update,session,credits,refresh}} provider={workspace.simpleSetup.brief}/>
        </>:<>
          {managed&&!workOnly?<ShopDesign channel={entry?.channel} {...{draft,update,busy}}>
            {storeOptions?.length?active?<StoreSample w={{...firstWords(language),change:designLabels(language).edit}} {...{name,city,language}} work={offer}
              edit={()=>{if(!busy)pick(null)}} presentation={active}/>:
             <DesignPicker key={language+offer} work={offer} channel="store" options={storeOptions} initial
              {...{name,city,session,language,recent,remember,refresh}} disabled={busy} onBusy={designBusy}
              onPick={style=>pick({style,identity})}/>:null}
          </ShopDesign>:
            <div className="gs-proof"><strong>{name}</strong><span><MapPin size={15}/>{city}, India</span><p>{offer}</p></div>}
          {!workOnly&&workspace.simpleSetup.nearby&&<Nearby {...{draft,session}}/>}
          <label>{t.category}<input value={category} disabled={busy} maxLength={180} onChange={e=>update({category:e.target.value})}/></label>
          {!workOnly&&workspace.simpleSetup.ai&&<div className="gs-suggest">
            <button type="button" disabled={busy||credits?.remaining===0} onClick={()=>submit('suggest')}><Sparkles size={16}/>{saving==='suggest'?t.loading:t.help}{credits&&" · 1 credit"}</button>
            <small>{t.consent}</small>
            <div>{suggestions.map(value=><button key={value} type="button" aria-pressed={category===value} disabled={busy} onClick={()=>update({category:value})}>{value}</button>)}</div>
            {proposed&&!about&&<section className="gs-proof"><small>{t.check}</small><p>{proposed}</p>
              <button type="button" disabled={busy} onClick={()=>update({about:proposed})}>{t.use}</button>
            </section>}
          </div>}
          {about&&<label>{t.about}<textarea disabled={busy} maxLength={500} rows={3} value={about} onChange={e=>update({about:e.target.value})}/></label>}
          {managed&&<p className="gb-verify-hold"><LockKeyhole size={17}/>{workOnly?t.privacy:entry?.channel==='store'?firstWords(language).storeHold:guide.hold}</p>}
          {!managed&&<p className="gs-private"><LockKeyhole size={16}/>{t.privacy}</p>}
          <button type="button" className="gs-primary" disabled={busy} onClick={()=>submit('save')}>{saving==='save'?t.loading:t.confirm}<ArrowRight size={18}/></button>
        </>}
        {warning&&<p role="alert">{t[warning]}</p>}
        {!preview&&index>0&&<div className="gs-footer">
          <button type="button" disabled={busy} onClick={()=>dashboard()}>{warning==='existing'?t.dashboard:t.later}</button>
          <button type="button" disabled={busy} onClick={clear}>{t.clear}</button>
        </div>}
        {storage!==null&&!preview&&index>0&&<small role="status"><CheckCheck size={15}/>{storage?t.saved:t.storage}</small>}
        </>}
  </SetupFrame>
}
