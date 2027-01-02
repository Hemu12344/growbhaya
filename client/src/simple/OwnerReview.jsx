import {useEffect,useRef} from 'react'
import {Globe2,ShieldCheck} from 'lucide-react'
import {visualWords} from './businessStudio.mjs'
import {pageWords} from './storePages.mjs'
import {labels} from './copy.mjs'
import './capture.css'

export default function OwnerReview({language,page,address,close,publish,busy,note,Site}) {
  const ref=useRef(null)
  const t=labels(language)
  const draft=page.draft
  const commerce=draft.website?.enabled?draft.website.commerce?.mode:null
  const v=visualWords(language),visual=draft.website?.visual
  const first=!page.live
  const custom=draft.website?.pages||[],pt=pageWords(language)
  const removed=(page.live?.website?.pages||[]).filter(p=>!custom.some(c=>c.slug===p.slug))
  useEffect(()=>{
    const dialog=ref.current
    dialog.showModal()
    return ()=>dialog.close()
  },[])
  return <dialog ref={ref} className="gs-capture gs-publish" aria-labelledby="review-title"
    onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="gc-top"><span><ShieldCheck size={17}/>{t.ownerDecision}</span>v{page.revision}</div>
    <h2 id="review-title">{first?t.publishQuestion:t.replaceQuestion}</h2>
    <p>{t.publicWarning}</p>
    <article>
      <strong>{draft.name}</strong>
      <div>{draft.location} {draft.hours}</div>
      {draft.whatsapp&&<div>{draft.whatsapp}</div>}
      <p>{draft.about}</p>
      <ul>{draft.catalogue.map((name,i)=><li key={i}>{name} {draft.prices?.[i]}</li>)}</ul>
      <div>{t.pictures} {(draft.photos?.length||0)+(draft.logo?1:0)} · {t.quotes} {draft.reviews?.length||0}</div>
      <div>{commerce==='online'?t.ordersOnline:commerce==='manual'?t.ordersManual:t.enquiryOnly}</div>
      {['manual','online'].includes(commerce)&&<div>{v.methods} · {v[draft.website.fulfillment||'allMethods']}</div>}
      {visual&&<div>{v.visuals} · {['scene','tone','font','frame','motion'].map(key=>v[visual[key]]).join(' · ')}</div>}
      {draft.website?.enabled&&draft.website.booking&&<div>{t.bookingsOn}</div>}
      {[[custom,pt.review],[removed,pt.removed]].map(([items,label])=>items.length>0&&<div key={label}>
        <strong>{label} · {items.length}</strong>
        {items.map(item=><details key={item.slug}>
         <summary>{item.title} · /{item.slug}</summary>
         {item.category&&<p>{pt.showFirst} · {item.category}</p>}
         <p>{item.intro}</p>{item.description&&<p>{pt.description} · {item.description}</p>}
         {item.blocks.map((block,i)=><p key={i}><strong>{block.heading}</strong> {block.body}</p>)}
        </details>)}
      </div>)}
    </article>
    <details><summary>{t.inspectDraft}</summary>
      <div className="gs-full-site"><Site p={draft}/></div>
    </details>
    <p className="gc-data"><Globe2 size={17}/>{address}</p>
    {note&&<p role="alert">{note}</p>}
    <button type="button" disabled={busy} className="gc-back" onClick={close}>{t.stayPrivate}</button>
    <button type="button" disabled={busy} className="gc-next" onClick={publish}>{busy?t.loading:t.publishYes}</button>
  </dialog>
}
