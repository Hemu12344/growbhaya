import HomeAgent from '../../studio/HomeAgent'
import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight, ArrowUpRight, CirclePlay, Building2, Check, ChevronLeft, ChevronRight, Globe2, Languages,
  LockKeyhole, MessageCircle, Search, Sparkles, Store, UsersRound} from 'lucide-react'
import {looks} from '../../simple/styles.mjs'
import BusinessPreview from './BusinessPreview'
import ShopWindow from './ShopWindow'
import {previewOnly} from '../services/api'
import './adaptiveHome.css'
import FreeTools from '../../landing/FreeTools'
import ReviewHeading,{ReviewLink} from '../../landing/ReviewHeading'
import HumanReview from '../../landing/HumanReview'
import {publicRollout} from '../../simple/startChoice.mjs'
import ModelRibbon from '../../landing/ModelRibbon'
import Walkthrough from '../../landing/Walkthrough'

const potteryStyles=looks('other')

// The illustrations use example metrics only. No scan, external logo, tracker
// or analytics request is needed to try these views.
function SampleWorkspace({intent,translate,look}) {
  if(intent==='local')return <ShopWindow look={look} translate={translate}/>
  if(intent==='web')return <div className="gb-world">
    <div><Search size={17}/><strong>{translate(['Pottery in Jaipur','जयपुर में मिट्टी के बर्तन','Jaipur mein pottery'])}</strong></div>
    <svg viewBox="0 0 370 108" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0,92H370 M0,57H370 M0,22H370" stroke="#ffffff48" strokeDasharray="5 6"/>
      <path d="M0,95 Q26,91 52,68 T108,66 T166,51 T218,44 T284,38 T351,15" fill="none" stroke="#91f1d2" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="351" cy="15" r="7" stroke="#fafaff" strokeWidth="3" fill="#1bad92"/>
    </svg>
    <strong>12 / 20 <small>{translate(['AI answers mention Meera','AI जवाबों में मीरा का ज़िक्र','AI answers mein Meera ka zikr'])}</small></strong>
  </div>
  return <div className="gb-portfolio">
    {[[Store,'Meera Ceramics','Jaipur'],[Building2,'Asha Studio','Agra'],[UsersRound,'Pune Tutors','Pune']].map(([Mark,brand,city])=>
      <div key={brand}><Mark size={20}/><strong>{brand}</strong><small>{city}</small></div>)}
  </div>
}

