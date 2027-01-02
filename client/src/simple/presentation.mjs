import {trades} from './tradeDirections.mjs'
import {sections,isStore} from './pageComposition.mjs'

export const fields={
 design:['Modern','Editorial','Elegant'],
 tone:['sand','pine','spice','lake','night','violet','bloom'],
 intent:['browse','estimate','visit','dates','bulk','consult','portfolio'],
 first:['Services','About','Gallery','FAQ','Booking','Reviews'],
 grid:['list','tiles','feature'],
 frame:['soft','arch','round','cut']
}
export const storeFields={
 art:['craft','food','retail','beauty','care','fashion','fitness','learn','service','other',...Object.keys(trades)],
 cover:['showcase','monogram','statement'],spacing:['airy','compact']}
export const validInvitation=value=>typeof value==='string'&&value.trim().length>=2&&value.length<=40&&
 /^[\p{L}\p{M} '?&’–-]+$/u.test(value)&&/\p{L}/u.test(value)&&
 !/(?:password|passcode|otp\b|aadha{0,2}r|आधार|ओटीपी|पासवर्ड|api[ _-]?key)/iu.test(value)
export const validPresentation=p=>Boolean(p&&Object.keys(p).every(key=>Object.hasOwn(fields,key)||key==='invitation'||(Object.hasOwn(storeFields,key)&&storeFields[key].includes(p[key])))&&
 (p.invitation===undefined||validInvitation(p.invitation))&&
 Object.entries(fields).every(([key,list])=>list.includes(p[key])))
export const validSet=rows=>Array.isArray(rows)&&rows.length===3&&rows.every(validPresentation)&&
 new Set(rows.map(r=>r.grid)).size===3&&new Set(rows.map(r=>r.design)).size===3

// An offline starting point uses desired customer actions, not an industry
// whitelist. The owner can correct any choice. No booking or sale is enabled.
const indicators=[
 ['bulk',/wholesale|supplier|bulk|thok|थोक|सप्ला/i],
 // "different", "updates" and "किराना" are not requests for rental dates.
 ['dates',/\b(?:rent(?:als?|ing|ed|s)?|availability|dates?|kira(?:y[ae]|e))\b|किरा(?:य|ए)|तारीख/i],
 ['visit',/\b(?:appointments?|bookings?|visit(?:s|ing)?|milna)\b|मिलना|मुलाकात|बुकिंग/i],
 ['estimate',/\b(?:estimates?|quotations?|repair(?:s|ing)?|quotes?|custom(?:i[sz](?:e[ds]?|ation|ing))?|surveys?|marammat)\b|मरम्मत|सर्वे|खर्च/i],
 ['portfolio',/portfolio|gallery|design|artist|photo|kaam dikha|डिज़ाइन|फोटो|डिजाइन/i],
 ['browse',/products?|sell|order|becht|bikri|बेच|सामान|बिक्री/i]
]
export function localChoices(work,channel){
 const seed=Array.from(work.normalize('NFC')).reduce((a,c)=>(a*31+c.codePointAt(0))>>>0,17)
 const intent=indicators.find(([,r])=>r.test(work))?.[0]||(channel==='store'?'browse':'consult')
 const lead={bulk:'FAQ',dates:'Booking',visit:'Booking',portfolio:'Gallery',consult:'About'}[intent]||'Services'
 const pos={portfolio:2,dates:1,visit:1,consult:1}[intent]||0
 return [0,1,2].map(i=>({intent,first:i===0?lead:i===1&&lead!=='About'?'About':'Services',
   design:fields.design[(pos+i)%3],grid:fields.grid[(pos+i)%3],frame:fields.frame[(seed+i)%4],
   tone:fields.tone[(seed+i*3)%7]}))
}
export const themeFor=tone=>({pine:'Forest',sand:'Forest',spice:'Plum',bloom:'Plum',violet:'Plum'}[tone]||'Ocean')
const scenes={Modern:'spread',Editorial:'poster',Elegant:'showroom'}
const fonts={Modern:'clean',Editorial:'book',Elegant:'display'}
export const sceneFor=p=>scenes[p.design]

// Apply only presentation changes. Preserve uploaded assets, catalogues,
// explicit copy, privacy decisions and paid capabilities. Legacy stores
// without a section order must not surface their hidden sections.
export function dress(profile,p,access){
 if(!validPresentation(p))return profile
 const next={...profile,presentation:p,studioDesign:p.design,theme:themeFor(p.tone),
  layout:{Modern:'Classic',Elegant:'Studio',Editorial:'Consultancy'}[p.design]}
 if(!profile.website?.enabled)return next
 const c=next.website={...profile.website,design:p.design}
 if(!isStore(next)||c.sectionOrder||c.hiddenSections){
  c.sectionOrder=[p.first,...(c.sectionOrder||sections).filter(k=>k!==p.first)]
 }
 if(access){
  const fit=(key,value)=>access[key].includes(value)?value:access[key][0]
  c.visual={...c.visual,scene:fit('scene',sceneFor(p)),tone:fit('tone',p.tone),
   frame:fit('frame',p.frame),font:fit('font',fonts[p.design]),
   motion:fit('motion',c.visual?.motion),focus:fit('focus',c.visual?.focus)}
 }
 return next
}
const words={
 art:['Artwork','चित्र','Artwork'],
 cover:['Store header','दुकान का हेडर','Store header'],
 showcase:['With artwork','चित्र के साथ','Artwork ke saath'],
 monogram:['Initial','पहला अक्षर','Pehla akshar'],
 statement:['Large type','बड़े अक्षर','Bade akshar'],
 spacing:['Item spacing','सामान के बीच दूरी','Items ki spacing'],
 airy:['Spacious','खुला','Khula'],
 compact:['Compact','पास-पास','Paas paas'],
 close:['Close designer','डिज़ाइन बंद करें','Designer band karein'],
 storeAi:['Design my store with AI','AI से दुकान डिज़ाइन करें','AI se store design karein'],
 storeHint:['Try “highlight my collection in warm colours”','जैसे “मेरे कलेक्शन को सुनहरे रंग में दिखाएँ”','Jaise “meri collection ko warm colours mein dikhao”'],
 products:['Product names','सामान के नाम','Items ke naam'],
 manualPick:['Choose a starter design','शुरुआती डिज़ाइन चुनें','Starter design chunein'],
 retry:['Settings changed. Refresh to check the available models.','सेटिंग बदली है। उपलब्ध मॉडल देखने के लिए पेज रीफ़्रेश करें।','Settings badli hain. Models dekhne ke liye refresh karein.'],
 title:['Design for your business','आपके काम के लिए डिज़ाइन','Aapke kaam ke liye design'],
 invitation:['Enquiry button','पूछताछ का बटन','Enquiry button'],
 invalid:['Use words only, up to 40 characters.','सिर्फ़ शब्द लिखें, ४० अक्षर तक।','Sirf words likhein, 40 characters tak.'],
 current:['Current design','मौजूदा डिज़ाइन','Abhi ka design'],
 listen:['Speak a change or choice','बदलाव या पसंद बोलें','Badlav ya pasand bolein'],
 edit:['Describe a change','बदलाव बताएँ','Badlav bataayein'],
 hint:['Try “warm colours, show my work first”','जैसे “पहले मेरा काम दिखाएँ, हल्के रंग रखें”','Jaise “pehle mera kaam dikhao, soft colours rakho”'],
 ai:['Get AI designs','AI से डिज़ाइन पाएँ','AI se design paayein'],
 pending:['Creating three options…','तीन डिज़ाइन बन रहे हैं…','Teen designs ban rahe hain…'],
 cost:['1 credit','1 क्रेडिट','1 credit'],
 notice:['Share the business description, language, channel, layout settings and this request with','काम का विवरण, भाषा, माध्यम, डिज़ाइन और यह अनुरोध भेजें','Kaam, language, channel, design aur yeh request bhejein'],
 privacy:['Leave out personal details. This only creates previews.','निजी जानकारी न डालें। सिर्फ़ झलक बनेगी।','Personal details na dein. Sirf preview banega.'],
 manual:['Starter designs · Edit any choice','शुरुआती डिज़ाइन · कोई भी बदलें','Shuruaati designs · Badal bhi sakte hain'],
 unavailable:['AI is unavailable. You can still choose and edit a design.','AI उपलब्ध नहीं है। आप खुद डिज़ाइन चुन और बदल सकते हैं।','AI available nahi hai. Design khud chun kar badal sakte hain.'],
 failed:['No new designs. Your current preview is safe.','नए डिज़ाइन नहीं मिले। पुरानी झलक सुरक्षित है।','Naye designs nahi mile. Purana preview safe hai.'],
 limit:['Credit limit or recent request. Try later or edit by hand.','क्रेडिट सीमा या हाल का अनुरोध। बाद में कोशिश करें या खुद बदलें।','Credit limit ya recent request. Baad mein try karein ya khud badlein.'],
 choose:['Use this design','इसे चुनें','Yeh chunein'],
 controls:['Change the layout','डिज़ाइन बदलें','Design badlein'],
 intent:['What should customers do?','ग्राहक क्या करें?','Customer kya karein?'],
 browse:['Ask about products','सामान पूछें','Samaan poochein'],
 estimate:['Request an estimate','खर्च पूछें','Kharcha poochein'],
 visit:['Request a visit','मिलने का समय पूछें','Milne ka time poochein'],
 dates:['Check dates','तारीख़ पूछें','Tareekh poochein'],
 bulk:['Ask for bulk rates','थोक भाव पूछें','Thok ka rate poochein'],
 consult:['Discuss a need','अपनी ज़रूरत बताएँ','Zaroorat bataayein'],
 portfolio:['Discuss a project','काम पर चर्चा करें','Project par baat karein'],
 list:['List','सूची','List'],tiles:['Cards','कार्ड','Cards'],feature:['Spotlight','खास पेशकश','Khaas peshkash'],
 first:['Show first when available','उपलब्ध हो तो पहले दिखाएँ','Available ho to pehle dikhayein'],
 Services:['Offerings','पेशकश','Peshkash'],About:['About','परिचय','Parichay'],Gallery:['Gallery','फ़ोटो','Photos'],
 FAQ:['Questions','सवाल','Sawaal'],Booking:['Visit requests','मिलने का अनुरोध','Visit requests'],Reviews:['Reviews','राय','Reviews'],
 grid:['Item layout','सूची का रूप','List ka layout'],tone:['Colour','रंग','Rang'],frame:['Frame','आकार','Shape'],
 sand:['Sand','रेतीला','Sand'],pine:['Pine','हरा','Hara'],spice:['Amber','केसरिया','Kesariya'],lake:['Lake','नीला','Neela'],
 bloom:['Rose','गुलाबी','Gulabi'],violet:['Violet','बैंगनी','Baingani'],night:['Night','गहरा','Gehra'],
 soft:['Soft','हल्का गोल','Soft'],arch:['Arch','मेहराब','Mehraab'],round:['Round','गोल','Gol'],cut:['Angled','तिरछा','Tirchha'],
 applied:['Design preview updated. Review before saving.','झलक बदली। सहेजने से पहले जाँचें।','Preview badla. Save karne se pehle dekhein.'],
 undo:['Undo design','बदलाव हटाएँ','Badlav hatayein'],
 review:['Review the design and button text before saving.','सहेजने से पहले डिज़ाइन और बटन के शब्द जाँचें।','Save se pehle design aur button ke words check karein.'],
}
export function designLabels(lang){
 const index=lang==='hi'?1:lang==='hinglish'?2:0
 return Object.fromEntries(Object.entries(words).map(([key,values])=>[key,values[index]]))
}
