import {useEffect,useState,useRef} from 'react'
import {Clock3,MapPin,Navigation} from 'lucide-react'
import api from './src/services/api'
import './deliveryUpdate.css'

const time=value=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(value))
const coarse=n=>Math.round(n*100)/100
// Only while this page is visible. Do not retain a trail on the phone.
// A closed tab may lose the withdrawal request. Each refresh expires in 90s.
function AreaSharing({path,order,session,stop}){
  const [message,say]=useState('Waiting for location permission…')
  const cancel=useRef(null)
  const finish=useRef(stop)
  useEffect(()=>{finish.current=stop},[stop])
  useEffect(()=>{
    const start=Date.now()
    let mounted=true,ended=false,sending=false,version=order.deliveryVersion||0,sent=false,next,deadline
    const current=()=>session&&session===localStorage.getItem('rankai_token')
    const url=path+'/orders/'+order._id+'/delivery-update'
    async function end(reason){
      if(ended)return
      ended=true
      clearTimeout(next);clearTimeout(deadline)
      document.removeEventListener('visibilitychange',hide)
      window.removeEventListener('pagehide',cancel.current)
      if(sent&&!sending&&current()){
        try{
          await api.post(url,{action:'remove',approved:true,version},{expectedSession:session})
          reason='Area sharing stopped. The last update was withdrawn.'
        }catch{reason='Sharing stopped. The last update expires within 90 seconds.'}
      }
      if(mounted)finish.current(reason)
    }
    function hide(){if(document.hidden)end('Sharing stopped while hidden. The last update expires within 90 seconds.')}
    function eligible(){
      if(ended)return false
      if(document.hidden||Date.now()-start>=600000||!current()){
        end('Sharing stopped. The last update expires within 90 seconds.')
        return false
      }
      return true
    }
    function locate(){
      if(!eligible())return
      navigator.geolocation.getCurrentPosition(async({coords})=>{
        if(!eligible())return
        const area={lat:coarse(coords.latitude),lng:coarse(coords.longitude)}
        sending=true
        try{
          const r=await api.post(url,{action:'refresh',version,approved:true,area},{expectedSession:session})
          version=r.data.data.version
          sent=true
          sending=false
          if(!eligible())return
          say('Last area sent at '+time(new Date())+'. Keep this screen open.')
          next=setTimeout(locate,35000)
        }catch{
          end('Unable to refresh. Sharing stopped. The last update expires within 90 seconds.')
        }
      },()=>end('Could not read location. Sharing stopped.'),{enableHighAccuracy:false,maximumAge:0,timeout:12000})
    }
    cancel.current=()=>end('Sharing stopped. Any last update expires within 90 seconds.')
    document.addEventListener('visibilitychange',hide)
    window.addEventListener('pagehide',cancel.current)
    deadline=setTimeout(cancel.current,600000)
    locate()
    return ()=>{
      mounted=false
      cancel.current()
    }
  },[path,order._id,order.deliveryVersion,session])
  return <section className="delivery-editor"><strong>Sharing approximate area</strong><p role="status">{message}</p>
    <button type="button" onClick={()=>cancel.current?.()}>Stop sharing</button></section>
}

