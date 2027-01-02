import {Check} from 'lucide-react'
import {validLayout} from './siteDirections.mjs'
import './layouts.css'

const words={
 title:['Choose a layout','लेआउट चुनें','Layout chunein'],
 keep:['Keep my layout','मेरा लेआउट रखें','Mera layout rakhein'],
 tip:['Only enabled sections with content will appear.','सिर्फ़ चालू सेक्शन जिनमें जानकारी है, दिखेंगे।','Sirf chalu sections jismein content hai, dikhenge.'],
 photo:['Photo idea','फ़ोटो सुझाव','Photo idea'],
 portrait:['Portrait','पोर्ट्रेट','Portrait'],workspace:['Your workspace','काम की जगह','Kaam ki jagah'],
 landscape:['Wide view','बाहर का दृश्य','Wide view'],detail:['Close-up','क्लोज़-अप','Close-up'],process:['Work in progress','काम करते हुए','Kaam karte waqt'],
 Services:['Offerings','सेवाएँ','Services'],About:['Story','परिचय','Kahani'],FAQ:['FAQs','सवाल','Sawaal'],
 Reviews:['Reviews','राय','Reviews'],Booking:['Booking','बुकिंग','Booking'],Gallery:['Photos','फ़ोटो','Photos']
}
export default function LayoutChoices({layouts,selected,pick,language,headline,disabled,fresh=false}){
 const choices=layouts?.filter(validLayout)||[]
 if(choices.length<2)return null
 const t=k=>words[k][['hi','Hindi'].includes(language)?1:['hinglish','Hinglish'].includes(language)?2:0]
 return <fieldset className="gv-layouts" disabled={disabled}>
  <legend>{t('title')}</legend>
  <div>{choices.map((option,i)=><button type="button" key={i} aria-pressed={selected===option}
   onClick={()=>pick(option)} data-theme={option.theme} data-look={option.design}>
   <span className="gv-mini" aria-hidden="true"><b>{headline}</b><i/><i/><i/></span>
   <strong>{option.design} · {option.theme} {selected===option&&<Check size={15}/>}</strong>
   <small>{option.sectionOrder.map(t).join(' → ')}</small>
   <small>{t('photo')} · {t(option.image)}</small>
  </button>)}</div>
  {!fresh&&<button type="button" aria-pressed={!selected} onClick={()=>pick(null)}>{t('keep')}</button>}
  <small>{t('tip')}</small>
 </fieldset>
}
