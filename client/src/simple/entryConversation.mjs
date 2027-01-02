const lines={
  choose:['Which language do you prefer?','आप किस भाषा में बात करना चाहेंगे?','Aap kis language mein baat karna chahenge?'],
  hello:['Let’s get started','चलिए शुरू करें','Chaliye shuru karein'],
  first:['First, confirm your mobile by SMS. Then we’ll verify your email.','पहले एसएमएस से मोबाइल की पुष्टि करें। फिर ईमेल जाँचेंगे।','Pehle SMS se mobile confirm karein. Phir email verify karenge.'],
  member:['Email verified. Confirm your mobile by SMS to finish.','ईमेल की पुष्टि हो गई। अब एसएमएस से मोबाइल की पुष्टि करें।','Email verify ho gaya. Ab SMS se mobile confirm karein.'],
  finish:['Mobile verified. Choose Google or enter your details to verify your email.','मोबाइल की पुष्टि हो गई। अब ईमेल जाँचने के लिए Google चुनें या अपनी जानकारी भरें।','Mobile verify ho gaya. Ab email ke liye Google chunein ya apni details bharein.'],
  askEmail:['Which email should we verify?','कोड किस ईमेल पर भेजें?','OTP kis email par bhejein?'],
  askPassword:['Choose a password','एक पासवर्ड रखें','Ek password chunein'],
  nextCode:['We’ll email you a code when you create your account.','खाता बनाते ही हम आपको ईमेल पर कोड भेजेंगे।','Account banate hi hum aapko email par OTP bhejenge.'],
  both:['We’ll check your email and mobile with separate codes.','ईमेल और मोबाइल पर अलग-अलग कोड आएँगे।','Email aur mobile par alag OTP aayenge.'],
  expired:['Your mobile check expired. Please verify again.','मोबाइल जाँच का समय खत्म हो गया। दोबारा जाँच करें।','Mobile verification expire ho gaya. Dobara verify karein.'],
  delivery:['SMS unavailable. Please try again later.','अभी एसएमएस नहीं भेज पाए। थोड़ी देर बाद फिर कोशिश करें।','Abhi SMS nahi bhej paaye. Thodi der baad try karein.'],
  back:['Back','पीछे जाएँ','Peechhe jaayein'],
  forward:['Continue','आगे बढ़ें','Aage badhein'],
  exit:['Sign out','लॉग आउट करें','Sign out karein'],
  language:['Language','भाषा','Bhasha'],
  guide:['Signup assistant','खाता बनाने में मदद','Signup mein madad'],
  welcome:['What would you like to do?','आप क्या करना चाहते हैं?','Aap kya karna chahte hain?'],
  local:['New business, local shop or wholesale','नया काम, दुकान या थोक का व्यापार','Naya business, dukaan ya wholesale'],
  localNote:['Get a website with a mobile number','मोबाइल नंबर से वेबसाइट बनवाएँ','Mobile number se website banwayein'],
  smsPending:['Mobile OTP is temporarily unavailable. You can preview your website for free.','अभी मोबाइल पर ओटीपी नहीं भेज सकते। वेबसाइट का मुफ़्त नमूना देख सकते हैं।','Abhi mobile OTP available nahi hai. Website ka free preview dekh sakte hain.'],
  emailInstead:['Continue with email','ईमेल से आगे बढ़ें','Email se aage badhein'],
  mobileTitle:['Mobile OTP','मोबाइल ओटीपी','Mobile OTP'],
  previewNote:['See your website idea without an account','बिना खाता बनाए वेबसाइट का नमूना देखें','Bina account ke website ka preview dekhein'],
  decideLater:['I’ll decide later','अभी तय नहीं है','Abhi tay nahi hai'],
  guest:['Free website preview','वेबसाइट का मुफ़्त नमूना','Free website preview'],
  styles:['Which design do you like?','आपको कौन सा डिज़ाइन पसंद है?','Kaunsa design pasand hai?'],
  preview:['Private preview','निजी नमूना','Private preview'],
  previewButton:['Choose a design','डिज़ाइन चुनें','Design chunein'],
  beforeAccount:['No account needed. Three quick answers stay in this tab.','खाता ज़रूरी नहीं है। तीन छोटे जवाब इसी टैब में रहेंगे।','Account zaroori nahi hai. Teen chhote jawaab isi tab mein rahenge.'],
  keep:['Continue to registration','खाता बनाने के लिए आगे बढ़ें','Account banane ke liye aage badhein'],
  keepNote:['Review this preview in this tab before saving. It stays here for 30 minutes after signup.','सेव करने से पहले इसी टैब में नमूना जाँचें। खाता बनने के बाद यह 30 मिनट तक रहेगा।','Save karne se pehle isi tab mein preview check karein. Signup ke baad ye 30 minute tak rahega.'],
  changeShop:['Edit shop details','दुकान की जानकारी बदलें','Dukaan ki details badlein'],
  revise:['Back to preview','नमूने पर वापस जाएँ','Preview par wapas jaayein'],
  web:['Grow my website','वेबसाइट से और ग्राहक पाना','Apni website grow karni hai'],
  webNote:['Search, AI mentions and enquiries','खोज, एआई में ज़िक्र और पूछताछ','Search, AI mentions aur enquiries'],
  team:['Manage clients or branches','कई क्लाइंट या शाखाएँ संभालना','Clients ya branches sambhalni hain'],
  teamNote:['Team access and reports','टीम की अनुमति और रिपोर्ट','Team access aur reports'],
  say:['Speak your answer','बोलकर जवाब दें','Bolkar jawab dein'],
  stop:['Stop listening','सुनना बंद करें','Sunna band karein'],
  permission:['Your browser may send speech to its speech provider. Say only what you need. Never say your number, OTP or ID. Continue?',
    'आपका ब्राउज़र आवाज़ पहचानने के लिए उसे बाहर भेज सकता है। सिर्फ़ अपना काम बताएँ। नंबर, ओटीपी या पहचान की जानकारी न बोलें। आगे बढ़ें?',
    'Browser aapki awaaz speech service ko bhej sakta hai. Sirf apna kaam batayein. Number, OTP ya ID na bolein. Aage badhein?'],
  heard:['Please confirm the highlighted choice.','कृपया चुने गए विकल्प की पुष्टि करें।','Selected option confirm karein.'],
  noMic:['Please tap a choice or try speaking again.','कोई विकल्प चुनें या फिर से बोलें।','Option chunein ya dobara bolein.'],
  switch:['Change my answer','जवाब बदलें','Jawab badlein'],
  phone:['What’s your mobile number?','आपका मोबाइल नंबर क्या है?','Aapka mobile number kya hai?'],
  hint:['No email or password needed. We’ll send a one-time code.','ईमेल या पासवर्ड ज़रूरी नहीं है। हम आपके नंबर पर एक कोड भेजेंगे।','Email ya password nahi chahiye. Hum ek OTP bhejenge.'],
  number:['10-digit mobile number','10 अंकों का मोबाइल नंबर','10 digit ka mobile number'],
  send:['Send me a code','मुझे कोड भेजें','Mujhe OTP bhejein'],
  verify:['Enter the code','कोड डालें','OTP daalein'],
  sent:['Sent to the number ending in','इस नंबर के आखिरी अंक हैं','Is number ke aakhri digits hain'],
  otp:['Six-digit code','6 अंकों का कोड','6 digit ka OTP'],
  expire:['Valid for 5 minutes. Never share it.','5 मिनट तक मान्य है। किसी को न बताएँ।','5 minute ke liye valid hai. Kisi ko na batayein.'],
  next:['Verify and continue','जाँच करके आगे बढ़ें','Verify karke aage badhein'],
  edit:['Change number','नंबर बदलें','Number badlein'],
  retry:['Resend code','दोबारा कोड भेजें','OTP dobara bhejein'],
  wait:['Please wait…','कृपया रुकें…','Ek pal…'],
  unavailable:['Mobile sign-in is unavailable right now. Try again later or use email.','अभी मोबाइल से लॉग इन नहीं हो पा रहा है। बाद में कोशिश करें या ईमेल चुनें।','Abhi mobile login available nahi hai. Baad mein try karein ya email chunein.'],
  incorrect:['Check your latest code or request a new one.','नया कोड जाँचें या फिर से मँगाएँ।','Latest OTP check karein ya naya mangwayein.'],
  invalid:['Enter a valid Indian mobile number.','भारत का सही मोबाइल नंबर डालें।','Sahi Indian mobile number daalein.'],
  limit:['Too many attempts. Please wait before trying again.','कई बार कोशिश हो चुकी है। थोड़ी देर बाद फिर कोशिश करें।','Kaafi attempts ho gaye. Thodi der baad try karein.'],
  missing:['No shop account yet. Choose sign up.','अभी दुकान का खाता नहीं है। नया खाता बनाएँ।','Abhi dukaan ka account nahi hai. Signup chunein.'],
  alternative:['Use email or Google','ईमेल या Google चुनें','Email ya Google chunein'],
  signIn:['Use a mobile number','मोबाइल नंबर से लॉग इन करें','Mobile se login karein'],
  sandbox:['Test only • No SMS is sent','सिर्फ़ परीक्षण • असली एसएमएस नहीं जाएगा','Sirf test • Asli SMS nahi jayega'],
  storeWants:['What would you like in your store?','अपनी दुकान में क्या दिखाना चाहते हैं?','Store mein kya dikhana chahte hain?'],
  creditHint:['One credit for three AI designs. Manual edits are free.','एक क्रेडिट में तीन AI डिज़ाइन। खुद बदलाव मुफ़्त हैं।','Ek credit mein teen AI designs. Khud edit karna free hai.'],
  wants:['What would you like on your website?','आप अपनी वेबसाइट पर क्या दिखाना चाहते हैं?','Aap apni website par kya dikhana chahte hain?'],
  items:['Products & services','सामान और सेवाएँ','Products aur services'],
  gallery:['Photos','तस्वीरें','Photos'],
  booking:['Appointments','अपॉइंटमेंट','Booking'],
  orders:['Orders','ऑर्डर','Orders'],
  plan:['Your choices guide your draft. Some features depend on your plan.','इनसे आपका मसौदा बनेगा। कुछ सुविधाएँ आपके प्लान पर निर्भर हैं।','Inse aapka draft banega. Kuch features plan par depend karte hain.'],
  hold:['Your draft stays private. Hosting requires verified Udyam (MSME), Aadhaar and GST, then your approval. Do not send documents in chat.',
    'आपका मसौदा निजी रहेगा। वेबसाइट चालू करने से पहले उद्यम (एमएसएमई), आधार और जीएसटी की जाँच और आपकी मंज़ूरी ज़रूरी है। चैट में दस्तावेज़ न भेजें।',
    'Draft private rahega. Hosting se pehle Udyam (MSME), Aadhaar aur GST verification aur aapki approval zaroori hai. Chat mein documents na bhejein.'],
}
export function conversation(language){
  const i={hi:1,hinglish:2}[language]||0
  return Object.fromEntries(Object.entries(lines).map(([k,row])=>[k,row[i]]))
}