export function DeliveryEditor({order,path,reload}) {
  const [sharing,share]=useState(false)
  const [minutes,setMinutes]=useState('30')
  const [area,setArea]=useState(null)
  const [busy,setBusy]=useState(false)
  const [message,say]=useState('')
  const [session]=useState(()=>localStorage.getItem('rankai_token'))
  function locate(){
    if(!navigator.geolocation)return say('Location unavailable. You can share just the time.')
    if(!confirm('Only use this device if it is with the order and you have permission. Read its approximate location once for review?'))return
    setBusy(true)
    say('')
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setArea({lat:coarse(coords.latitude),lng:coarse(coords.longitude)})
      setBusy(false)
    },()=>{say('Location unavailable. You can still send just the time.');setBusy(false)},
    {enableHighAccuracy:false,maximumAge:0,timeout:12000})
  }
  async function submit(action){
    const remove=action==='remove'
    const text=remove?'Withdraw the update from new tracking requests?':
      'Share an estimated '+minutes+' minutes'+(area?' and the approximate area shown':' without a location')+' with this buyer? This replaces the previous update.'
    if(busy||!confirm(text))return
    setBusy(true)
    say('')
    try{
      const body={action,approved:true,version:order.deliveryVersion||0}
      if(!remove)Object.assign(body,{minutes:Number(minutes),...(area?{area}:{})})
      await api.post(path+'/orders/'+order._id+'/delivery-update',body,{expectedSession:session})
      setArea(null)
      say(remove?'Update withdrawn.':'Delivery estimate shared.')
      reload()
    }catch(err){say(err.response?.data?.message||'Could not update delivery. Check the order and retry.')}
    finally{setBusy(false)}
  }
  function start(){
    if(!navigator.geolocation)return say('Location unavailable.')
    if(document.hidden||busy||!confirm('Is this device travelling with the order, with permission? Replace the estimate and share the approximate area with this signed-in buyer every 35 seconds for up to 10 minutes while visible? Each update expires after 90 seconds.'))return
    setArea(null)
    share(true)
  }
  if(sharing)return <AreaSharing {...{order,path,session}} stop={reason=>{share(false);say(reason);reload()}}/>
  const shared=!!order.deliverySharedUntil
  return <details className="delivery-editor">
    <summary><Clock3 size={17}/> {shared?'Manage delivery update':'Send an arrival estimate'}</summary>
    {shared&&<p>Last update expires {time(order.deliverySharedUntil)} or at delivery.</p>}
    <label>Estimated arrival from now<select value={minutes} disabled={busy} onChange={e=>setMinutes(e.target.value)}>
      {[5,10,15,20,30,45,60,90,120,180].map(m=><option value={m} key={m}>{m} minutes</option>)}
    </select></label>
    <p>Only add a location if this device is travelling with the order. The buyer can see the approximate area until expiry or completion.</p>
    {area?<><strong>{area.lat.toFixed(2)}, {area.lng.toFixed(2)} · approximate</strong>
      <button type="button" disabled={busy} onClick={()=>setArea(null)}>Remove location</button></>:
      <button type="button" disabled={busy} onClick={locate}>Add this device’s area</button>}
    <button type="button" disabled={busy} onClick={()=>submit('share')}>{busy?'Please wait…':'Review & share update'}</button>
    {shared&&<button type="button" disabled={busy} onClick={()=>submit('remove')}>Withdraw update</button>}
    {order.buyerId&&<button type="button" disabled={busy} onClick={start}>Share area for up to 10 minutes</button>}
    {message&&<p role="status">{message}</p>}
  </details>
}

export function DeliveryNotice({update}) {
  const [open,show]=useState(false)
  const [now,tick]=useState(()=>Date.now())
  useEffect(()=>{
    const timer=setInterval(()=>tick(Date.now()),15000)
    const expiry=setTimeout(()=>tick(Date.now()),Math.max(0,Date.parse(update.expiresAt)-Date.now())+1)
    return ()=>{clearInterval(timer);clearTimeout(expiry)}
  },[update.expiresAt])
  const {refreshing,sharedAt,arrivesAt,area,expiresAt}=update
  if(now>=Date.parse(expiresAt))return <p>Update expired. Find your order again for the latest information.</p>
  const url=area&&'https://www.openstreetmap.org/export/embed.html?'+new URLSearchParams({
    bbox:[area.lng-.025,area.lat-.018,area.lng+.025,area.lat+.018].map(n=>n.toFixed(3)).join(','),
    layer:'mapnik',marker:[area.lat,area.lng].join(',')
  })
  return <section className="delivery-notice">
    <span><Navigation size={16}/> Merchant update</span>
    <h4>{refreshing?'Approximate delivery area':now>Date.parse(arrivesAt)?'Estimate passed · check for an update':'Expected by '+time(arrivesAt)}</h4>
    <p>Shared {time(sharedAt)}. {refreshing?'Expires at '+time(expiresAt)+'.':'Find your order again to refresh.'}</p>
    {area&&<>
      <p>Last shared area. Opening the map shares this approximate area and your IP with OpenStreetMap.</p>
      {open?<><iframe sandbox="allow-scripts" title="Approximate order location" src={url} referrerPolicy="no-referrer"/>
        <a href={'https://www.openstreetmap.org/?mlat='+area.lat+'&mlon='+area.lng+'#map=14/'+area.lat+'/'+area.lng}
          target="_blank" rel="noreferrer noopener">Open full map ↗</a>
        <button type="button" onClick={()=>show(false)}>Hide map</button></>:
        <button type="button" onClick={()=>show(true)}><MapPin size={16}/> Show last shared area</button>}
    </>}
  </section>
}
