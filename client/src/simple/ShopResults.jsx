import {useState} from 'react'
import {labels} from './copy.mjs'

export default function ShopResults({summary,language,tracking=true,website=false,websiteOnly=false}) {
  const [weekly,select]=useState(false)
  const t=labels(language)
  const heading=website?({hi:'कारोबार के नतीजे',hinglish:'Business ke results',en:'Business results'}[language]||'Business results'):t.shopResults
  const row=weekly?summary.week:summary.day
  const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0})
  const fields=[...(tracking||row.views?[[t.shopVisits,row.visits]]:[[t.siteViews,row.visits]]),[row.views?t.onlineEnquiries:t.shopEnquiries,row.enquiries]]
  if(!websiteOnly&&row.orders!==undefined)fields.push([t.shopOrders,row.orders],[t.shopPaid,currency.format(row.netMinor/100)])
  return <section className="gs-results" aria-label={heading}>
    <header><strong>{heading}</strong><div role="group" aria-label={t.shopPeriod}>
      {[t.shopDay,t.shopWeek].map((label,i)=><button key={i} aria-pressed={weekly===!!i} onClick={()=>select(!!i)}>{label}</button>)}
    </div></header>
    <div aria-live="polite">
      {row.visits||row.enquiries||row.orders?<dl>{fields.map(([label,count])=>
        <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>:<p>{t.shopEmpty}</p>}
      {!websiteOnly&&row.views&&<small>{t.siteViews} · {row.views.site} / {t.storeViews} · {row.views.store} ({t.qrViews} · {row.views.qr})</small>}
      <small>{new Date(row.since).toLocaleDateString(language==='hi'?'hi-IN':'en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'})} · IST {!websiteOnly&&row.orders!==undefined&&' · '+t.shopRefunds}</small>
    </div>
  </section>
}
