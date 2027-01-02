import {useEffect,useState,useRef} from 'react'
import {Link,useLocation,useNavigate} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,ArrowLeft,Check,ChevronDown,Store,Languages,ChartNoAxesCombined,Layers,Mic,Square,ShoppingBag,FileText,ClipboardCheck} from 'lucide-react'
import {Wordmark} from '../src/components/BusinessPreview'
import {previewOnly} from '../src/services/api'
import {labels} from '../simple/copy.mjs'
import useDictation from '../simple/useDictation'
import {journeys,words,locale,readBrief,cleanBrief,saveBrief,clearBrief} from './paths.mjs'
import './entry.css'
import LocalStudio from './LocalStudio'
const paths=[
 {icon:Store,title:['Start my local business','अपना बिज़नेस संभालें','Apna business sambhalein'],copy:['Build a site, sell products or manage customer work.','वेबसाइट बनाएँ, सामान बेचें या ग्राहकों का काम संभालें।','Website banayein, products bechein ya clients ka kaam sambhalein.'],cta:['Start my business','शुरू करें','Shuru karein']},
 {icon:ChartNoAxesCombined,title:['Grow my business','मेरा बिज़नेस बढ़ाएँ','Mera business grow karo'],copy:['Check your existing website, search visibility and leads.','मौजूदा वेबसाइट, सर्च में पहचान और लीड जाँचें।','Apni website, Google aur AI par visibility check karein.'],cta:['Check my website','वेबसाइट जाँचें','Website check karein']},
 {icon:Layers,title:['Manage my clients','मेरे क्लाइंट सँभालें','Mere clients manage karo'],copy:['Review work, control access and approve client reports.','टीम का काम देखें, ऐक्सेस दें और रिपोर्ट मंज़ूर करें।','Clients, branches aur reports ek jagah sambhalein.'],cta:['Set up my workspace','वर्कस्पेस बनाएँ','Workspace banayein']}
]
const questions={
 name:['Business name','बिज़नेस का नाम','Business ka naam'],city:['City or area','शहर या इलाका','Sheher ya area'],category:['Type of work','काम का प्रकार','Kaam ka type'],offer:['What do you offer?','आप क्या बेचते हैं या कौन सी सेवा देते हैं?','Aap kya bechte hain ya kaunsi service dete hain?'],
 website:['Website homepage','वेबसाइट का होमपेज','Website ka homepage'],goal:['What result matters most?','आपको क्या नतीजा चाहिए?','Aapka main goal kya hai?'],
 organization:['Agency or organization','एजेंसी या संस्था','Agency ya company ka naam'],role:['Your role','आपकी भूमिका','Aapka role'],count:['Number of clients or branches','क्लाइंट या शाखाओं की संख्या','Kitne clients ya branches hain?']
}
const fields=[['name','city','category','offer'],['website','city','goal'],['organization','role','count','goal']]
const examples={city:'Jaipur',website:'example.in',organization:'Studio North',role:'Account manager',count:'4'}
function Sample({i,t}){
 const text=(a,b,c)=>t([a,b,c])
 return <div className={'v2-art art'+i} aria-hidden="true">
 <span className="v2-tag">{text('Sample','नमूना','Sample')}</span>
 {i===0?<div className="v2-sheet pottery"><b>Mitti <i>Studio</i></b><ShoppingBag size={14}/><img src="/store-themes/clay.webp" alt=""/><div>{text('Clay collection','मिट्टी के बर्तन','Clay collection')} <ArrowUpRight size={16}/></div></div>:
 i===1?<div className="v2-sheet insights"><small>{text('Website visits','वेबसाइट विज़िट','Website visits')}</small><strong>1,284 <em>+18%</em></strong>
 <svg viewBox="0 0 200 63" fill="none"><path d="M0 12H200M0 32H200M0 52H200" stroke="#e6eee9" strokeDasharray="3 3"/><path d="M0 56L21 48L35 51L64 35L82 39L105 20L127 30L144 15L164 22L193 5V62H0Z" fill="#ddf8ed"/><path d="M0 56L21 48L35 51L64 35L82 39L105 20L127 30L144 15L164 22L193 5" stroke="#06876c" strokeLinejoin="round" strokeWidth="3"/><circle cx="193" cy="5" r="4" fill="#06876c"/></svg></div>:
 <div className="v2-sheet portfolio"><b>{text('Client reports','क्लाइंट रिपोर्ट','Client reports')}</b>{['Olive','Aster','Forma'].map((n,j)=><div key={n}><span>{n[0]}</span>{n}{j===1?<FileText size={15}/>:<ClipboardCheck size={15}/>}</div>)}</div>}
 </div>
}
function Brief({i,lang,t,signed,paused}){
 const id=journeys[i].id
 const navigate=useNavigate()
 const [draft,set]=useState(()=>readBrief(sessionStorage,id)||{})
 const [review,check]=useState(false),[error,warn]=useState(''),[field,focus]=useState(fields[i][0])
 const change=(k,v)=>{set(s=>({...s,[k]:v}));warn('')}
 const micField=useRef()
 const voice=useDictation({language:lang,session:'',preview:true,t:labels(lang),write:v=>change(micField.current,v),warn})
 const clean=cleanBrief(id,draft)
 const start='/login?mode=register&start='+id+'&lang='+lang
 function submit(event){
  event.preventDefault()
  if(!clean)return warn(t(['Check the fields. Use a public homepage without a path and leave out private details.','जानकारी जाँचें। सिर्फ़ होमपेज दें और निजी जानकारी न डालें।','Details check karein. Sirf homepage daalein, private details nahi.']))
  if(!review){check(true);return}
  const saved=saveBrief(sessionStorage,id,clean)
  if(!saved)return warn(t(['Tab storage is unavailable. Continue manually below.','ड्राफ़्ट नहीं सहेज पाए। नीचे दिए लिंक से आगे बढ़ें।','Draft save nahi hua. Neeche se manually continue karein.']))
  navigate(start,{state:{v2:true}})
 }
 if(signed)return <Link className="v2-go" to="/dashboard">{t(['Open workspace','वर्कस्पेस खोलें','Workspace kholein'])}<ArrowRight/></Link>
 return <form className="v2-form" onSubmit={submit}>
 {review?<><h2>{t(['Check your answers','जानकारी जाँचें','Apni details check karein'])}</h2>
 <dl>{fields[i].map(k=><div key={k}><dt>{t(questions[k])}</dt><dd>{clean[k]}</dd></div>)}</dl></>:<>
 {fields[i].map(k=><label key={k}>{t(questions[k])}<div><input value={draft[k]||''} required maxLength={k==='count'?5:k==='city'?100:k==='name'?120:160} inputMode={k==='website'?'url':k==='count'?'numeric':'text'} placeholder={examples[k]||t(['More enquiries','ज़्यादा पूछताछ','Zyada enquiries'])} onChange={e=>change(k,e.target.value)} onFocus={()=>{if(!voice.listening)focus(k)}}/>
 {!['website','count'].includes(k)&&<button type="button" aria-label={t(['Speak','बोलें','Bolein'])+' · '+t(questions[k])} disabled={voice.listening&&field!==k} onClick={()=>{micField.current=k;focus(k);voice.speak()}}>{voice.listening&&field===k?<Square size={17}/>:<Mic size={18}/>}</button>}</div></label>)}
 </>}
 <p>{t(['Only public business details. This tab keeps your reviewed answers for 30 minutes. Verification comes before any site check, publication or invite.','सिर्फ़ सार्वजनिक जानकारी दें। जाँचे हुए जवाब इस टैब में 30 मिनट रहेंगे। सत्यापन से पहले कोई जाँच, प्रकाशन या आमंत्रण नहीं होगा।','Sirf public business details dein. Reviewed answers 30 minutes isi tab mein rahenge. Verification se pehle koi audit, publish ya invite nahi hoga.'])}</p>
 {error&&<p role="alert">{error}</p>}
 {review&&(paused||previewOnly)?<p role="status">{t(['Registration is unavailable here. You can still edit this sample.','यहाँ पंजीकरण बंद है। नमूना बदल सकते हैं।','Yahan signup available nahi hai. Sample edit kar sakte hain.'])}</p>:<button className="v2-go" disabled={voice.listening}>{review?<Check/>:null}{review?t(['Continue to verification','सत्यापन करें','Verification karein']):t(['Review details','जानकारी जाँचें','Details check karein'])}<ArrowRight/></button>}
 {review&&<button type="button" onClick={()=>{check(false);warn('')}}>{t(['Edit','बदलें','Edit karein'])}</button>}
 {review&&error&&!previewOnly&&!paused&&<Link to={start}>{t(['Continue manually','खुद भरें','Manually karein'])}</Link>}
 <button type="button" onClick={()=>{clearBrief(sessionStorage,id);set({});check(false);warn('')}}>{t(['Clear','हटाएँ','Hata dein'])}</button>
 </form>
}
export default function Entry({index=-1,signed,content}){
 const {search,pathname}=useLocation(),navigate=useNavigate()
 const lang=locale(search),t=row=>words(lang,row)
 const studio=index===0&&!signed
 const home=index<0
 const suffix='?lang='+lang
 const url=home?'/':journeys[index].path
 useEffect(()=>{document.documentElement.lang=lang==='hi'?'hi':lang==='hinglish'?'hi-Latn':'en'
 return()=>{document.documentElement.lang='en'}},[lang])
 return <div className={studio?"v2-entry v2-studio":"v2-entry"}>
 <header><Link to={'/'+suffix}><Wordmark/></Link><nav>
 {content.pricing!==false&&<Link to="/pricing">{t(['Pricing','कीमत','Plans'])}</Link>}
 <label><Languages size={16}/><select aria-label="Language" value={lang} onChange={e=>navigate(pathname+'?lang='+e.target.value,{replace:true})}><option value="hinglish">Hinglish</option><option value="hi">हिन्दी</option><option value="en">English</option></select><ChevronDown size={14}/></label>
 <Link className="v2-login" to={signed?'/dashboard':'/login'+suffix}>{signed?t(['Dashboard','डैशबोर्ड','Dashboard']):t(['Sign in','लॉग इन','Log in'])}</Link>
 </nav></header>
 <main>{studio?<LocalStudio lang={lang} initial={readBrief(sessionStorage,'local')||{}}
   paused={content.pauseSignup||previewOnly} clear={()=>clearBrief(sessionStorage,'local')}
   back={<Link to={'/'+suffix}><ArrowLeft size={17}/>{t(['All goals','सभी विकल्प','Saare options'])}</Link>}
   proceed={data=>{
    if(!saveBrief(sessionStorage,'local',data))return false
    navigate('/login?mode=register&start=local&lang='+lang,{state:{v2:true}})
    return true
   }}/> :home?<><div className="v2-title"><h1>{t(['Build, run and grow','अपना बिज़नेस ऑनलाइन लाएँ,','Apna business online lao,'])}<br/><i>{t(['your business with AI.','चलाएँ और बढ़ाएँ।','chalao aur badhao.'])}</i></h1>
 <p>{t(['What would you like to do first?','आप सबसे पहले क्या करना चाहते हैं?','Aap pehle kya karna chahenge?'])}</p></div>
 <div className="v2-grid">{paths.map(({title,copy,icon:Icon,cta},i)=><Link to={journeys[i].path+suffix} key={i}>
 <Sample i={i} t={t}/><div className="v2-label"><Icon size={19}/><h2>{t(title)}</h2></div><p>{t(copy)}</p><span className="v2-go">{t(cta)}<ArrowRight/></span>
 </Link>)}</div></>:<div className="v2-detail" key={url}><div><Link to={'/'+suffix}><ArrowLeft size={17}/>{t(['All goals','सभी विकल्प','Saare options'])}</Link><h1>{t(paths[index].title)}</h1><p>{t(paths[index].copy)}</p><Sample i={index} t={t}/></div><Brief i={index} {...{lang,t,signed,paused:content.pauseSignup}}/></div>}</main>
 <footer><span>© Growbhaya</span>{content.pricing!==false&&<Link to="/pricing">{t(['Pricing','कीमत','Plans'])}</Link>}<Link to="/privacy">{t(['Privacy','गोपनीयता','Privacy'])}</Link><Link to="/contact">{t(['Support','मदद','Help'])}</Link></footer>
 </div>
}
