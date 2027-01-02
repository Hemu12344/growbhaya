import {ArrowUpRight} from 'lucide-react'
import {Link} from 'react-router-dom'
import {words} from './paths.mjs'
import './workspace.css'

export default function TrialStatus({workspace,lang,billing}){
 const end=Date.parse(workspace?.trialEndsAt)
 if(workspace?.plan!=='trial'||!Number.isFinite(end))return null
 const t=row=>words(lang,row)
 const date=new Intl.DateTimeFormat(lang==='hi'?'hi-IN':'en-IN',{day:'numeric',month:'short',year:'numeric'}).format(end)
 return <div className="gb-trial-line">
  <span>{t(['Trial end','ट्रायल की अंतिम तारीख','Trial ki aakhri tareekh'])} · <time dateTime={workspace.trialEndsAt}>{date}</time></span>
  {billing&&<Link to="/dashboard/subscription">{t(['See plans','प्लान देखें','Plans dekhein'])} <ArrowUpRight size={15}/></Link>}
 </div>
}
