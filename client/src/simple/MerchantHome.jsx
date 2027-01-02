import OwnerDesk from './OwnerDesk'
import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,ArrowUpRight,ChartNoAxesCombined,Camera,ChevronDown,Copy,Globe2,MessageCircle,
  MessagesSquare,PackagePlus,QrCode,RefreshCw,ShoppingBag,ShoppingBasket,Sparkles,Star,Store,TrendingUp} from 'lucide-react'
import {languageCopy} from '../desks/useDesk'
import {publicOrigin} from '../publicOrigin.mjs'
import {businessLink} from '../experienceTools.mjs'
import {shopAction,shopLinks} from './merchantHome.mjs'
import {marketText} from './marketText.mjs'
import {labels} from './copy.mjs'
import ShopResults from './ShopResults'
import './merchantHome.css'

const icons={market:Store,website:Globe2,viewWebsite:Globe2,customers:MessagesSquare,orders:ShoppingBag,products:PackagePlus,
  reach:ChartNoAxesCombined,addList:Camera,grow:TrendingUp,post:Sparkles,reviews:Star}
function Storefront(){
  return <svg className="mc-illustration" aria-hidden="true" viewBox="0 0 200 165" fill="none">
    <circle cx="101" cy="84" r="74" fill="#f7db91" opacity=".17"/>
    <path d="M8 148H189" stroke="#c3f3ce" strokeWidth="2"/>
    <path d="M37 49h130v98H37z" fill="#ffefd1"/>
    <rect x="49" y="78" width="49" height="56" rx="2" fill="#306864"/>
    <path d="M54 86h37M54 118H92" stroke="#9bc6af" strokeWidth="2"/>
    <rect x="109" y="79" width="45" height="68" rx="2" fill="#1c504a"/>
    <rect x="115" y="85" width="33" height="40" rx="1" fill="#91c4b6"/>
    <path d="m51 24-26 30h153l-25-30Z" fill="#f29369"/>
    {[0,1,2,3,4,5,6].map(i=><g key={i}>
      <path d={'M'+(51+i*14.55)+' 24h14.6L'+(25+(i+1)*21.85)+' 54h-22Z'} fill={i%2?'#fff0d2':'#da693e'}/>
      <path d={'M'+(25+i*21.85)+' 54h22v6a11 11 0 0 1-22 0Z'} fill={i%2?'#ffdbab':'#ae472f'}/>
    </g>)}
    <path d="M16 126q-9-40 7-8q11-48 12-27q2 13-6 24q28-18 9 11Z" fill="#bce8a6"/>
    <path d="M11 121h34l-5 26H16z" fill="#ff9968"/>
    <circle cx="118" cy="132" r="3" fill="#efc785"/>
    <path d="M67 101h15l4 14H63Z" fill="#ffd577"/>
    <path d="M70 105v-4a4.5 4.5 0 0 1 9 0v4" stroke="#f5cb74" strokeWidth="2"/>
  </svg>
}