const examples={
  local:{
    icon:Store, label:['My shop','मेरी दुकान','Meri dukaan'],
    heading:['Your shop,','आपकी दुकान,','Aapki dukaan,'],
    accent:['ready to sell.','अब ऑनलाइन।','ab online.'],
    intro:['Tell us what you sell in Hindi, Hinglish or English. Pick a design, approve your page and take enquiries online.',
      'बताएँ आप क्या बेचते हैं। वेबसाइट चुनें, जाँचें और ग्राहकों से पूछताछ पाएँ।',
      'Bas batayein aap kya bechte hain. Website chunein, check karein aur customer enquiries lein.'],
    action:['Start my shop','दुकान शुरू करें','Dukaan shuru karein'],
    steps:[
      [MessageCircle,['Your words','आपके शब्द','Aapki baat'],['“I sell handmade pottery in Jaipur.”','“मैं जयपुर में हाथ से बने बर्तन बेचती हूँ।”','“Main Jaipur mein handmade pottery bechti hoon.”']],
      [Sparkles,['Try a design','डिज़ाइन आज़माएँ','Design dekhein'],null],
      [LockKeyhole,['You approve the page','आपकी मंज़ूरी','Aapki manzoori'],['Review the catalogue and prices. Publish only when you’re ready.','सामान और दाम जाँचें। तैयार होने पर ही पेज प्रकाशित करें।','Samaan aur daam check karein. Aapki haan ke baad hi publish hoga.']],
    ],
  },
  web:{
    icon:Globe2,label:['My website','मेरी वेबसाइट','Meri website'],
    heading:['Get found on','ग्राहक आपको खोजें','Aapki website,'],
    accent:['Google and AI.','Google और AI पर।','Google aur AI par.'],
    intro:['Keep your website. See which searches mention you, compare competitors and follow up on enquiries.',
      'अपनी वेबसाइट रखें। खोज में अपनी जगह देखें, प्रतिस्पर्धियों से तुलना करें और ग्राहकों से संपर्क करें।',
      'Website wahi rakhein. Search mein apni jagah dekhein, competitors se compare karein aur enquiries par follow-up karein.'],
    action:['Start with my site','वेबसाइट जोड़ें','Website jodein'],
    steps:[
      [Globe2,['Your website','आपकी वेबसाइट','Aapki website'],['meera.example · Handmade pottery, Jaipur','meera.example · जयपुर के हाथ से बने बर्तन','meera.example · Jaipur ki handmade pottery']],
      [Search,['A customer asks','ग्राहक का सवाल','Customer ka sawaal'],['“Where can I buy blue pottery in Jaipur?”','“जयपुर में ब्लू पॉटरी कहाँ मिलेगी?”','“Jaipur mein blue pottery kahaan milegi?”']],
      [Sparkles,['A change to review','सुझाव जाँचें','Suggestion check karein'],['Add Jaipur to the collection title. Recheck visibility and enquiries after the change.','संग्रह के शीर्षक में जयपुर जोड़ें। फिर खोज और पूछताछ दोबारा जाँचें।','Collection ke title mein Jaipur jodein. Phir visibility aur enquiries check karein.']],
    ],
  },
  team:{
    icon:Building2,label:['My clients','मेरे क्लाइंट','Mere clients'],
    heading:['One team,','कई व्यवसाय,','Kai businesses,'],
    accent:['many businesses.','एक टीम।','ek team.'],
    intro:['Switch between client workspaces, give teammates the right access and share reports for each business.',
      'हर क्लाइंट के लिए अलग जगह रखें। टीम को ज़रूरी अनुमति दें और हर व्यवसाय की रिपोर्ट बाँटें।',
      'Client workspaces switch karein, team ko sahi access dein aur har business ki report share karein.'],
    action:['Set up my team','टीम बनाएँ','Team banayein'],
    steps:[
      [Building2,['Your first client','पहला क्लाइंट','Pehla client'],['Meera Ceramics · Jaipur showroom','मीरा सेरामिक्स · जयपुर शोरूम','Meera Ceramics · Jaipur showroom']],
      [UsersRound,['Team access','टीम की अनुमति','Team access'],['Choose who can manage the account and who can only view reports.','चुनें कौन काम संभाल सकता है और कौन सिर्फ़ रिपोर्ट देख सकता है।','Chunein kaun manage karega aur kaun sirf reports dekhega.']],
      [Check,['Review before sharing','भेजने से पहले जाँचें','Share se pehle check karein'],['Check the client and the reporting period before you share results.','रिपोर्ट साझा करने से पहले क्लाइंट और समयावधि जाँचें।','Report share karne se pehle client aur dates check karein.']],
    ],
  },
}

