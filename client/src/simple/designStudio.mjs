export const providerName=id=>({gemini:'Gemini',openai:'OpenAI',claude:'Claude',perplexity:'Perplexity'})[id]
export function sourceNames(votes,index){
  return votes.filter(v=>v.picks[0]===index).map(v=>providerName(v.provider))
}
export function withRhythm(profile,advice,blend){
  if(!advice||blend===null)return profile
  const next={...profile}
  if(blend)next.studioRhythm=advice.blend
  else delete next.studioRhythm
  return next
}
export function rhythmStyle(tokens){
  if(!tokens)return undefined
  const step=value=>Number.isInteger(value)&&value>=1&&value<=5?value:3
  return {
    '--ds-scale':(step(tokens.scale)-3)*0.52+'cqw',
    '--ds-air':(step(tokens.space)*4+6)+'px',
    '--ds-curve':[3,8,14,22,60][step(tokens.curve)-1]+'px',
  }
}
const words={
  heading:['Find your storefront','अपनी दुकान का डिज़ाइन चुनें','Apni dukaan ka design chunein'],
  models:['AI models','AI मॉडल','AI models'],
  modelsOne:['AI model','AI मॉडल','AI model'],
  costs:['Setup credits','सेटअप क्रेडिट','Setup credits'],
  ask:['Compare designs','डिज़ाइन की तुलना करें','Designs compare karein'],
  thinking:['Reviewing designs…','डिज़ाइन देख रहे हैं…','Designs dekh rahe hain…'],
  consent:['Share category, goal, style and layout choices only with','केवल श्रेणी, लक्ष्य और डिज़ाइन के विकल्प इनके साथ साझा करें','Sirf category, goal aur design choices inke saath share karein'],
  preview:['Your name, photos and catalogue stay private.','नाम, फ़ोटो और सूची निजी रहेंगे।','Naam, photos aur list private rahenge.'],
  manual:['AI is unavailable. You can still choose a design below.','अभी AI उपलब्ध नहीं है। नीचे डिज़ाइन चुन सकते हैं।','Abhi AI available nahi hai. Neeche design chunein.'],
  basic:['Upgrade to Growth for Premium with 2 models, or Max for Luxury with 4.','Growth पर Premium में 2 और Max पर Luxury में 4 मॉडल तक पाएँ।','Growth par Premium mein 2 ya Max par Luxury mein 4 models tak paayein.'],
  premium:['Upgrade to Max for Luxury with up to 4 models.','Max पर Luxury में 4 मॉडल तक पाएँ।','Max par Luxury mein 4 models tak paayein.'],
  short:['Available now','अभी उपलब्ध','Abhi available'],
  unavailable:['No usable suggestion from','इनसे सुझाव नहीं मिला','Inse suggestion nahi mila'],
  credits:['Only usable suggestions cost a credit each.','हर सही सुझाव का एक क्रेडिट लगेगा।','Har valid suggestion ka ek credit lagega.'],
  low:['Too few credits. Choose any design manually.','क्रेडिट कम हैं। ख़ुद डिज़ाइन चुन सकते हैं।','Credits kam hain. Khud design chun sakte hain.'],
  best:['Best match','सबसे अच्छा मेल','Best match'],
  choice:['Choose your favourite below.','नीचे अपना पसंदीदा डिज़ाइन चुनें।','Neeche apna favourite design chunein.'],
  selected:['Your design, refined','आपका निखरा डिज़ाइन','Aapka refined design'],
  original:['Your original design','आपका मूल डिज़ाइन','Aapka original design'],
  keep:['Original','मूल डिज़ाइन','Original'],
  blend:['Refined','निखरा डिज़ाइन','Refined'],
  reason:['Your layout and colours stay. The heading size, spacing and button corners use the middle values from the suggestions.','रंग और लेआउट आपके हैं। शीर्षक का आकार, खाली जगह और बटन के कोने सुझावों के बीच के मान से तय हुए।','Rang aur layout aapke hain. Heading size, spacing aur button corners ke liye suggestions ki beech ki values li hain.'],
  one:['See the suggested heading size, spacing and button shape on your design.','अपने डिज़ाइन पर सुझाया शीर्षक, खाली जगह और बटन देखें।','Apne design par suggested heading size, spacing aur buttons dekhein.'],
  test:['Try it as a customer','ग्राहक बनकर देखें','Customer bankar dekhein'],
  reset:['Start again','फिर से देखें','Phir se dekhein'],
  demo:['Preview only. Nothing will be sent or charged.','सिर्फ़ झलक। कुछ भेजा नहीं जाएगा और पैसे नहीं लगेंगे।','Sirf preview hai. Kuch send nahi hoga aur paise nahi lagenge.'],
  pick:['Choose an item','सामान या सेवा चुनें','Item ya service chunein'],
  order:['Review order','ऑर्डर देखें','Order dekhein'],
  enquiry:['Review enquiry','पूछताछ देखें','Enquiry dekhein'],
  add:['Add to basket','टोकरी में डालें','Basket mein daalein'],
  askFor:['Ask about this','इसके बारे में पूछें','Iske baare mein poochhein'],
  endOrder:['The shop would review this order and confirm availability.','दुकानदार ऑर्डर देखकर उपलब्धता बताएगा।','Dukandaar order dekh kar availability confirm karega.'],
  endEnquiry:['The shop would receive this enquiry for follow-up.','दुकानदार को यह पूछताछ मिलेगी।','Dukandaar ko follow-up ke liye yeh enquiry milegi.'],
  back:['Back','वापस','Wapas'],
}
export function designWords(language){
  const i=language==='hi'?1:language==='hinglish'?2:0
  return Object.fromEntries(Object.entries(words).map(([k,v])=>[k,v[i]]))
}