export default function MerchantHome({name,business,language,canSee,offer,home,summary,refresh}){
  const [notice,say]=useState('')
  const t=languageCopy(language),m=marketText(language),l={...labels(language),market:m.title}
  const c=home.catalogue
  const action=shopAction(home,canSee)
  const links=shopLinks(home,canSee)
  const destination=([key,page,tool])=>businessLink(key==='reach'?'reach':page,business,tool)
  const open=key=>destination(links.find(row=>row[0]===key))
  const work={
    returns:[t('Return requests','वापसी के अनुरोध','Return requests'),'orders',l.orders],
    orders:[t('Orders to confirm','ऑर्डर की पुष्टि बाकी','Orders confirm karein'),'orders',l.orders],
    enquiries:[t('New enquiries','नई पूछताछ','Nayi enquiries'),'customers',l.customers],
    outOfStock:[t('Items out of stock','सामान खत्म','Stock khatam'),'products',t('Update stock','स्टॉक बदलें','Stock update karein')],
    stock:[t('Add your first product','पहला प्रोडक्ट जोड़ें','Pehla product jodein'),'products',l.products],
    resumeSite:[t('Your website is saved','आपकी वेबसाइट सहेजी गई है','Website save hai'),'viewWebsite',t('Review draft','ड्राफ़्ट देखें','Draft dekhein')],
    liveSite:[t('Your website is live','आपकी वेबसाइट चालू है','Website live hai'),'viewWebsite',l.viewWebsite],
    buildSite:[t('Design your website','अपनी वेबसाइट बनाएँ','Apni website banayein'),'website',l.website],
    new:home.startWith==='store'?[t('Set up your store','अपनी दुकान तैयार करें','Dukaan taiyaar karo'),'market',
      c.suggestedCount?t('Review products and prices','सामान और दाम जाँचें','Samaan aur daam check karo'):
      t('Add a product or service','सामान या सेवा जोड़ें','Product ya service jodo')]:[t('Open your store','अपनी दुकान खोलें','Apni dukaan kholein'),'market',t('Check my catalogue','मेरी सूची देखें','Meri list dekhein')],
    draft:[t('Your list is private','सूची अभी निजी है','List abhi private hai'),'market',m.preview],
    over:[t('Check your item limit','सामान की सीमा जाँचें','Items ki limit check karein'),'market',m.items],
    changes:[t('Review your changes','बदलाव जाँचें','Changes check karein'),'market',m.preview],
    shared:[m.online,'market',t('Manage my store','दुकान सँभालें','Dukaan sambhalein')],
  }
  const item=work[action]
  const desk=Boolean(home.design&&offer&&canSee('presence'))
  const urgent=['orders','returns','outOfStock','enquiries','stock','over','changes'].includes(action)
  const tools=['addList','post','grow','reviews']
  if(desk&&home.design.channel==='website'&&c.status==='new')tools.push('market')
  if(desk&&!home.store)tools.push('orders','products')
  const url=c.slug&&canSee('presence')?publicOrigin(location.origin)+'/store/'+c.slug:null
  async function copy(){
    try{await navigator.clipboard.writeText(url);say(m.copied)}catch{say(url)}
  }
  function link(row){
    const key=row[0],Icon=icons[key]
    return <Link key={key} to={destination(row)}>
      <span><Icon size={20}/></span><b>{l[key]}</b><ArrowUpRight size={15}/>
    </Link>
  }
  return <section className="gs-today mc-home" data-commerce={home.commerce} lang={language==='hi'?'hi':'en'}>
    <header><div><small><Store size={15}/>{home.plan&&home.plan+' · '}{desk&&home.design.channel==='website'?t('My website','मेरी वेबसाइट','Meri website'):t('Shop counter','मेरी दुकान','Meri dukaan')}</small><h1>{name}</h1></div>
      <button type="button" aria-label={l.refresh} onClick={refresh}><RefreshCw size={18}/></button></header>
    {(!desk||urgent||url)&&<section className="mc-grid">
      {item&&<article className="mc-hero">
        <Storefront/>
        <small><Sparkles size={15}/>{l.priority}</small>
        <h2>{typeof home[action]==='number'?home[action]+' · ':''}{item[0]}</h2>
        <p>{action==='stock'?t('Set a price and stock before accepting orders.','ऑर्डर लेने से पहले दाम और स्टॉक तय करें।','Order se pehle daam aur stock set karein.'):
          action==='resumeSite'?t('Continue from your private draft.','निजी ड्राफ़्ट से आगे बढ़ें।','Private draft se aage badhein.'):
          action==='liveSite'?t('Review the customer experience before changing anything.','बदलाव से पहले ग्राहक की तरह देखें।','Badlaav se pehle customer ki tarah dekhein.'):
          action==='buildSite'?t('Use your saved business details.','अपनी सहेजी जानकारी से शुरू करें।','Saved details se shuru karein.'):
          action==='shared'?t('Anyone with your link can browse and ask about an item.','लिंक से ग्राहक सामान देख और सवाल पूछ सकते हैं।','Link se customer samaan dekh aur sawaal pooch sakte hain.'):
          action==='changes'?t('Customers still see the last approved list.','ग्राहक अभी पिछली मंज़ूर सूची देखते हैं।','Customer ko abhi pichhli approved list dikhti hai.'):
          action==='over'?c.limit+' '+m.items:action==='new'||action==='draft'?m.summary:
          action==='outOfStock'?t('Check quantities before accepting orders.','ऑर्डर लेने से पहले मात्रा जाँचें।','Order lene se pehle quantity check karein.'):
          action==='enquiries'?t('Contact the customer and agree on the next step.','ग्राहक से बात करके अगला कदम तय करें।','Customer se baat karke agla step tay karein.'):
          t('Open and review before confirming.','पुष्टि से पहले खोलकर जाँचें।','Confirm karne se pehle check karein.')}</p>
        <Link to={open(item[1])+(action==='enquiries'?'&filter=New':'')}>{item[2]}<ArrowRight size={17}/></Link>
      </article>}
      {canSee('presence')&&home.commerce&&home.store&&c.status==='new'?<article className="mc-store">
        <div><ShoppingBag size={19}/><b>{l.products}</b><small data-live={home.site==='live'}>{home.site==='live'?m.online:l.privateSite}</small></div>
        <strong>{home.activeItems} <span>{t('active items','सक्रिय आइटम','active items')}</span></strong>
        <p>{home.outOfStock} · {work.outOfStock[0]}</p>
        <Link className="mc-text" to={open('products')}>{work.outOfStock[2]}<ArrowUpRight size={14}/></Link>
      </article>:canSee('presence')&&<article className="mc-store">
        <div><ShoppingBasket size={19}/><b>{t('Catalogue','सामान की सूची','Samaan ki list')}</b>
          <small data-live={Boolean(url)}>{url?t('Open','खुली है','Open'):t('Private','निजी','Private')}</small></div>
        <strong>{url?c.liveCount:c.draftCount||c.suggestedCount} / {c.limit} <span>{m.items}</span></strong>
        {url?<><div className="mc-share">
          <a target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(url)}>
            <MessageCircle size={16}/>WhatsApp</a>
          <button type="button" aria-label={t('Copy store link','दुकान का लिंक कॉपी करें','Store link copy karein')} onClick={copy}><Copy size={17}/></button>
          <Link to={open('market')} aria-label={t('Store QR','दुकान का QR','Dukaan ka QR')}><QrCode size={18}/></Link>
        </div><a className="mc-text" target="_blank" rel="noreferrer" href={url}>{m.preview}<ArrowUpRight size={14}/></a>
        {notice&&<small role="status">{notice}</small>}</>:<>
          <p>{t('Approve the list to get a link and QR code.','लिंक और QR पाने के लिए सूची मंज़ूर करें।','Link aur QR ke liye list approve karein.')}</p>
          <Link className="mc-text" to={open('market')}>{m.items}<ArrowRight size={14}/></Link></>}
      </article>}
    </section>}
    {desk&&<OwnerDesk {...{name,business,language,canSee,home,offer}}/>}
    <h2>{t('Daily work','आज के काम','Aaj ke kaam')}</h2>
    <nav className="mc-actions" aria-label={l.today}>{links.filter(([id])=>!tools.includes(id)).map(link)}</nav>
    <ShopResults website={desk&&home.design.channel==='website'} summary={summary} language={language} tracking={c.tracking}/>
    <details><summary>{l.restTools}<ChevronDown size={16}/></summary>
      <nav className="mc-actions" aria-label={l.restTools}>{links.filter(([id])=>tools.includes(id)).map(link)}</nav>
    </details>
  </section>
}