export default function AdaptiveHome({content,cta,customTitle,customDescription}) {
  const {intent,language}=cta.choice
  const review=cta.enhanced&&publicRollout(import.meta.env.VITE_HUMAN_REVIEW)
  const [look,setLook]=useState(potteryStyles[0])
  const [step,show]=useState(0)
  const translate=lines=>lines[['en','hi','hinglish'].indexOf(language)]
  const change=key=>{cta.choose({intent:key,language});show(0)}
  function watch(){
    const tour=document.getElementById('walkthrough')
    tour.focus({preventScroll:true})
    tour.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  const example=examples[intent]
  const [Icon,label,copy]=example.steps[step]
  const to=cta.link
  const defaultLabel=content.cta&&content.cta!=='Start free trial'?content.cta:translate(example.action)
  return <>
    <div className="gb-start" lang={language==='hi'?'hi':'en'}>
      <div className="gb-opening">
        <div className="gb-copy">
          <div className="gb-entry-tools">
            <div role="group" aria-label="Choose a starting point">
              {Object.entries(examples).map(([key,{icon:Symbol,label}])=>
                <button type="button" aria-pressed={intent===key} key={key} onClick={()=>change(key)}>
                  <Symbol size={17}/>{translate(label)}
                </button>)}
            </div>
            <label><Languages size={17}/><span aria-hidden="true">{{hi:'हिंदी',en:'EN',hinglish:'HI-EN'}[language]}</span><select aria-label="Language" value={language} onChange={e=>cta.choose({intent,language:e.target.value})}>
              <option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option>
            </select></label>
          </div>
          {review?<ReviewHeading key={'heading-'+intent} intent={intent} t={translate} example={example} custom={customTitle&&content.headline}/>:
          <h1 className={customTitle?'gb-custom':''}>{customTitle?content.headline:
            <>{translate(example.heading)}<em>{translate(example.accent)}</em></>}</h1>}
          <p>{customDescription?content.description:translate(example.intro)}</p>
          {cta.enhanced&&!cta.welcome&&intent!=='team'&&publicRollout(import.meta.env.VITE_GROWBHAYA_STUDIO)&&<HomeAgent language={language} t={translate}/>}
          {cta.enhanced&&<FreeTools key={intent} intent={intent} t={translate} cta={cta}/>}
          <div className="gb-buttons">
            <Link className="gb-primary" to={to}>{previewOnly?'Explore demo':cta.trial?defaultLabel:cta.label}<ArrowRight size={19}/></Link>
            {cta.enhanced?<button type="button" className="gb-watch-button" onClick={watch}>
              <CirclePlay size={18}/>{translate(['Watch demo','डेमो देखें','Demo dekhein'])}
            </button>:previewOnly?<Link className="gb-example-link"  to="/solutions">Solutions <ArrowUpRight size={17}/></Link>:
              <Link className="gb-example-link" to="/demo"><CirclePlay size={19}/>{translate(['See a demo','डेमो देखें','Demo dekhein'])}</Link>}
          </div>
          {cta.trial&&!previewOnly&&<div className="gb-trial"><Check size={15}/>{translate(['Free trial','मुफ़्त ट्रायल','Free trial'])}<Check size={15}/>{translate(['No card required','कार्ड नहीं चाहिए','Card nahi chahiye'])}</div>}
        </div>
        <div className="gb-scene" data-intent={intent} aria-label="Sample business walkthrough" role="group">
          {intent!=='local'&&<span>{translate(['Example','उदाहरण','Example'])} · Meera Ceramics</span>}
          <SampleWorkspace intent={intent} translate={translate} look={look}/>
          <article>
            {cta.enhanced&&<div className="gb-direct" role="group" aria-label={translate(['Example actions','उदाहरण','Example actions'])}>
              {example.steps.map(([Symbol,name],i)=><button type="button" key={i} onClick={()=>show(i)} aria-pressed={step===i}>
                <Symbol size={16}/>{translate(name)}
              </button>)}
            </div>}
            <div aria-live="polite" key={intent+step}>
              {!cta.enhanced&&<b><Icon size={18}/>{translate(label)}</b>}
              {step===1&&intent==='local'?<div className="gb-design-options" role="group" aria-label={translate(['Sample design','डिज़ाइन','Design'])}>
                {potteryStyles.map(style=><button key={style.theme} data-palette={style.theme}
                  type="button" aria-pressed={style.theme===look.theme} onClick={()=>setLook(style)}>
                  <i/>{style.theme}
                </button>)}
              </div>:<p>{translate(copy)}</p>}
            </div>
            {!cta.enhanced&&<footer>
              <span>{step+1} / 3</span>
              <button aria-label={translate(['Previous example step','पिछला चरण','Pichhla step'])} disabled={!step}
                onClick={()=>show(step-1)}><ChevronLeft size={18}/></button>
              <button onClick={()=>show((step+1)%3)}>{translate(step===2?['Replay','फिर देखें','Phir dekhein']:step===0&&intent==='local'?['Try designs','डिज़ाइन देखें','Design dekhein']:['Next','आगे','Aage'])}<ChevronRight size={17}/></button>
            </footer>}
          </article>
          {review?<ReviewLink t={translate}/>:cta.enhanced&&<ModelRibbon key={intent} intent={intent} t={translate}/>}
        </div>
      </div>
    </div>
    {review&&<HumanReview t={translate} {...{intent,change,language}}/>}
    {cta.enhanced&&<Walkthrough t={translate} {...{intent,change,language,review}}/>}
    <div className="gb-sample">
      <p><Sparkles size={16}/>{translate(['Interactive demo · Sample data','डेमो · उदाहरण के आँकड़े','Demo · Sample data'])}</p>
      <h2>{translate(intent==='web'?['Where do customers find you?','ग्राहक आपको कहाँ खोजते हैं?','Customers aapko kahaan dhoondte hain?']:
        intent==='team'?['See which leads need attention','किस ग्राहक को जवाब देना है?','Kis customer ko jawaab dena hai?']:
        ['A day at Meera Ceramics','मीरा सेरामिक्स में एक दिन','Meera Ceramics mein ek din'])}</h2>
      <BusinessPreview key={intent} initial={intent==='web'?'AI visibility':intent==='team'?'Leads':'Overview'}/>
    </div>
  </>
}
