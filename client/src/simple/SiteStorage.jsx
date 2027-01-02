import {Database,Download,LockKeyhole} from 'lucide-react'
import {useRef,useState,useEffect} from 'react'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import './siteStorage.css'

function size(amount){
 const unit=amount>=1048576?'MB':amount>=1024?'KB':'B'
 const n=amount/({MB:1048576,KB:1024,B:1}[unit])
 return Number(n.toFixed(1))+' '+unit
}
export default function SiteStorage({storage,revision,t,path,session,onBusy,saving}){
 const [issue,report]=useState('')
 const pending=useRef(null)
 useEffect(()=>()=>pending.current?.abort(),[])
 const {draftBytes,liveBytes,historyBytes,limit,count,days}=storage
 const total=draftBytes+liveBytes+historyBytes
 const items=[[t.privateSite,draftBytes],[t.publishedSite,liveBytes],[t.siteCopies,historyBytes]]
 async function download(){
  if(saving||pending.current||!confirm(t.exportAsk))return
  const controller=new AbortController()
  pending.current=controller
  report('')
  onBusy(true)
  try{
   const {data}=await api.post(path+'/history/export?integrity=1',{revision,approved:true},
    {expectedSession:session,timeout:15000,signal:controller.signal})
   if(controller.signal.aborted)return
   if(!sameSession(session,localStorage.getItem('rankai_token'))||data.revision!==revision||
      data.format!=='growbhaya.website'||data.version!==1||!data.profile?.name)return report(t.historyStale)
   const {format,version,profile,manifest}=data
   const bytes=new TextEncoder().encode(JSON.stringify({format,version,revision,profile}))
   if(!manifest||manifest.bytes!==bytes.length)return report(t.exportError)
   const hash=await crypto.subtle.digest('SHA-256',bytes)
   const digest=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
   if(controller.signal.aborted)return
   if(digest!==manifest.sha256||!sameSession(session,localStorage.getItem('rankai_token')))return report(t.historyStale)
   const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
   const link=document.createElement('a')
   link.href=url
   link.download='growbhaya-website-v'+revision+'.json'
   link.click()
   setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(e){
   if(!controller.signal.aborted)report(e.response?.status===409?t.historyStale:t.exportError)
  }finally{
   pending.current=null
   if(!controller.signal.aborted)onBusy(false)
  }
 }
 return <section className="gs-storage" aria-label={t.siteStorage}>
   <h3><Database size={17}/>{t.siteStorage}<span>{size(total)}</span></h3>
   <div className="gs-meter" aria-hidden="true">
    {items.map(([name,value])=><i key={name} style={{flexGrow:value}}/>)}
   </div>
   <dl>{items.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{size(value)}</dd></div>)}</dl>
   <p>{t.capacity.replace('{count}',count).replace('{limit}',limit).replace('{days}',days)}</p>
   {storage.paused&&<p role="status">{t.pausedCopies}</p>}
   <small><LockKeyhole size={15}/>{t.storageScope}</small>
   <button type="button" className="gc-export" disabled={saving} onClick={download}>
    <Download size={17}/>{saving?t.loading:t.exportCopy}
   </button>
   {issue&&<p role="alert">{issue}</p>}
 </section>
}
