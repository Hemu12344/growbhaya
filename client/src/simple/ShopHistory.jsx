import {useEffect,useRef,useState} from 'react'
import {ChevronRight,History,LockKeyhole,Undo2} from 'lucide-react'
import SiteStorage from './SiteStorage'
import {createPortal} from 'react-dom'
import api from '../src/services/api'
import './capture.css'

export default function ShopHistory({busy,t,...props}){
  const [open,setOpen]=useState(false)
  return <>
    <button type="button" disabled={busy} onClick={()=>setOpen(true)}><History size={18}/>{t.historyTitle}</button>
    {open&&createPortal(<Copies {...props} t={t} close={()=>setOpen(false)}/>,document.body)}
  </>
}

function Copies({path,revision,quotePilot,session,language,Site,t,close,onRestore}){
  const ref=useRef(null)
  const [selected,select]=useState(null)
  const [result,setResult]=useState(null)
  const [saving,save]=useState(false)
  const [error,showError]=useState('')
  const url=path+'/history'+(selected?'/'+selected._id:'')
  const dates=new Intl.DateTimeFormat(language==='hi'?'hi-IN':'en-IN',{dateStyle:'medium',timeStyle:'short'})
  const date=value=>dates.format(new Date(value))
  useEffect(()=>{
    const dialog=ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  useEffect(()=>{
    const controller=new AbortController()
    api.get(url,{expectedSession:session,timeout:12000,signal:controller.signal}).then(({data})=>{
      if(controller.signal.aborted)return
      if(data.revision!==revision||session!==localStorage.getItem('rankai_token'))showError(t.historyStale)
      else setResult(data)
    }).catch(()=>{if(!controller.signal.aborted)showError(t.historyError)})
    return ()=>controller.abort()
  },[url,session,revision,t.historyStale,t.historyError])
  function open(row){
    setResult(null)
    showError('')
    select(row)
    ref.current.scrollTop=0
  }
  async function restore(){
    if(saving||!confirm(selected.kind==='undo'?t.undoAsk:t.historyAsk))return
    save(true)
    try{
      const {data}=await api.post(url+'/restore',{revision,approved:true},{expectedSession:session,timeout:15000})
      if(session!==localStorage.getItem('rankai_token'))return showError(t.historyStale)
      onRestore(data)
      close()
    }catch(e){
      showError(e.response?.status===402?t.historyPlan:t.historyStale)
    }finally{save(false)}
  }
  const profile=result?.profile
  return <dialog ref={ref} lang={language==='hi'?'hi':'en'} className="gs-capture gs-publish gs-history"
    aria-labelledby="history-title" onCancel={e=>{e.preventDefault();if(!saving)close()}}>
    <div className="gc-top"><span><LockKeyhole size={16}/>{t.checkSite}</span></div>
    <h2 id="history-title">{selected?.kind==='undo'?t.undoDraft:t.historyTitle}</h2>
    {!selected&&<p>{t.historyPolicy}</p>}
    {!result&&!error&&<p role="status">{t.loading}</p>}
    {error&&<p role="alert">{error}</p>}
    {result?.storage&&<SiteStorage storage={result.storage} {...{path,t,revision,session,saving}} onBusy={save}/>}
    {result?.versions?.length===0&&<p>{t.historyEmpty}</p>}
    {result?.versions?.map(row=><button type="button" className="gc-photo" key={row._id} disabled={saving} data-kind={row.kind} onClick={()=>open(row)}>
      {row.kind==='undo'?<Undo2 size={19}/>:<History size={19}/>}
      <span>{row.kind==='undo'?t.undoDraft:row.name}
        <small>{row.kind==='draft'?t.privateSite+' · ':row.kind==='public'?t.publishedSite+' · ':''}{date(row.savedAt)} · v{row.revision}</small>
      </span><ChevronRight size={18}/>
    </button>)}
    {profile&&<>
      <p>{t.historyUntil.replace('{date}',date(selected.expiresAt))}</p>
      <article>
        <strong>{profile.name}</strong>
        <div>{profile.location} {profile.hours}</div>
        <p>{profile.about}</p>
        <ul>{profile.catalogue.map((name,i)=><li key={i}>{name} {profile.prices?.[i]}</li>)}</ul>
      </article>
      <details><summary>{t.inspectDraft}</summary><div className="gs-full-site"><Site p={profile}/></div></details>
      <p>{t.historyScope} {quotePilot&&t.historyQuote}</p>
      <button type="button" className="gc-next" onClick={restore} disabled={saving||!!error}>
        {saving?t.loading:selected.kind==='undo'?t.undoDraft:t.historyRestore}
      </button>
    </>}
    {selected&&<button type="button" className="gc-back" onClick={()=>open(null)} disabled={saving}>{t.historyAll}</button>}
    <button type="button" className="gc-back" disabled={saving} onClick={close}>{t.dismissList}</button>
  </dialog>
}
