import {useRef,useState,useEffect} from 'react'
import {ArrowRight,ArrowLeft,ArrowUpRight,AudioLines,Check,ClipboardList,LockKeyhole,Mic,PenLine,Square,Sparkles} from 'lucide-react'
import {labels} from '../simple/copy.mjs'
import useDictation from '../simple/useDictation'
import {cleanBrief,words} from './paths.mjs'
import './localStudio.css'

const fields={
 name:['Business name','बिज़नेस का नाम','Business ka naam'],
 city:['City or area','शहर या इलाका','Sheher ya area'],
 category:['Type of work','आप क्या काम करते हैं?','Aap kya kaam karte hain?'],
 offer:['What do you offer?','आप कौन सी सेवाएँ देते हैं?','Aap kya offer karte hain?']
}
const storeOffer=['What do you sell?','आप क्या बेचते हैं?','Aap kya bechte hain?']
const limits={name:120,city:100,category:100,offer:160}
const routes=[
 ['store',['Store','दुकान','Store'],['Show products and take enquiries.','सामान दिखाएँ और पूछताछ लें।','Products dikhayein aur enquiries lein.']],
 ['website',['Website','वेबसाइट','Website'],['Share your work and get new clients.','अपना काम दिखाएँ और नए ग्राहक पाएँ।','Apna kaam dikhayein aur naye clients paayein.']]
]

// These illustrations belong to navigation only. They never enter a project.
function Motif({store}){
 const id=store?'tote':'orbit'
 return <svg className="ls-art" aria-hidden="true" viewBox="0 0 220 164" fill="none">
  <defs><linearGradient id={id} x1="0" y1="0" x2=".95" y2="1">
   <stop stopColor="white"/><stop offset=".65" stopColor={store?'#ffb889':'#86bcff'}/><stop offset="1" stopColor={store?'#ee7443':'#355fe8'}/>
  </linearGradient></defs>
  {store?<g transform="rotate(-10 110 82)">
   <path d="M89 78V46C89 10 141 10 141 46V78" stroke="#a14326" strokeWidth="6"/>
   <path d="M49 51L147 46L171 54L186 129L157 145L34 139Z" fill="#a44425"/>
   <path d="M147 46L171 54L186 129L157 145Z" fill="#f0834c"/>
   <path d="M147 46L161 119L186 129L157 145Z" fill="#c95b2d"/>
   <path d="M49 51L147 46L157 145L34 139Z" fill="url(#tote)" stroke="#fff7"/>
   <path d="M73 61V41C73 3 123 3 123 41V59" stroke="#933a21" strokeWidth="6" strokeLinecap="round"/>
   <path d="M97 77Q99 101 121 101Q99 103 97 125Q95 103 73 101Q95 99 97 77" fill="#993d20"/>
  </g>:<g transform="rotate(24 110 82)" stroke="#214fb0" strokeWidth="1.3">
   <circle cx="110" cy="82" r="65" fill="url(#orbit)"/>
   {Array.from([20,43,56]).map(r=><ellipse key={r} cx="110" cy="82" rx={r} ry="65"/>)}
   <path d="M45 82H175M52 53Q110 65 168 53M52 111Q110 99 168 111M69 32Q110 44 151 32M69 132Q110 120 151 132"/>
   <path d="M165 46C242 -31 95 173 26 152C13 147 42 111 47 108" strokeWidth="3" strokeLinecap="round"/>
   <circle cx="175" cy="65" r="9" fill="#fff" strokeWidth="3"/>
  </g>}
 </svg>
}

