import {storeRequest,sendStoreRequest} from './shopEntry.mjs'
import {ArrowUp,ArrowUpRight,Sparkles} from 'lucide-react'
import {useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {publicLabel,privateInput} from '../landing/freeTools.mjs'
import {sendBrief,studioLink} from './entry.mjs'
import {useAuth} from '../src/context/authState'
import {taskFor,canManage} from './workspace.mjs'
import './homeAgent.css'

export default function HomeAgent({t,language,dashboard=false,websiteOnly=false}){
 const [request,type]=useState('')
 const [invalid,error]=useState(false)
 const {user}=useAuth()
 const navigate=useNavigate()
 const label=canManage(user)?t(['Ask to edit your website or describe a new one','वेबसाइट बदलें या नई वेबसाइट का विवरण दें','Website edit karein ya nayi ka idea batayein']):t(['Describe your business or idea','अपने काम के बारे में बताएँ','Apna business ya idea batao'])
 function start(e){
  e.preventDefault()
  const brief=request.trim()
  if(brief){
   if(!publicLabel(brief.slice(0,60))||privateInput(brief)){error(true);return}
   const task=canManage(user)&&taskFor(brief)
   if(task==='website')return navigate(studioLink(language)+'&account=1')
   if(!websiteOnly&&task)return navigate('/start-store?lang='+language+'&task='+task)
   if(!websiteOnly&&storeRequest(brief)){
    sendStoreRequest(brief)
    return navigate('/start-store?lang='+language+'&brief=1')
   }
   sendBrief(brief)
  }
  navigate(studioLink(language,!brief))
 }
 return <form className="ga-start" data-dashboard={dashboard} onSubmit={start} autoComplete="off">
  <div><Link to={studioLink(language,true)}><Sparkles size={16}/>Growbhaya Agent</Link>
    <Link to={studioLink(language)}>Studio <ArrowUpRight size={16}/></Link></div>
  <label><input value={request} onChange={e=>{type(e.target.value);error(false)}} maxLength={320} placeholder={label} aria-label={label}/>
    <button type="submit" aria-label={t(['Start with Agent','एजेंट के साथ शुरू करें','Agent se shuru karein'])}><ArrowUp size={20}/></button></label>
  {invalid&&<small role="alert">{t(['Describe your work without contact details or links.','बिना नंबर या लिंक के काम लिखें।','Bina number ya link ke kaam likhein.'])}</small>}
 </form>
}
