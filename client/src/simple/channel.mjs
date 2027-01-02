// Accept one unambiguous destination. A speech result is never approval to
// publish a site, pay a supplier, connect a domain or create a business.
export function spokenChannel(text,uncertain=false){
 if(uncertain||typeof text!=='string'||text.length>80)return null
 const words=text.normalize('NFC').toLowerCase().replace(/[.,!?।]/gu,' ').trim().split(/\s+/u)
 const picks=new Set()
 for(const word of words){
  if(['store','shop','dukan','dukaan','स्टोर','दुकान'].includes(word))picks.add('store')
  else if(['website','site','वेबसाइट','साइट'].includes(word))picks.add('website')
  else if(!['only','a','my','own','i','want','please','just','online','sirf','apni','meri','mujhe','ka','chahiye','banana','banao','kholna','hai','बस','चाहिए','खोलना','अपनी','मेरी','मुझे','सिर्फ','सिर्फ़','बनाना','बनाओ','है','ऑनलाइन'].includes(word))return null
 }
 return picks.size===1?[...picks][0]:null
}

export function firstStep({work,channelChoice,channel,look,name,city}){
 if(!work)return 'work'
 if(channelChoice&&!['store','website'].includes(channel))return 'channel'
 if(!(channelChoice&&channel==='store')&&!look)return 'design'
 return !name?'name':!city?'city':'review'
}