export const siteChoices=['items','gallery','booking','orders']
export const digits=value=>value.replace(/[०-९]/g,d=>String(d.charCodeAt(0)-2406))
export function spokenIntent(value) {
  if(typeof value!=='string'||value.length>140||/[\p{N}@]/u.test(value))return null
  const order=value.trim().toLowerCase().replace(/[।.,!]+$/u,'')
  if(/^(?:first|pehla|पहला)(?: option| विकल्प)?$/u.test(order))return 'local'
  if(/^(?:second|dusra|doosra|दूसरा)(?: option| विकल्प)?$/u.test(order))return 'web'
  if(/^(?:third|teesra|tisra|तीसरा)(?: option| विकल्प)?$/u.test(order))return 'team'
  const team=/\b(?:clients?|branches|team|agenc(?:y|ies))\b|क्लाइंट|एजेंसी|शाखा|टीम/iu.test(value)
  const start=/new business|no website|without a website|naya (business|kaam)|website nahi|वेबसाइट नहीं|नया (काम|बिज़नेस|व्यवसाय)/iu.test(value)
  const web=!start&&/(?:grow|existing|already|seo|traffic|बढ़ा|और ग्राहक|पहले से|badh|pehle se|my website|website hai|वेबसाइट है)/iu.test(value)
  const shop=start||/\b(?:shop|store|retail|wholesalers?|wholesale|whole sale|duka+n|dookan|duk[aā]n|kirana|thok|local|supplier|distributor|dukandaar)\b|website bana|दुकान|स्टोर|वेबसाइट बन|किराना|थोक|होलसेल|होल सेल|विक्रेता/iu.test(value)
  if(team&&(web||shop))return null
  if(team)return 'team'
  if(web&&shop&&!/website|seo|वेबसाइट|साइट/iu.test(value))return null
  if(web)return 'web'
  return shop?'local':null
}
