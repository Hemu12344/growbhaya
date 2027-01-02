import {consistentEstimate} from '../v2/quote.mjs'
import {useState,useEffect} from 'react'
import {CheckCircle2,ReceiptText} from 'lucide-react'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import {labels} from './copy.mjs'
import './launchQuote.css'

const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(value/100)
const date=value=>new Date(value).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})

function CostLines({t,invoice,label,taxBps}){
  return <dl>{Object.entries(invoice.lines).map(([key,amount])=>
    <div key={key}><dt>{t['q_'+key]}</dt><dd>{money(amount)}</dd></div>)}
    <div><dt>{t.qTax} · {taxBps/100}%</dt><dd>{money(invoice.taxMinor)}</dd></div>
    <div><dt>{label}</dt><dd>{money(invoice.totalMinor)}</dd></div>
  </dl>
}

function Periods({t,estimate,choice,change}){
  return <fieldset className="gq-period">
    <legend>{t.qCompare}</legend>
    {['annual','monthly'].map(id=>{
      const annual=id==='annual'
      return <label key={id}>
        <input type="radio" name="quote-period" value={id} checked={choice===id} onChange={()=>change(id)}/>
        <span><b>{annual?t.qAnnual:t.qMonthly}</b>
          <strong>{money(annual?estimate.annualMinor:estimate.firstMinor)}</strong>
          <small>{annual?t.qYear:t.qFirst}</small>
          {!annual&&<small>{t.qRegular} · {money(estimate.regularMinor)}</small>}
          {!annual&&<small>{t.qEstimate} · {money(estimate.yearMinor)}</small>}
        </span>
      </label>
    })}
  </fieldset>
}

