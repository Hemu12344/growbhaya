import {Link} from 'react-router-dom'
import {ArrowUpRight,CalendarDays,MessagesSquare,NotebookPen,PackageOpen,ShoppingBag,Sparkles,Store,Globe2} from 'lucide-react'
import {businessLink} from '../experienceTools.mjs'
import {languageCopy} from '../desks/useDesk'
import {workFamily,workMark} from './firstWebsite.mjs'
import {ShopArt} from './StudioCover'
import {designLabels} from './presentation.mjs'
import {visualVars} from './businessStudio.mjs'
import {deskActions} from './merchantHome.mjs'
import './ownerDesk.css'

// The home screen links into the existing scoped editors. It never saves
// suggestions, activates commerce or publishes something on the owner's behalf.
export default function OwnerDesk({name,language,business,home,canSee,offer}){
 const t=languageCopy(language),d=designLabels(language)
 const {channel,style}=home.design
 const store=channel==='store'
 const rows={
   editor:[Sparkles,t('Change the design','डिज़ाइन बदलें','Design badlein'),
    t('Describe a change or edit it yourself','बोलकर या खुद बदलाव करें','Bolkar ya khud badlav karein')],
   market:[Store,t('Review your list','अपनी सूची जाँचें','Apni list dekhein'),
    t('Check items and prices','सामान और दाम जाँचें','Items aur daam dekhein')],
   website:[Globe2,t('Check your website','वेबसाइट जाँचें','Website dekhein'),
    t('See what customers will see','ग्राहक को क्या दिखेगा','Customer ko kya dikhega')],
   appointments:[CalendarDays,t('Appointments','मिलने का समय','Appointments'),
    t('Review booking requests','समय के अनुरोध जाँचें','Booking requests dekhein')],
   catalogue:[NotebookPen,t('Update your services','सेवाएँ बदलें','Services badlein'),
    t('Add by voice or photo','बोलकर या फ़ोटो से जोड़ें','Bolkar ya photo se jodein')],
   products:[PackageOpen,t('Manage products','प्रोडक्ट सँभालें','Products sambhalein'),
    t('Check pricing and stock','दाम और स्टॉक जाँचें','Daam aur stock dekhein')],
   orders:[ShoppingBag,t('Orders','ऑर्डर','Orders'),
    t('Review and fulfil orders','ऑर्डर जाँचें और पूरा करें','Orders check karein')],
   customers:[MessagesSquare,t('Customer enquiries','ग्राहकों की पूछताछ','Customer enquiries'),
    t('Follow up with customers','ग्राहकों से बात करें','Customers se baat karein')]
 }
 const actions=deskActions(home,canSee)
 if(!actions.length)return null
 return <section className="od-desk" aria-label={t('Your workspace','आपका काम','Aapka kaam')}>
    <div className="od-sample" style={visualVars(style)} data-style={style.design}>
      <div><small>{store?t('Store design','दुकान का डिज़ाइन','Dukaan ka design'):
         t('Website design','वेबसाइट का डिज़ाइन','Website design')}</small>
       <strong>{name}</strong>
       <p dir="auto">{offer}</p>
       <span>{style.invitation||d[style.intent]}</span>
      </div>
      <ShopArt detailed kind={workFamily(offer)} mark={workMark(offer)} style={style.design}/>
    </div>
    <nav aria-label={t('Suggested actions','अगले काम','Agle kaam')}>
     {actions.map(([id,page,tool])=>{
       const [Icon,title,description]=rows[id]
       return <Link key={id} to={businessLink(page,business,tool)+(id==='editor'?'&design=1':'')}>
        <Icon size={22}/><span><b>{title}</b><small>{description}</small></span><ArrowUpRight size={17}/>
       </Link>
     })}
    </nav>
 </section>
}
