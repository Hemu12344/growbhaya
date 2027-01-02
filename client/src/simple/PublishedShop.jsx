import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,CheckCircle2,Copy,ChartNoAxesCombined,MessagesSquare,Pencil} from 'lucide-react'
import {businessLink} from '../experienceTools.mjs'
import {visualWords} from './businessStudio.mjs'
import {labels} from './copy.mjs'
import './shop.css'

export function PageEditLink({language,business}){
 return <Link className="gs-edit-site" to={businessLink('presence',business,'visual')}>
  <Pencil size={17}/>{visualWords(language).visuals}</Link>
}

export default function PublishedShop({visual,history,reviewDraft,business,language,Code,url,local,page,edit,hide,busy,note}){
  const t=labels(language)
  const [message,setMessage]=useState('')
  const changed=JSON.stringify(page.draft)!==JSON.stringify(page.live)
  async function copy(){
    try{await navigator.clipboard.writeText(url);setMessage(t.copied)}
    catch{setMessage(t.selectLink)}
  }
  return <section className="gs-today gs-focus gs-live" lang={language==='hi'?'hi':'en'}>
    <div><CheckCircle2 size={18}/>{t.liveTitle}</div>
    <h1>{page.live.name}</h1>
    <article>
      <Code key={url} url={url}/>
      <div>
        <p>{local?t.testLink:t.shareLink}</p>
        <a href={url} target="_blank" rel="noreferrer">{url}<ArrowUpRight size={17}/></a>
        {!local&&<button type="button" onClick={copy}><Copy size={17}/>{t.copyLink}</button>}
        {message&&<p role="status">{message}</p>}
      </div>
    </article>
    {changed&&<p>{t.draftWaiting}</p>}
    {changed&&reviewDraft&&<button type="button" className="gs-edit-site" disabled={busy} onClick={reviewDraft}>{t.continuePage}</button>}
    <nav aria-label={t.today}>
      <Link to={businessLink('leads',business)}><MessagesSquare size={22}/><strong>{t.customers}</strong><ArrowUpRight size={16}/></Link>
      <Link to={businessLink('reach',business)}><ChartNoAxesCombined size={22}/><strong>{t.reach}</strong><ArrowUpRight size={16}/></Link>
    </nav>
    {visual}
    <button type="button" disabled={busy} className="gs-edit-site" onClick={edit}><Pencil size={17}/>{t.editSite}</button>
    <button type="button" disabled={busy} onClick={hide}>{t.hideSite}</button>
    {history}
    {note&&<p role="status">{note}</p>}
  </section>
}
