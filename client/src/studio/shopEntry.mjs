import {publicLabel,privateInput} from '../landing/freeTools.mjs'
import {validChoice} from '../simple/startChoice.mjs'
import {sensitive} from '../simple/entryDraft.mjs'

// Keep the actual brief out of the URL and browser history. A single-use,
// in-memory handoff is valid only for the immediately requested registration.
let pending=null
export function profileFor({name,city,offer,language,category,theme}){
 const style={Avenue:'Modern',Muse:'Editorial',Pulse:'Elegant'}
 if(!Object.hasOwn(style,theme)||!validChoice('local',language))return null
 if(![name,city,offer,category].every(s=>typeof s==='string'&&s.trim()&&!privateInput(s)&&!sensitive(s)))return null
 if(!publicLabel(name)||!publicLabel(city)||offer.length>180||category.length>180)return null
 return {step:'review',name:publicLabel(name),city:publicLabel(city),offer:offer.trim(),category,language,preferredDesign:style[theme],siteChoices:['items','orders']}
}
export function prepareRegistration(info){
 const draft=profileFor(info)
 if(!draft)return null
 const key=crypto.randomUUID()
 pending={key,draft:{...draft,channel:'store'}}
 return key
}
export function shopForRegistration(key,language){
 return key&&pending?.key===key&&pending.draft.language===language?pending.draft:null
}
export function forgetRegistration(){pending=null}

export function storeRequest(input){
 if(/\b(?:no store|no shop|only (?:a )?website|website only|without (?:a )?(?:store|shop)|store nahi|shop nahi)\b|दुकान नहीं/i.test(input))return false
 return /^(?:.+?\s*:\s*)?(?:i sell|we sell|selling)\b|\b(?:online store|online shop|ecommerce|e-commerce|store|shop|dukaan|dukan|bechta|bechti|bechna)\b|दुकान|स्टोर|बेचता|बेचती|बेचना/iu.test(input)
}
export function storeFields(input){
 if(typeof input!=='string'||privateInput(input)||sensitive(input))return null
 const text=input.trim()
 const parts=text.split(/\s*\|\s*/u)
 if(parts.length===3){
  const [name,city,offer]=parts
  return publicLabel(name)&&publicLabel(city)&&offer.length<=180&&/\p{L}/u.test(offer)?{name,city,offer}:null
 }
 // Parse facts only. Never turn a generated suggestion into a price.
 const match=text.match(/^(?:(.+?)\s*:\s*)?(?:i sell|we sell|selling|(?:.*?\b)?(?:shop|store) for)\s+(.+?)\s+in\s+([^,.!?]+)[.!]?$/i)
 if(match&&publicLabel(match[3])&&match[2].length<=180)return {name:publicLabel(match[1]||''),city:match[3],offer:match[2]}
 const local=text.match(/^(?:(.+?)\s*:\s*)?(.{2,60}?)\s+(?:me|mein|mai|में)\s+(.{2,160}?)\s+(?:(?:ki|ka|की|का)\s+(?:dukaan|dukan|shop|store|दुकान|स्टोर)|(?:online\s+)?(?:bechta|bechti|bechna|बेचता|बेचती|बेचना))(?=\s|$|[.!।])/iu)
 if(local&&publicLabel(local[2]))return {name:publicLabel(local[1]||''),city:local[2],offer:local[3]}
 const india=text.match(/^(.{2,60}?)\s+(?:me|mein|mai|में)\s+(.{2,160}?)\s+(?:ki|ka|की|का)\s+(?:dukaan|dukan|shop|store|दुकान|स्टोर)/iu)
 return india&&publicLabel(india[1])?{name:'',city:india[1],offer:india[2]}:null
}
let request=''
export function sendStoreRequest(input){request=input}
export function peekStoreRequest(){return request}
export function clearStoreRequest(){request=''}

export function tuneShop(draft,text,language){
 if(!text||text.length>180||privateInput(text)||sensitive(text))return null
 const words=options=>options[language==='hi'?1:language==='hinglish'?2:0]
 const tone=[['night',/dark|black|kaala|काला|डार्क/i],['lake',/blue|neela|नीला/i],['pine',/green|hara|हरा/i],['sand',/warm|beige|cream|गर्म/i],['bloom',/pink|gulabi|गुलाबी/i],['white',/white|safed|सफेद/i]]
 const grid=[['tiles',/tiles|grid|ग्रिड/i],['list',/list|सूची|लिस्ट/i],['feature',/feature|large|bada|बड़ा/i]]
 const next={}
 for(const piece of text.split(/\s*;\s*/)){
  const line=piece.trim()
  const label=line.match(/^(headline|title|शीर्षक)\s*[:=]\s*(.+)$/iu)
  if(label){
   if(!publicLabel(label[2]))return null
   next.headline=publicLabel(label[2]);continue
  }
  if(/^(?:new intro|new headline|nayi headline|नया शीर्षक)$/iu.test(line)){
   const first=draft.items[0]?.title.trim()
   const intro=words(['Discover ','देखें · ','Dekhein · '])
   next.headline=publicLabel(intro+first)||publicLabel(draft.name)
   next.action=words(['Ask about options','विकल्प पूछें','Options poochein'])
   continue
  }
  const change=line.match(/^(.+?)\s*(?:=|:|₹)\s*₹?\s*([0-9]{1,7})$/u)
  if(change){
   const names=draft.items.filter(i=>i.title.trim().toLowerCase()===change[1].trim().toLowerCase())
   if(names.length!==1)return null
   next.items=(next.items||draft.items).map((v,i)=>draft.items[i]===names[0]?{...v,price:change[2]}:v)
   continue
  }
  if(/\d|price|charge|payment|discount|order|publish|delete|remove|हट|कीमत/iu.test(line))return null
  const colors=tone.filter(([,re])=>re.test(line))
  const modes=grid.filter(([,re])=>re.test(line))
  if((!colors.length&&!modes.length)||colors.length>1||modes.length>1)return null
  if(colors.length)next.tone=colors[0][0]
  if(modes.length)next.grid=modes[0][0]
 }
 if(!Object.keys(next).some(k=>JSON.stringify(next[k])!==JSON.stringify(draft[k])))return null
 return next
}
