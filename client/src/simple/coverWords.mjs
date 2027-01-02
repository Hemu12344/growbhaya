const words={
 add:['Try my photo','अपनी फ़ोटो लगाएँ','Apni photo lagayein'],
 intro:['Use a photo of your work or shop. No IDs or documents.','अपने काम या दुकान की फ़ोटो चुनें। पहचान पत्र या दस्तावेज़ न लगाएँ।','Kaam ya dukaan ki photo chunein. ID ya document mat lagayein.'],
 ready:['Only on this device until you save the draft. Reloading clears this photo.','ड्राफ़्ट सहेजने तक फ़ोटो इसी डिवाइस पर रहेगी। पेज दोबारा लोड करने पर हट जाएगी।','Draft save karne tak photo isi device par rahegi. Reload karne par hat jayegi.'],
 pick:['Tap what you want to keep in the centre.','जो बीच में चाहिए उस पर उँगली रखें।','Jo beech mein chahiye us par tap karein.'],
 apply:['Use this part','यही हिस्सा रखें','Ye hissa rakhein'],
 preview:['Your cover','कवर की झलक','Cover preview'],
 move:['Move the frame with the arrow keys','तीर वाले बटन से फ़्रेम खिसकाएँ','Arrow keys se frame khiskayein'],
 replace:['Change photo','फ़ोटो बदलें','Photo badlein'],
 remove:['Remove','हटाएँ','Hatayein'],
 reset:['Reset','पहले जैसा','Pehle jaisa'],
 cancel:['Cancel','रद्द करें','Cancel'],
 loading:['Preparing photo…','फ़ोटो तैयार हो रही है…','Photo taiyar ho rahi hai…'],
 error:['Try a still JPG, PNG or WebP up to 6 MB and 13.5 MP.','6 MB और 13.5 MP तक की JPG, PNG या WebP फ़ोटो चुनें।','6 MB aur 13.5 MP tak ki JPG, PNG ya WebP photo chunein.'],
 zoom:['Zoom','बड़ा करें','Zoom'],
 approve:['Save this photo and page as a private draft? Nothing will be published.','यह फ़ोटो और पेज निजी ड्राफ़्ट में सहेजें? अभी कुछ भी सार्वजनिक नहीं होगा।','Photo aur page private draft mein save karein? Abhi kuch public nahi hoga.'],
}
export function coverWords(language){
 const i=language==='hi'?1:language==='hinglish'?2:0
 return Object.fromEntries(Object.entries(words).map(([k,row])=>[k,row[i]]))
}
