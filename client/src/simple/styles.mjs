import {tradeFields} from './tradeDirections.mjs'
// Existing site layouts, ordered by merchant type and the owner's style choice.
// The category never supplies prices, promises or invented merchandise.
const rules=[
  ['craft',/ceramic|clay (?:mugs?|pots?|bowls?|vases?)|pottery|stoneware|terracotta|handicraft|crafts? shop|artisan|मिट्टी के बर्तन|हस्तशिल्प|सिरेमिक|mitti ke bartan|hastshilp/i],
  ['food',/restaurant|dhaba|cafe|कॉफ़ी|कॉफी|कैफ़े|चाय|chai|coffee|café|bakery|pizza|mithai|tiffin|sweet shop|रेस्टोरेंट|बेकरी|ढाबा|मिठाई|खाना/i],
  ['retail',/e[ -]?commerce|online (shop|store)|wholesale|थोक|retail|ई-?कॉमर्स|kirana|grocery|grocer|general store|sabzi|rashan|ration|किराना|राशन|सब्जी/i],
  ['beauty',/salon|parlou?r|spa\b|barber|beauty|makeup|सैलून|ब्यूटी|पार्लर/i],
  ['fashion',/boutique|fashion|cloth|tailor|jewel|saree|कपड़|बुटीक|साड़ी|दर्जी/i],
  ['care',/doctor|clinic|dental|health|wellness|hospital|डॉक्टर|क्लिनिक|दवा/i],
  ['learn',/tutor|coach|school|class|tuition|academy|कोचिंग|स्कूल|ट्यूशन/i],
  ['fitness',/fitness|gym|yoga|जिम|योग/i],
  ['service',/repair|service|electrician|plumb|mechanic|consult|मिस्त्री|मरम्मत|सर्विस/i],
]
export function businessKind(text){
  const matches=rules.filter(([,rx])=>rx.test(text))
  // Prefer the trade itself over a generic sales channel, e.g. online fashion.
  return (matches.find(([kind])=>kind!=='retail')||matches[0])?.[0]||'other'
}
const variants={
  ...tradeFields('look'),
  craft:['Studio','Forest','Elegant','fashion'],
  retail:['Classic','Forest','Modern','grocery'],
  food:['Restaurant','Plum','Editorial','menu'],
  fashion:['Studio','Plum','Elegant','fashion'],
  beauty:['Studio','Ocean','Elegant','fashion'],
  care:['Consultancy','Ocean','Modern','grocery'],
  learn:['Consultancy','Plum','Editorial','grocery'],
  fitness:['Studio','Forest','Modern','grocery'],
  service:['Consultancy','Forest','Editorial','grocery'],
  other:['Classic','Ocean','Editorial','grocery'],
}
export function looks(kind) {
  const [layout,theme,design,shopLayout]=variants[kind]||variants.other
  const colors=[theme,...['Ocean','Plum','Forest'].filter(c=>c!==theme)]
  const designs=[design,...['Modern','Editorial','Elegant'].filter(d=>d!==design)]
  return colors.map((color,i)=>({layout:i===0?layout:i===1?(layout==='Studio'?'Classic':'Studio'):(layout==='Consultancy'?'Classic':'Consultancy'),
    theme:color,design:designs[i],shopLayout}))
}
export function applyLook(profile,look,offer) {
  const {theme,layout,design,shopLayout}=look
  const next={...profile,theme,layout}
  if(profile.website?.enabled)next.website={...profile.website,design,shopLayout}
  if(!profile.catalogue.length && offer){
    const items=offer.split(/[,،;\n]+|\s+(?:aur|और|and)\s+/i).map(x=>x.trim()).filter(Boolean)
    if(items.length<=20&&items.every(i=>i.length<=150))next.catalogue=items
  }
  return next
}

// Only an explicit merchant choice can add a manual store to a private draft.
export function shoppingLooks(kind,enabled) {
  const rows=library(kind,true)
  if(!enabled)return rows
  const primary=rows[0].shopLayout
  const layouts=[primary,...['grocery','menu','fashion'].filter(x=>x!==primary)]
  return rows.map(look=>({...look,shopLayout:layouts[rows.findIndex(r=>r.design===look.design)]}))
}

export function manualStore(profile,enabled,advanced){
  if(!advanced||!profile.website?.enabled||profile.website.commerce?.mode==='online')return profile
  const current=profile.website.commerce
  if(!enabled&&!current||enabled===(current?.mode==='manual'))return profile
  const commerce={supportEmail:'',delivery:'',refund:'',terms:'',privacy:'',...current,mode:enabled?'manual':'enquiry'}
  return {...profile,website:{...profile.website,commerce}}
}

// Copy changes cannot alter pricing, bookings, commerce, stock or testimonials.
export function withCopy(p,draft,advanced) {
  if(!draft||!p.website?.enabled)return p
  const {headline,tagline,cta,aboutTitle,about,services,faq}=draft
  const website={...p.website,headline,tagline,cta,aboutTitle}
  if(advanced&&Array.isArray(services)&&services.length)website.services=services.filter(row=>p.catalogue.includes(row.name))
  if(advanced&&Array.isArray(faq)&&faq.length)website.faq=faq
  return {...p,website,...(advanced&&about?{about}:{})}
}

export function library(kind,premium) {
  const ranked=looks(kind)
  if(!premium)return ranked
  // Every paid design can be combined with every approved palette.
  return [...ranked,...ranked.flatMap(item=>ranked.filter(style=>style.theme!==item.theme)
    .map(style=>({...item,theme:style.theme})))]
}