export default function LaunchQuote({business,session,revision,language,disabled,blocked}){
  const t=labels(language)
  const [options,setOptions]=useState([])
  const [address,select]=useState('')
  const [quote,setQuote]=useState(null)
  const [estimates,compare]=useState([])
  const [period,choosePeriod]=useState('annual')
  const estimate=estimates.find(row=>row.address===address)
  const monthly=quote?.billing==='monthly'
  const paused=monthly&&!estimate
  const invoice=monthly?quote.first:quote?.year
  const title=monthly?t.qFirst:t.qYear
  const note=estimates.length||monthly?t.qOptional:t.qSandbox
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  const [expired,setExpired]=useState(false)
  const [simulate,enable]=useState(false)
  const [open,setOpen]=useState(false)
  const path='/presence/manage/'+business+'/launch-quote'
  useEffect(()=>{
    if(!quote)return
    const timer=setTimeout(()=>setExpired(true),Math.max(0,Date.parse(quote.expiresAt)-Date.now()))
    return ()=>clearTimeout(timer)
  },[quote])
  async function send(action){
    if(busy||disabled)return
    if(!sameSession(session,localStorage.getItem('rankai_token')))return setError(true)
    const amounts=invoice?[title,money(invoice.totalMinor),...(monthly?[t.qRegular,money(quote.regular.totalMinor),
      t.qEstimate,money(quote.year.totalMinor)]:[])]:[]
    if(['approve','rehearse'].includes(action)&&(!consistentEstimate(quote,revision)||Date.parse(quote.expiresAt)<=Date.now()))return setError(true)
    if(action==='approve'&&!confirm([t.qConsent,quote.address,...amounts].join(' · ')))return
    if(action==='rehearse'&&!confirm([t.qStart,quote.address,...amounts,note].join(' · ')))return
    if(action==='cancel'&&!confirm(t.qCancelAsk))return
    setError(false)
    setBusy(true)
    try{
      const config={expectedSession:session,timeout:12000}
      const {data}=action==='load'?await api.get(path,config):
        await api.post(path,action==='quote'?{action,address,revision,...(estimate&&period==='monthly'?{billing:period}:{})}:
          {action,revision,id:quote.id,approved:true,...(monthly&&action!=='cancel'?{billing:'monthly'}:{})},config)
      if(!sameSession(session,localStorage.getItem('rankai_token')))throw Error('Session changed')
      if(data.quote&&data.quote.state!=='cancelled'&&!consistentEstimate(data.quote,revision))throw Error('Invalid quote')
      if(action==='load'){
        if(data.revision!==revision)throw Error('Draft changed')
        enable(data.rehearsalEnabled)
        setOptions(data.addresses)
        compare(data.estimates||[])
        choosePeriod(data.quote?.billing||'annual')
        select(data.quote?.address||data.addresses[0])
      }
      setExpired(false)
      setQuote(data.quote?.state==='cancelled'?null:data.quote)
    }catch{setError(true)}
    finally{setBusy(false)}
  }
  const approved=quote?.state==='approved'
  return <section className="gs-quote">
    <button type="button" aria-expanded={open} disabled={busy||disabled} onClick={()=>{
      setOpen(!open)
      if(!open)send('load')
    }}><ReceiptText size={18}/>{t.qTitle}</button>
    {open&&<div>
      <p>{note}</p>
      {busy?<p role="status">{t.loading}</p>:error||expired?<><p role="alert">{t.qRefresh}</p>
        <button type="button" onClick={()=>send('load')}>{t.refresh}</button></>:quote?<div>
        <div className="gq-total"><small>{title} · {quote.store?t.storeChoice:t.leadChoice}</small>
          <strong>{money(invoice.totalMinor)}</strong><span>{quote.address}</span></div>
        {monthly?<div className="gq-month">
          <dl>
            <div><dt>{t.qRegular}</dt><dd>{money(quote.regular.totalMinor)}</dd></div>
            {quote.custom&&<div><dt>{t.qNextDomain}</dt><dd>{money(quote.anniversary.totalMinor)}</dd></div>}
            <div><dt>{t.qEstimate}</dt><dd>{money(quote.year.totalMinor)}</dd></div>
          </dl>
          {quote.custom&&<p>{t.qAnnualDomain}</p>}
          <details><summary>{t.qBreakdown}</summary>
            <CostLines {...{t,invoice}} label={title} taxBps={quote.taxBps}/>
          </details>
        </div>:<>
          <p>{t.q_hosting} · {money(quote.year.lines.hosting/12)} {t.qMonthEquivalent}</p>
          <CostLines {...{t,invoice}} label={title} taxBps={quote.taxBps}/>
        </>}
        <p><b>{t.qRenew} · {money(quote.renewal.totalMinor)}</b></p>
        <p>{t.qTerms} {quote.custom&&t.qRights}</p>
        <p>{t.qExpiry} {date(quote.expiresAt)} · v{quote.revision}</p>
        {paused?<p role="alert">{t.qPaused}</p>:approved?<p role="status" className="gq-status"><CheckCircle2 size={18}/>{t.qDone}</p>:
          <button type="button" className="gq-approve" disabled={disabled} onClick={()=>send('approve')}>{t.qApprove}</button>}
        {!paused&&approved&&!blocked&&simulate&&(quote.rehearsal?<section className="gq-receipt" role="status">
          <strong>{t.qReceipt}</strong>
          <ul>{quote.rehearsal.steps.map(step=><li key={step}><CheckCircle2 size={16}/>{t['test_'+step]}</li>)}</ul>
          <small>#{quote.rehearsal.receipt.slice(0,8)} · {date(quote.rehearsal.expiresAt)}</small>
        </section>:<button type="button" className="gq-approve" disabled={disabled} onClick={()=>send('rehearse')}>{t.qStart}</button>)}
        <button type="button" disabled={disabled} onClick={()=>send('cancel')}>{t.qCancel}</button>
      </div>:<>
        <label>{t.qPick}
          <select value={address} onChange={e=>select(e.target.value)} disabled={disabled}>
            {options.map((v,i)=><option key={v} value={v}>{i?v:t.qShared}</option>)}
          </select>
        </label>
        {estimate&&<Periods t={t} estimate={estimate} choice={period} change={choosePeriod}/>}
        {estimate&&period==='monthly'&&address.endsWith('.test')&&<p>{t.qAnnualDomain}</p>}
        <button type="button" disabled={disabled||!address} onClick={()=>send('quote')}>{t.qView}</button>
      </>}
    </div>}
  </section>
}
