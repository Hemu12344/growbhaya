import WorkSummary from './WorkSummary'
import {inkFor} from './edition.mjs'
import Evidence from './Evidence'
import {useEffect,useState} from 'react'
import {useLocation,Link} from 'react-router-dom'
import {ShieldCheck,LockKeyhole,RefreshCw} from 'lucide-react'
import {useAuth} from '../src/context/authState'
import api from '../src/services/api'
import {scheduleEffect} from '../scheduleEffect'
import {languageCopy} from './useDesk'
import {deltaText} from './portfolio.mjs'
import './sharedReport.css'

export default function SharedReport(){
  const {user,workspace}=useAuth()
  const {hash}=useLocation()
  const [lang,choose]=useState(workspace?.guidedLanguage||'en')
  const t=languageCopy(lang)
  return <main className="gar" lang={lang==='hi'?'hi':'en'}><div className="gar-wrap">
    <div className="gar-tools"><span><LockKeyhole size={16}/>{t('Private review','निजी रिपोर्ट','Private review')}</span>
      <select aria-label="Language" value={lang} onChange={e=>choose(e.target.value)}>
        <option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option>
      </select>
    </div>
    {!user?<article><h1>{t('Sign in to see your report','रिपोर्ट के लिए लॉग इन करें','Report dekhne ke liye login karein')}</h1>
      <p>{t('Use the verified email your agency selected, then reopen this link.','एजेंसी का चुना हुआ सत्यापित ईमेल इस्तेमाल करें और इस लिंक को दोबारा खोलें।','Agency ke chune hue verified email se login karke link dobara kholein.')}</p>
      <Link to="/login">{t('Sign in','लॉग इन करें','Login karein')}</Link></article>:
      <Receipt key={user.id+hash} secret={hash.slice(1)} t={t}/>}
  </div></main>
}

function Receipt({secret,t}){
  const [data,set]=useState(null)
  const [retry,refresh]=useState(0)
  const [session]=useState(()=>localStorage.getItem('rankai_token'))
  useEffect(()=>scheduleEffect(()=>{
    let controller,timer
    function clear(){
      clearTimeout(timer)
      controller?.abort()
    }
    async function load(){
      clear()
      if(document.hidden){set(null);return}
      controller=new AbortController()
      const signal=controller.signal
      try{
        if(!/^[0-9a-f]{64}$/.test(secret)){set(false);return}
        const response=await api.post('/reports/shared',{key:secret},{signal,expectedSession:session,timeout:12000})
        if(signal.aborted)return
        const remaining=Date.parse(response.data.expires)-Date.now()
        if(!(remaining>0)||session!==localStorage.getItem('rankai_token')){set(false);return}
        set(response.data)
        timer=setTimeout(remaining>60000?load:()=>set(false),Math.min(60000,remaining))
      }catch{if(!signal.aborted)set(false)}
    }
    const changed=e=>{if(!e.key||e.key==='rankai_token'){clear();set(false)}}
    document.addEventListener('visibilitychange',load)
    window.addEventListener('storage',changed)
    load()
    return ()=>{clear();document.removeEventListener('visibilitychange',load);window.removeEventListener('storage',changed)}
  }),[secret,session,retry])
  if(data===null)return <article role="status">{t('Checking access…','पहुँच की जाँच…','Access check ho raha hai…')}</article>
  if(!data)return <article role="alert"><h1>{t('Report unavailable','रिपोर्ट उपलब्ध नहीं है','Report available nahi hai')}</h1>
    <p>{t('Check your account and connection, or ask the agency for a new link.','खाता और कनेक्शन जाँचें या एजेंसी से नया लिंक माँगें।','Account aur connection check karein ya agency se naya link maangein.')}</p>
    <button onClick={()=>{set(null);refresh(n=>n+1)}}><RefreshCw size={16}/>{t('Try again','फिर कोशिश करें','Retry karein')}</button></article>
  const {report:s}=data
  const v=s.visibility
  return <article style={{'--review-ink':inkFor(s.brand?.theme)}}>
    <header><span>{s.brand?.logo?<img src={s.brand.logo} alt=""/>:<ShieldCheck size={18}/>}{s.agency}</span>
      <h1>{s.name}</h1><p>{s.city} · {s.category}</p>
      <p>{s.from} — {s.through} UTC</p>
    </header>
    <div className="gar-summary">
      <span>{t('Website leads','वेबसाइट लीड','Website leads')}</span>
      <strong>{s.leads.current}</strong>
      <p>{deltaText(s.leads.current-s.leads.previous)} · {t('Previous','पिछली अवधि','Pehle')} ({s.previousFrom}) · {s.leads.previous}</p>
    </div>
    <dl>{[
      [t('Of those, marked won','इनमें सफल लीड','Inmein se won'),s.leads.won],
      [t('AI mentions / answers','AI ज़िक्र / जवाब','AI mentions / answers'),v?v.hits+' / '+v.answers:'—'],
      [t('Search-grounded answers','खोज आधारित जवाब','Search se mile answers'),v?.grounded??'—'],
      [t('Tracked competitors','प्रतिस्पर्धी','Tracked competitors'),s.trackedCompetitors],
      [t('Open recommendations','बाकी सुझाव','Pending suggestions'),s.openActions],
    ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <WorkSummary report={s} t={t}/>
    {v&&<Evidence data={v} t={t}/>}
    <p>{v?t('Last AI sample','आखिरी AI नमूना','Last AI sample')+' · '+v.latest+' UTC':t('No eligible AI answers in this period.','इस अवधि में कोई योग्य AI जवाब नहीं।','Is period mein AI data nahi hai.')}</p>
    <p>{t('Website leads can include store enquiries. AI answers are samples and do not establish a ranking.',
      'वेबसाइट लीड में स्टोर की पूछताछ शामिल हो सकती है। AI जवाब नमूने हैं, इनसे रैंक तय नहीं होती।',
      'Website leads mein store ki enquiries bhi ho sakti hain. AI answers samples hain. Inse rank confirm nahi hoti.')}</p>
    <footer>{t('Access until','पहुँच की अवधि','Access expiry')} · {new Date(data.expires).toISOString().slice(0,16).replace('T',' ')} UTC</footer>
  </article>
}
