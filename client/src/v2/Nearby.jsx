import {useEffect,useState} from 'react'
import api from '../src/services/api'
import {words} from './paths.mjs'
// Provider text stays in this transient chooser. Never copy it into the profile.
export default function Nearby({draft,session}){
 const t=row=>words(draft.language,row)
 const [token,start]=useState(''),[name,edit]=useState(draft.name),[city,area]=useState(draft.city)
 const [point,locate]=useState(null),[results,set]=useState([]),[error,warn]=useState(false),[picked,pick]=useState(false)
 useEffect(()=>{
  if(!token||name.trim().length<2||city.trim().length<2)return
  const ctrl=new AbortController()
  const timer=setTimeout(async()=>{
   try{
    const {data}=await api.post('/experience/nearby',{name,city,token,...(point?{point}:{})},{expectedSession:session,signal:ctrl.signal})
    if(!ctrl.signal.aborted){set(data.items);warn(!data.items.length)}
   }catch{if(!ctrl.signal.aborted)warn(true)}
  },450)
  return()=>{clearTimeout(timer);ctrl.abort()}
 },[token,city,name,point,session])
 function reset(){set([]);warn(false);pick(false)}
 return <div className="gs-proof">
 <p>{t(['Optional Google Maps lookup. Sends the name and city to Google. This does not prove ownership.','वैकल्पिक खोज में नाम और शहर Google को जाते हैं। इससे मालिकाना हक साबित नहीं होता।','Optional lookup mein naam aur city Google ko jaate hain. Ownership alag verify hoti hai.'])}</p>
 {picked?<strong>{t(['Match reviewed','मिलान देखा गया','Match check ho gaya'])}</strong>:!token?<button type="button" onClick={()=>start(crypto.randomUUID())}>{t(['Find on Google Maps','Google Maps पर खोजें','Google Maps par dekhein'])}</button>:<>
 <label>{t(['Shop name','दुकान','Dukaan'])}<input value={name} onChange={e=>{reset();edit(e.target.value)}}/></label>
 <label>{t(['City','शहर','Sheher'])}<input value={city} onChange={e=>{reset();area(e.target.value)}}/></label>
 {navigator.geolocation&&!point&&<button type="button" onClick={()=>navigator.geolocation.getCurrentPosition(({coords})=>{reset();locate({latitude:+coords.latitude.toFixed(2),longitude:+coords.longitude.toFixed(2)})},()=>warn(true),{timeout:6000})}>{t(['Use approximate location for Google suggestions','सुझाव के लिए अनुमानित लोकेशन दें','Google suggestions ke liye approximate location dein'])}</button>}
 {error&&<p role="status">{t(['No suggestions. Use manual details.','खुद जानकारी भरें।','Details khud bharein.'])}</p>}
 {results.map(r=><button type="button" key={r.id} onClick={()=>{reset();pick(true);start('');locate(null)}}>{r.name} · {r.area}</button>)}
 {results.length>0&&<span translate="no">Google Maps</span>}
 <button type="button" onClick={()=>{reset();start('');locate(null)}}>{t(['Use manual details','खुद भरें','Khud bharein'])}</button>
 </>}
 </div>
}
