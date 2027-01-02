import {boundBrief} from '../v2/paths.mjs'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight, Globe2, LoaderCircle, LockKeyhole, Pencil} from 'lucide-react'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import {entrySnapshot,homepageAddress,newEntry,resumeEntry,sensitive} from './entryDraft.mjs'

function restore(key,intent) {
  try {
    const raw=localStorage.getItem(key)
    const result=resumeEntry(raw,intent)
    if(raw&&!result)localStorage.removeItem(key)
    return result
  } catch {return null}
}

export default function BusinessEntry({intent,t,language,session,storageKey,onDone,onExit,onLater,setWorking}) {
  const key=storageKey+':'+intent
  const [initial]=useState(()=>restore(key,intent))
  const [brief]=useState(()=>boundBrief(sessionStorage,storageKey,intent))
  const [context,update]=useState(()=>brief||{})
  const [draft,setDraft]=useState(()=>initial||{...newEntry(),website:brief?.website||'',city:brief?.city||''})
  const [warning,warn]=useState('')
  const [saved,markSaved]=useState(initial?true:null)
  const [busy,setBusy]=useState('')
  const flight=useRef(null)
  const heading=useRef(null)
  const current=()=>sameSession(session,localStorage.getItem('rankai_token'))
  const website=homepageAddress(draft.website)
  const team=intent==='team'
  const {review}=draft
  useEffect(()=>()=>flight.current?.abort(),[])
  useEffect(()=>{heading.current?.focus()},[review])

  function change(values) {
    if(!current())return warn('expired')
    const next={...draft,...values}
    setDraft(next)
    warn('')
    try {
      const snapshot=entrySnapshot(next)
      if(!storageKey||!snapshot) {
        if(storageKey)localStorage.removeItem(key)
        markSaved(false)
      }else{
        localStorage.setItem(key,JSON.stringify(snapshot))
        markSaved(true)
      }
    }catch{markSaved(false)}
  }
  function clear(){
    if(!current())return warn('expired')
    if(!confirm(t.clearAsk))return
    try{localStorage.removeItem(key)}catch{return warn('storage')}
    setDraft(newEntry());markSaved(null);warn('')
  }
  function manual(){
    if(!website&&(!team||draft.website.trim()))return warn('urlError')
    change({website,review:true})
  }
  async function request(action) {
    if(flight.current)return
    if(!current())return warn('expired')
    const importing=action==='preview'
    if(!website&&(importing||!team||draft.website.trim()))return warn('urlError')
    const {name,city,category,country,about}=draft
    if(!importing){
      if(!name.trim()||!category.trim()||!country.trim()||!/[\p{L}]/u.test(city))return warn('missingFacts')
      if(brief&&(!context.goal?.trim()||(team&&(!context.role.trim()||!context.organization.trim()||!/^[1-9]\d{0,4}$/.test(context.count)))))return warn('missingFacts')
      if([name,city,category,country,about,context.goal||'',context.role||'',context.organization||''].some(sensitive))return warn('sensitive')
    }
    const controller=new AbortController()
    flight.current=controller
    setBusy(action);setWorking(action);warn('')
    const payload=importing?{website,consent:true}:
      {intent,name,city,category,country,language,approved:true,
       ...(brief?{objective:context.goal,...(team?{agencyBrief:{organization:context.organization,role:context.role,count:Number(context.count)}}:{})}:{})
       ,...(website?{website}:{}),...(about.trim()?{about}:{})}
    try {
      const {data}=await api.post('/experience/entry/'+action,payload,{signal:controller.signal,expectedSession:session})
      if(controller.signal.aborted)return
      if(!current())return warn('expired')
      if(importing) {
        if(data.website!==website||!data.fields)throw Error()
        const fields={}
        for(const k of ['name','category','city','about']) {
          if(!draft[k].trim() && typeof data.fields[k]==='string' && !sensitive(data.fields[k]))fields[k]=data.fields[k]
        }
        change({...fields,city:brief?.city||fields.city||'',website,review:true,imported:Object.values(fields).some(Boolean)})
      } else {
        if(!data.businessId)throw Error()
        onDone(data)
      }
    } catch(err){
      if(controller.signal.aborted)return
      if(!current())return warn('expired')
      const status=err.response?.status
      if(status===409)return warn('existing')
      if(importing && (status===422||status===429)){
        manual()
        warn(status===429?'limitRead':'cannotReadSite')
      } else warn(status===400?(importing?'urlError':'missingFacts'):importing?'readFailed':'failed')
    } finally {
      flight.current=null
      if(!controller.signal.aborted){setBusy('');setWorking('')}
    }
  }
  return <>
    <h1 ref={heading} tabIndex={-1}>{review?t.review:team?t.teamFirst:t.webFirst}</h1>
    {!review?<form onSubmit={e=>{e.preventDefault();if(team&&!draft.website.trim())manual();else void request('preview')}}>
      <p>{team?t.teamIntro:t.webIntro}</p>
      {brief&&<p>{team?[context.organization,context.role,context.count,context.goal].join(' · '):context.goal}</p>}
      <label>{team?t.optionalSite:t.siteAddress}
        <input type="text" inputMode="url" autoComplete="off" autoCapitalize="none" disabled={!!busy} maxLength={260}
          placeholder="yourbusiness.in" value={draft.website}
          onChange={e=>change({...newEntry(),city:brief?.city||'',website:e.target.value})}/>
      </label>
      <small>{t.permission}</small>
      {(draft.website.trim()||!team)&&<button type="submit" className="gs-primary" disabled={!!busy||!draft.website.trim()}>
        {busy?<><LoaderCircle className="spin"/>{t.loading}</>:<><Globe2 size={18}/>{t.readSite}</>}
      </button>}
      <button type="button" disabled={!!busy} className={team&&!draft.website.trim()?'gs-primary':''} onClick={manual}>
        {team&&!draft.website.trim()?t.noSite:t.manualFacts}<ArrowRight size={16}/>
      </button>
    </form>:<>
      {website&&<div className="gs-proof"><strong>{new URL(website).hostname}</strong>
        <p>{draft.imported?t.fromSite:t.manualNote}</p>
      </div>}
      <button type="button" disabled={!!busy} onClick={()=>change({review:false})}><Pencil size={15}/>{t.changeHomepage}</button>
      {['name','category','city','country','about'].map(field=>{
        const Tag=field==='about'?'textarea':'input'
        return <label key={field}>{field==='about'?t.optionalAbout:t[field]}
          <Tag disabled={!!busy} maxLength={{name:120,category:180,city:100,country:80,about:500}[field]}
            value={draft[field]} onChange={e=>change({[field]:e.target.value})}/>
        </label>
      })}
      {brief&&(team?['organization','role','count','goal']:['goal']).map(k=><label key={k}>{{
        organization:['Agency','एजेंसी','Agency'],role:['Your role','आपकी भूमिका','Aapka role'],
        count:['Clients or branches','क्लाइंट या शाखाएँ','Clients ya branches'],goal:['Goal','लक्ष्य','Aapka goal']
       }[k][language==='hi'?1:language==='hinglish'?2:0]}
       <input disabled={!!busy} value={context[k]} maxLength={k==='count'?5:160} inputMode={k==='count'?'numeric':'text'}
        onChange={e=>update({...context,[k]:e.target.value})}/></label>)}
      <p className="gs-private"><LockKeyhole size={16}/>{t.noAction}</p>
      <button type="button" className="gs-primary" disabled={!!busy} onClick={()=>request('confirm')}>
        {busy?t.loading:t.confirm}<ArrowRight size={18}/>
      </button>
    </>}
    {warning&&<p role="alert">{t[warning]}</p>}
    <div className="gs-footer">
      <button type="button" disabled={!!busy} onClick={onLater}>{warning==='existing'?t.dashboard:t.later}</button>
      <button type="button" disabled={!!busy} onClick={clear}>{t.clear}</button>
    </div>
    {saved!==null&&<small role="status">{saved?t.saved:t.storage}</small>}
    <button type="button" disabled={!!busy} onClick={onExit}>{t.switchRoute}</button>
  </>
}
