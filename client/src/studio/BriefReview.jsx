import {reviewSite} from './briefReview.mjs'
import {sectionNames} from './site.mjs'
const labels={
 images:['Review the sample imagery.','नमूना तस्वीरें जाँचें।','Sample photos check karein.'],
 contact:['Add a contact section and a working email.','संपर्क और ईमेल जोड़ें।','Contact section aur email jodein.'],
 duplicate:['Tell a different story in About.','परिचय में कुछ और बताएँ।','About mein kuch aur batayein.'],
 answers:['Fill in each question and answer.','सभी सवाल और जवाब भरें।','Har sawaal ka jawaab bharein.'],
 portfolio:['Show your work first','पहले अपना काम दिखाएँ','Pehle apna kaam dikhayein'],
 menu:['Lead with the menu or catalogue','पहले मेन्यू या सूची दिखाएँ','Menu ya catalogue pehle dikhayein'],
 services:['Lead with your services','पहले अपनी सेवाएँ दिखाएँ','Services pehle dikhayein']
}
export default function BriefReview({site,t,edit,choose}){
 const {order,focus,change,missing}=reviewSite(site)
 const names=sectionNames(site.lang)
 return <section>
  <h3>{t(['Before sharing','शेयर करने से पहले','Share karne se pehle'])}</h3>
  {missing.map(k=><p key={k}>{t(labels[k])}</p>)}
  <button type="button" className="gbsx-light" onClick={()=>choose('text')}>{t(['Edit content','सामग्री बदलें','Content badlein'])}</button>
  {change&&<><p>{t(labels[focus])}</p><p>{order.map(k=>names[k]).join(' → ')}</p>
   <button type="button" className="gbsx-light" onClick={()=>edit({order})}>{t(['Try this order','यह क्रम आज़माएँ','Ye order dekhein'])}</button></>}
 </section>
}