export default function LocalStudio({lang,initial={},back,clear,proceed,paused,offline=false}){
 const t=row=>words(lang,row)
 const [draft,set]=useState(initial),[review,check]=useState(false),[error,warn]=useState('')
 const micField=useRef(null)
 const [mic,target]=useState(null)
 const head=useRef(null),nextFocus=useRef(null)
 const {channel}=draft
 const store=channel==='store',work=channel==='work'
 const workName=t(['Manage my work','अपना काम संभालें','Apna kaam sambhalein'])
 const label=k=>t(store&&k==='offer'?storeOffer:fields[k])
 const clean=cleanBrief('local',draft)
 function change(key,value){set(old=>({...old,[key]:value}));warn('')}
 const voice=useDictation({language:lang,session:'',preview:true,t:labels(lang),warn,
  write:value=>{if(value.length<=limits[micField.current])change(micField.current,value)
    else warn(t(['Please say it in fewer words.','थोड़े कम शब्दों में बोलें।','Thoda chhota boliye.']))}})
 useEffect(()=>{
  if(!nextFocus.current)return
  const el=document.getElementById('ls-'+nextFocus.current)||head.current
  el?.focus({preventScroll:true})
  if(el===head.current)window.scrollTo({top:0,behavior:'instant'})
  nextFocus.current=null
 },[review,channel])
 function reset(){nextFocus.current='title';clear?.();set({});check(false);warn('')}
 function edit(field){nextFocus.current=field;check(false);warn('')}
 function submit(e){
  e.preventDefault()
  if(voice.listening)return
  if(!clean)return warn(t(['Check the city and other details. Leave out private information.','शहर और बाकी जानकारी जाँचें। निजी जानकारी न लिखें।','Sheher aur details check karein. Private jaankari na likhein.']))
  if(!review){nextFocus.current='title';check(true);return}
  if(!paused&&!offline&&!proceed(clean))warn(t(['Allow tab storage to continue.','आगे बढ़ने के लिए टैब स्टोरेज की अनुमति दें।','Aage jaane ke liye tab storage allow karein.']))
 }
 const title=work?workName:t(store?routes[0][1]:routes[1][1])
 const hold=t(['Nothing goes live without your approval.','आपकी मंज़ूरी के बाद ही कुछ प्रकाशित होगा।','Aapki manzoori ke baad hi kuch live hoga.'])
 return <form className="v2-form ls-form" onSubmit={submit} autoComplete="off">
  <div className="ls-top">
   {channel?<button type="button" disabled={voice.listening} onClick={()=>review?edit('title'):reset()}><ArrowLeft size={17}/>{review?t(['Edit answers','जवाब बदलें','Details badlein']):t(['Start over','फिर शुरू करें','Phir se shuru karein'])}</button>:back}
   <span><Sparkles size={15}/>Growbhaya Studio</span>
  </div>
  {!channel?<><fieldset>
    <legend className="ls-sr">{t(['Choose a project','प्रोजेक्ट चुनें','Project chunein'])}</legend>
    <h1 tabIndex={-1} ref={head}>{t(['What would you like','आप क्या','Aap kya'])} <i>{t(['to create?','बनाना चाहेंगे?','banana chahenge?'])}</i></h1>
    <p>{t(['Start in your own words. Choose what AI helps you with.','अपनी भाषा में बताएँ। आप चुनें कि AI कहाँ मदद करे।','Apni language mein batayein. AI ki madad kab leni hai, aap chunein.'])}</p>
    <div className="ls-routes">{routes.map(([id,heading,copy])=><button type="button" key={id} data-path={id} onClick={()=>{nextFocus.current='title';change('channel',id)}}>
      <Motif store={id==='store'}/><span><b>{t(heading)}</b><small>{t(copy)}</small></span><ArrowUpRight size={22}/>
    </button>)}</div>
  </fieldset>
  <button type="button" className="ls-operations" onClick={()=>{nextFocus.current='title';change('channel','work')}}>
   <ClipboardList/><span><b>{workName}</b><small>{t(['Track client work and follow-ups privately.','ग्राहकों का काम और अगली बातचीत निजी रखें।','Client ka kaam aur follow-ups private rakhein.'])}</small></span><ArrowUpRight size={21}/>
  </button>
  <small className="ls-private"><LockKeyhole size={14}/>{hold}</small></>:<div className="ls-pair" data-path={channel}>
    <div className="ls-intro">
      <span className="ls-kind">{work?<ClipboardList/>:<Motif store={store}/>}{title}</span>
      <h1 tabIndex={-1} ref={head}>{review?t(['Does this','क्या ये जानकारी','Sab kuch']):t(['Tell us about','अपने काम के','Apne kaam ke'])} <i>{review?t(['look right?','सही है?','sahi hai?']):t(['your work.','बारे में बताएँ।','baare mein batayein.'])}</i></h1>
      <p>{review&&work?t(['Verify your account, then design your private tracker.','खाता सत्यापित करके अपना निजी ट्रैकर बनाएँ।','Account verify karke apna private tracker banayein.']):review?t(['Verify your account next. You can then review designs before choosing one.','अब खाता सत्यापित करें। फिर डिज़ाइन देखकर अपनी पसंद चुनें।','Ab account verify karein. Phir designs dekh kar apni pasand chunein.']):
       offline?t(['Use your own details.','अपनी जानकारी लिखें।','Apni details likhein.']):<><AudioLines size={18}/>{t(['Type or tap the mic to speak.','लिखें या माइक दबाकर बोलें।','Type karein ya mic daba kar bolein.'])}</>}</p>
    </div>
    <div className="ls-panel">
      {review?<dl>{Object.keys(fields).map(k=><div key={k}><dt>{label(k)}</dt><dd><button type="button" onClick={()=>edit(k)} aria-label={t(['Edit','बदलें','Badlein'])+' · '+label(k)}><span dir="auto">{clean[k]}</span><PenLine size={16}/></button></dd></div>)}</dl>:
       Object.keys(fields).map(k=><div className="ls-field" key={k}><label htmlFor={'ls-'+k}>{label(k)}</label>
        <div><input id={'ls-'+k} dir="auto" value={draft[k]||''} required maxLength={limits[k]} onChange={e=>change(k,e.target.value)}/>
         {!offline&&<button type="button" aria-label={t(['Speak','बोलें','Bolein'])+' · '+label(k)} aria-pressed={voice.listening&&mic===k} disabled={voice.listening&&mic!==k}
          onClick={()=>{micField.current=k;target(k);voice.speak()}}>{voice.listening&&mic===k?<Square size={16}/>:<Mic size={18}/>}</button>}</div>
       </div>)}
      <p className="ls-note"><LockKeyhole size={15}/>{review?hold:t(['Only public details. Reviewed answers stay in this tab for 30 minutes.','सिर्फ़ सार्वजनिक जानकारी दें। जाँचे हुए जवाब 30 मिनट इस टैब में रहेंगे।','Sirf public details dein. Review ke baad jawab is tab mein 30 minute rahenge.'])}</p>
      {error&&<p role="alert">{error}</p>}
      {review&&(paused||offline)?<p role="status">{t(['Preview only. Registration is unavailable here.','यह सिर्फ़ झलक है। यहाँ पंजीकरण बंद है।','Sirf preview hai. Yahan signup band hai.'])}</p>:
       <button type="submit" className="v2-go" disabled={voice.listening}>{review&&<Check size={19}/>}{review?t(['Continue to verification','सत्यापन करें','Verify karein']):t(['Review my answers','जवाब जाँचें','Details check karein'])}<ArrowRight/></button>}
      {review&&<button type="button" className="ls-clear" onClick={reset}>{t(['Clear and start over','हटाकर दोबारा शुरू करें','Hata kar phir se shuru karein'])}</button>}
    </div>
   </div>}
 </form>
}
