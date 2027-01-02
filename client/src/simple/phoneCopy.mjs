const text={
  first:['Verify your mobile on WhatsApp. Then confirm your email.','पहले WhatsApp से मोबाइल की पुष्टि करें। फिर ईमेल जाँचें।','Pehle WhatsApp par mobile verify karein. Phir email confirm karein.'],
  member:['Email verified. Confirm your mobile on WhatsApp.','ईमेल की पुष्टि हो गई। अब WhatsApp पर मोबाइल जाँचें।','Email verify ho gaya. Ab WhatsApp se mobile confirm karein.'],
  send:['Get code on WhatsApp','WhatsApp पर कोड पाएँ','WhatsApp par OTP lein'],
  help:['Use the suggested code or paste it from WhatsApp. All six digits will verify automatically.','सुझाया गया कोड चुनें या WhatsApp से पेस्ट करें। 6 अंक आते ही जाँच होगी।','Suggested OTP chunein ya WhatsApp se paste karein. 6 digits aate hi verify hoga.'],
  later:['You can also start with Google or email. Mobile verification is still required.','आप Google या ईमेल से भी शुरू कर सकते हैं। मोबाइल की पुष्टि ज़रूरी है।','Google ya email se bhi shuru kar sakte hain. Mobile verify karna zaroori hai.'],
  failed:['WhatsApp is unavailable. Check the number or try again later.','WhatsApp उपलब्ध नहीं है। नंबर जाँचें या बाद में कोशिश करें।','WhatsApp abhi available nahi hai. Number check karein ya baad mein try karein.'],
  other:['Use SMS instead','SMS से कोड लें','SMS se OTP lein'],
  back:['Use WhatsApp','WhatsApp इस्तेमाल करें','WhatsApp use karein'],
  alt:['Password or SMS','पासवर्ड या SMS','Password ya SMS'],
  pass:['Use password','पासवर्ड इस्तेमाल करें','Password use karein'],
  phone:['Use mobile number','मोबाइल नंबर इस्तेमाल करें','Mobile number use karein'],
  prompted:['Enter your mobile number to receive a WhatsApp code.','WhatsApp कोड पाने के लिए मोबाइल नंबर डालें।','WhatsApp OTP ke liye mobile number daalein.'],
}
export function phoneCopy(language){
  const index=language==='hi'?1:language==='hinglish'?2:0
  return Object.fromEntries(Object.entries(text).map(([key,words])=>[key,words[index]]))
}
