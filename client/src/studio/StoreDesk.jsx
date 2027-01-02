import {Link} from 'react-router-dom'
import {ArrowLeft,ArrowUpRight,Box,ClipboardList,Globe2,LockKeyhole,Percent,Settings,Users,Sparkles} from 'lucide-react'
import {Picker} from './Access'
import {useAccess} from './useAccess'
import {workspaceURL} from './workspace.mjs'
import {studioLink} from './entry.mjs'

export default function StoreDesk({home,t,language,browse,task}){
 const access=useAccess(true)
 const {page,pick,workspace}=access
 const orders=page?.websiteTier==='advanced'
 const options=[
  ['overview',ClipboardList,['Today’s overview','आज की स्थिति','Aaj ka overview']],
  ['products',Box,['Products & inventory','प्रोडक्ट और स्टॉक','Products aur stock']],
  ['orders',ClipboardList,['Orders, payments & returns','ऑर्डर, भुगतान और रिटर्न','Orders, payments aur returns']],
  ['offers',Percent,['Discounts & delivery','छूट और डिलीवरी','Discounts aur delivery']]
 ]
 return <main className="gf-store-start">
  <div className="gf-final gf-manage">
   <Link to={home}><ArrowLeft size={17}/>Growbhaya</Link>
   <h1>{t(['Manage your store','अपनी दुकान सँभालें','Dukaan manage karein'])}</h1>
   <Picker {...{t,access}}/>
   {page&&<>
    <small>{workspace.plan} · {orders?t(['Store tools enabled','दुकान के टूल उपलब्ध','Store tools active']):t(['Growth or higher for selling','बिक्री के लिए Growth या ऊपर','Selling ke liye Growth ya higher'])}</small>
    <div className="gf-controls">
     {workspace.simpleSetup?.storeDesign?.options?.length>0&&access.business?.localOffer&&access.business.entryChannel!=='website'&&
      <Link to={workspaceURL(pick,'market')+'&design=1'}><Sparkles size={19}/>{t(['Design my store with AI','AI से दुकान डिज़ाइन करें','AI se store design karein'])}<ArrowUpRight size={17}/></Link>}
     {workspace.simpleSetup?.market&&access.business?.localOffer&&access.user.workspaceRole==='owner'&&<Link to={workspaceURL(pick,'market')}><Box size={19}/>{t(['My catalogue','मेरी सूची','Mera catalogue'])}<ArrowUpRight size={17}/></Link>}
     {options.map(([id,Icon,title])=><Link key={id} data-suggest={task===id} to={orders?workspaceURL(pick,id):'/dashboard/subscription'}>
      <Icon size={19}/>{t(title)}{orders?<ArrowUpRight size={17}/>:<LockKeyhole size={17}/>}</Link>)}
     <Link to={workspaceURL(pick,'setup')}><Settings size={19}/>{t(['Edit storefront & settings','डिज़ाइन और सेटिंग','Design aur settings'])}<ArrowUpRight size={17}/></Link>
     <Link to={'/dashboard/leads?business='+pick}><Users size={19}/>{t(['Customer enquiries','ग्राहक के सवाल','Customer enquiries'])}<ArrowUpRight size={17}/></Link>
    </div>
    <details className="gf-upsell">
     <summary><Globe2 size={16}/>{t(['Add a website','वेबसाइट जोड़ें','Website bhi banayein'])}</summary>
     <p>{t(['Tell your brand story and help people find your products through search.',
      'अपनी कहानी बताएँ और खोज के ज़रिए ग्राहक को प्रोडक्ट तक लाएँ।','Apni kahani batayein aur search se customers ko products tak laayein.'])}</p>
     <Link to={studioLink(language,true)}>{t(['Explore in Studio','स्टूडियो में देखें','Studio mein dekhein'])} ↗</Link>
    </details>
   </>}
   <button onClick={browse}>{t(['Try a new design','नया डिज़ाइन देखें','Naya design dekhein'])}<ArrowUpRight size={16}/></button>
  </div>
 </main>
}
