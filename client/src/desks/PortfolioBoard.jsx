import {useState,useEffect} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,Check,Link2,Copy,ShieldCheck} from 'lucide-react'
import {businessLink} from '../experienceTools.mjs'
import {deltaText} from './portfolio.mjs'
import './portfolio.css'

export function PortfolioBoard({pending,board,b,t,city,choose,filter,show}){
  const {cities,rows,totals:v}=board
  const options=[
    ['all',t('All clients','सभी क्लाइंट','Sabhi clients')],
    ...(pending||filter==='assigned'?[['assigned',t('My checks','मेरी जाँच','Mere checks')+' · '+pending]]:[]),
    ['falling',t('Leads down','लीड घटीं','Leads kam hui')],
    ['missing',t('No AI data','AI डेटा नहीं है','AI data nahi hai')],
    ['pending',t('Awaiting approval','मंज़ूरी बाकी','Approval baaki')],
  ]
  const peak=Math.max(1,...rows.flatMap(({snapshot:s})=>[s.leads.current,s.leads.previous]))
  return <div className="ga-board">
    <div className="ga-controls">
      <select aria-label={t('Filter by city','शहर चुनें','City chunein')} value={city} onChange={e=>choose(e.target.value)}>
        <option value="">{t('All cities','सभी शहर','Sabhi cities')}</option>
        {cities.map(place=><option key={place}>{place}</option>)}
      </select>
      <select aria-label={t('Filter clients','क्लाइंट चुनें','Client chunein')} value={filter} onChange={e=>show(e.target.value)}>
        {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>
    </div>
    {rows.length?<><div className="ga-score" aria-live="polite">
      <div><span>{t('Website leads','वेबसाइट लीड','Website leads')}</span>
        <b>{v.current}</b><small>{deltaText(v.current-v.previous)} · {t('vs previous','पिछली अवधि से','pichhli baar se')}</small></div>
      <div><span>{t('Marked won','सफल लीड','Won leads')}</span>
        <b>{v.won}</b><small>{rows.length} {t('businesses','व्यवसाय','businesses')}</small></div>
      <div><span>{t('AI mentions','AI में ज़िक्र','AI mentions')}</span>
        <b>{v.covered?v.hits+' / '+v.answers:'—'}</b><small>{v.covered} / {rows.length} {t('with data','का डेटा','ka data')}</small></div>
      <div><span>{t('To approve','मंज़ूरी बाकी','Approval baaki')}</span>
        <b>{v.pending}</b><small>{t('Private reports','निजी रिपोर्ट','Private reports')}</small></div>
    </div>
    <p>{t('Filtered totals · biggest lead drop first. Bars compare current and previous leads.','चुने हुए व्यवसायों का योग · सबसे बड़ी गिरावट पहले। पट्टियों में अभी और पिछली अवधि की लीड हैं।','Selected clients ka total · sabse badi girawat pehle. Bars mein abhi aur pehle ki leads hain.')}</p>
    <div className="gd-clients">{rows.map(({id,snapshot:s,ready,assigned})=>{
      const delta=s.leads.current-s.leads.previous
      return <Link key={id} aria-current={id===b._id?'true':undefined} to={businessLink('overview',id)+'&review='+s.days}>
        <span><strong>{s.name}</strong><small>{s.city} · {s.category}</small></span>
        <b>{s.leads.current}<small>{t('Prev','पहले','Pehle')} · {s.leads.previous}</small></b>
        <ArrowUpRight size={16}/>
        <span className="ga-bars" aria-hidden="true">{[s.leads.current,s.leads.previous].map((n,i)=>
          <i key={i} style={{width:n/peak*100+'%'}}/>)}</span>
        <span className="ga-change" data-negative={delta<0}>{deltaText(delta)}</span>
        <small className="ga-label">{assigned&&t('Assigned to you · ','आपको सौंपा · ','Aapko assigned · ')}{ready&&<Check size={14}/>}{ready?t('Approved','मंज़ूर','Approved'):t('Review','समीक्षा','Review')} · {s.visibility?'AI '+s.visibility.hits+'/'+s.visibility.answers:t('No AI data','AI डेटा नहीं है','AI data nahi hai')}</small>
      </Link>
    })}</div></>:<div className="ga-empty" role="status"><p>{t('No matching businesses.','कोई मेल नहीं मिला।','Koi match nahi mila.')}</p>
      <button onClick={()=>{choose('');show('all')}}>{t('Clear filters','फ़िल्टर हटाएँ','Filters hataein')}</button></div>}
  </div>
}

export function AccessLink({t,busy,decide,url,expires}){
  const [copy,state]=useState('')
  const [active,mark]=useState(()=>expires&&Date.parse(expires)>Date.now())
  useEffect(()=>{
    if(!expires)return
    const timer=setTimeout(()=>mark(false),Math.max(0,Date.parse(expires)-Date.now()))
    return ()=>clearTimeout(timer)
  },[expires])
  async function copyLink(){
    try{await navigator.clipboard.writeText(url);state('done')}catch{state('manual')}
  }
  const label=active?t('Replace private link','निजी लिंक बदलें','Private link badlein'):t('Create private link','निजी लिंक बनाएँ','Private link banayein')
  return <div className="ga-access">
    <strong><ShieldCheck size={18}/>{t('Private client access','क्लाइंट की निजी पहुँच','Private client access')}</strong>
    {active&&<p>{t('Current link expires','लिंक की अवधि','Link expiry')} · {new Date(expires).toISOString().slice(0,16).replace('T',' ')} UTC</p>}
    <p>{t('Only a Growbhaya account with this verified email can open the link for up to 7 days. Share it yourself. No email is sent.',
      'इस सत्यापित ईमेल वाले Growbhaya खाते से ही लिंक 7 दिन तक खुलेगा। लिंक खुद भेजें। कोई ईमेल नहीं जाएगा।',
      'Sirf is verified email wale Growbhaya account se link 7 din tak khulega. Link khud bhejein. Email nahi jayega.')}</p>
    {active&&<button type="button" disabled={busy} onClick={()=>decide('revoke',t('Revoke this link and keep report approval','लिंक बंद करें और मंज़ूरी रखें','Link band karein aur approval rakhein'))}>
      {t('Revoke link only','सिर्फ़ लिंक बंद करें','Sirf link band karein')}</button>}
    {url&&active?<div className="ga-controls">
      <input aria-label={t('Private link','निजी लिंक','Private link')} value={url} readOnly onFocus={e=>e.target.select()}/>
      <button onClick={copyLink}><Copy size={16}/>{t('Copy','कॉपी करें','Copy')}</button>
      <p role="status">{copy==='done'?t('Copied','कॉपी हुआ','Copy hua'):copy==='manual'?t('Select and copy the link.','लिंक चुनकर कॉपी करें।','Link select aur copy karein.'):t('Copy now. This link is shown once.','अभी कॉपी करें। लिंक एक बार दिखेगा।','Abhi copy karein. Link ek baar dikhega.')}</p>
    </div>:<form className="ga-controls" onSubmit={e=>{
      e.preventDefault()
      const email=new FormData(e.currentTarget).get('email').trim()
      decide('share',label+' · '+email,{email})
    }}>
      <input type="email" name="email" maxLength={254} placeholder="client@example.com" aria-label={t('Client email','क्लाइंट ईमेल','Client email')} autoComplete="off" required disabled={busy}/>
      <button disabled={busy}><Link2 size={16}/>{label}</button>
    </form>}
  </div>
}
