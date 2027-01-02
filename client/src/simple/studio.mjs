const text={
 cover:['Add a shop photo','दुकान की फ़ोटो लगाएँ','Dukaan ki photo lagayein'],
 remove:['Undo photo','फ़ोटो हटाएँ','Photo hatayein'],
 photoHint:['Use your own business photo. Never upload an ID.','अपनी दुकान की तस्वीर दें। कोई पहचान पत्र न भेजें।','Apni dukaan ki photo dein. ID kabhi upload na karein.'],
 photoError:['Choose JPG, PNG or WebP up to 6 MB.','6 MB तक की JPG, PNG या WebP चुनें।','6 MB tak ki JPG, PNG ya WebP chunein.'],
 speak:['Change by voice','बोलकर बदलें','Bolkar badlein'],
 hint:['Try “green” or “second design”. Tap a design anytime.','“हरा” या “दूसरा डिज़ाइन” बोलें। आप डिज़ाइन पर टैप भी कर सकते हैं।','“Green” ya “doosra design” bolein. Design par tap bhi kar sakte hain.'],
 unclear:['Please choose one colour or design.','एक रंग या डिज़ाइन चुनें।','Ek rang ya design chunein.'],
 changed:['Preview updated','झलक बदल गई','Preview badal gaya'],
 undo:['Undo','वापस करें','Wapas karein'],
 palette:['Colour','रंग','Rang'],
 Forest:['Green','हरा','Hara'],Ocean:['Blue','नीला','Neela'],Plum:['Purple','बैंगनी','Baingani'],
 classic:['Classic','क्लासिक','Classic'],signature:['Signature','सिग्नेचर','Signature'],showcase:['Showcase','शोकेस','Showcase'],
 trial:['A single page with your catalogue','आपकी सूची के साथ एक पेज','Aapki list ke saath ek page'],
 starter:['Nine looks and a multi-page site','नौ डिज़ाइन और कई पेज','Nau designs aur multi-page website'],
 growth:['Multi-page site, gallery, bookings and store tools','कई पेज, गैलरी, बुकिंग और दुकान के टूल','Multi-page site, gallery, booking aur store tools'],
 agency:['Growth tools and a full-width Signature cover','Growth के टूल और बड़ा सिग्नेचर कवर','Growth tools aur bada Signature cover'],
 enterprise:['Signature and an interactive product showcase','सिग्नेचर और सामान का इंटरैक्टिव शोकेस','Signature aur interactive product showcase'],
 items:['Explore our range','हमारी पेशकश','Hamari range'],
 menu:['Our menu','हमारा मेन्यू','Hamara menu'],
 ask:['Enquire now','संपर्क करें','Baat karein'],
 shop:['Visit the store','दुकान देखें','Dukaan dekhein'],
 book:['Book a visit','समय चुनें','Booking karein'],
 more:['View all','सभी देखें','Sab dekhein'],
 contact:['Customers can request a callback here.','यहाँ ग्राहक कॉल के लिए कह सकते हैं।','Yahan customer callback maang sakta hai.'],
 Home:['Home','मुख्य पेज','Home'],Services:['Services','सेवाएँ','Services'],About:['About','परिचय','Hamare baare mein'],
 Contact:['Contact','संपर्क','Sampark'],Gallery:['Gallery','तस्वीरें','Photos'],Book:['Book','बुकिंग','Booking'],
 Shop:['Shop','दुकान','Dukaan'],Orders:['Orders','ऑर्डर','Orders'],Account:['Account','खाता','Account'],
 Cart:['Cart','कार्ट','Cart'],'Track order':['Track order','ऑर्डर देखें','Order dekhein'],
}
export function studioText(language){
 const i=language==='hi'?1:language==='hinglish'?2:0
 return Object.fromEntries(Object.entries(text).map(([key,values])=>[key,values[i]]))
}
const palettes=[
 ['Forest',/\b(green|forest|hara|hari)\b|हरा|हरी|ग्रीन/u],
 ['Ocean',/\b(blue|ocean|neela|nila)\b|नीला|नीली|ब्लू/u],
 ['Plum',/\b(purple|plum|baingani|violet)\b|बैंगनी|पर्पल/u],
]
const ranks=[/\b(first|pehla|pahla|one|1)\b|पहला|पहली|(?<![\p{L}\p{M}])एक(?![\p{L}\p{M}])|१/u,/\b(second|doosra|dusra|two|2)\b|दूसरा|दूसरी|^दो(?:$|\s)|२/u,/\b(third|teesra|tisra|three|3)\b|तीसरा|तीसरी|तीन|३/u,/\b(fourth|chautha|choutha|four|4)\b|चौथा|चौथी|चार|४/u,/\b(fifth|paanchva|five|5)\b|पाँचवाँ|पाँच|५/u]
// Resolve reversible presentation commands only. No voice instruction can
// publish, grant permission, choose a plan, change inventory or call billing.
export function spokenDesign(words,looks,visible,selected){
 const input=words.normalize('NFKC').toLowerCase()
 if(/\b(no|not|don't|mat|nahi|nahin|publish|delete|pay|save)\b|नहीं|मत|पेमेंट|सेव|पब्लिश/u.test(input))return null
 const colors=palettes.filter(([,rule])=>rule.test(input))
 const positions=ranks.flatMap((rule,index)=>rule.test(input)?[index]:[])
 const styles=[['Modern',/\bmodern\b|मॉडर्न/u],['Elegant',/\belegant\b|एलिगेंट/u],['Editorial',/\beditorial\b|एडिटोरियल/u]].filter(([,rule])=>rule.test(input))
 if(colors.length+positions.length+styles.length!==1)return null
 if(positions.length)return visible[positions[0]]??null
 const matches=looks.map((look,index)=>({look,index})).filter(({look})=>colors.length?look.theme===colors[0][0]:look.design===styles[0][0])
 return (matches.find(({look})=>colors.length?look.design===looks[selected]?.design:look.theme===looks[selected]?.theme)||matches[0])?.index??null
}
export function studioProfile(p,studio,language,finish,choices){
 if(!studio)return p
 const next={...p,studioLanguage:['en','hi','hinglish'].includes(language)?language:'en'}
 if(studio.plan!=='trial'&&!next.website){
   const advanced=studio.plan!=='starter'
   next.website={enabled:true,design:'Editorial',headline:'',tagline:'',cta:'',aboutTitle:'',
     gallery:advanced&&!!choices?.includes('gallery'),booking:advanced&&!!choices?.includes('booking'),services:[],faq:[]}
 }
 if(next.website?.enabled){
   next.website={...next.website}
   delete next.website.finish
   if(finish!=='classic'&&studio.finishes.includes(finish))next.website.finish=finish
 }
 return next
}
