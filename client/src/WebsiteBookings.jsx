import {useEffect,useRef,useState} from 'react'
import api from './src/services/api'
import PhoneField from './PhoneField'
import {visitId} from './siteTools.mjs'
import './websiteBooking.css'
const slotTimes=Array.from({length:48},(_,i)=>String(Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00'))
function stored(key){try{const s=sessionStorage.getItem(key);return /^[a-f0-9]{32}$/.test(s||'')?s:''}catch{return ''}}
function remember(key,value){try{if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key)}catch{/* optional storage */}}
export function BookingRequest({p,slug,visit,service=''}){
 const path='/presence/public/'+encodeURIComponent(slug)+'/bookings',key='growbhaya-booking:'+slug
 const [reference,setReference]=useState(()=>stored(key)),[order,setOrder]=useState(null),[payload,setPayload]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const lock=useRef(false)
 async function send(data){
  if(lock.current)return
  lock.current=true;setBusy(true);setError('')
  try{const r=await api.post(path,data);setOrder(r.data.data);setPayload(null)}catch(e){if(e.response?.status===400){remember(key,'');setReference('');setPayload(null)}setError(e.response?.data?.message||'Could not confirm the request. Check status before retrying.')}finally{lock.current=false;setBusy(false)}
 }
 function submit(e){
  e.preventDefault();if(reference||lock.current)return
  const form=new FormData(e.currentTarget),reference=visitId()
  const data={reference,visit,name:form.get('name'),phone:String(form.get('phone')||'').replace(/[\s()-]/g,''),service:form.get('service'),date:form.get('date'),time:form.get('time'),notes:form.get('notes'),consent:form.has('consent')}
  setReference(reference);setPayload(data);remember(key,reference);void send(data)
 }
 async function status(){
  if(lock.current)return
  lock.current=true;setBusy(true);setError('')
  try{const r=await api.post(path+'/status',{reference});setOrder(r.data.data);setPayload(null)}catch(e){setError(e.response?.status===404?'Request not found yet. Retry the same request or confirm with the business.':'Status unavailable.')}finally{lock.current=false;setBusy(false)}
 }
 function reset(){remember(key,'');setReference('');setOrder(null);setPayload(null);setError('')}
 return <section className="wb-booking"><h2>Request an appointment</h2><p>Choose a service and preferred time. The business must confirm your appointment. Timezone: {p.bookingTimezone}.</p>
 {error&&<p role="alert">{error}</p>}
 {reference?<div className="wb-booking-result" role="status"><h3>{order?order.status==='requested'?'Request received':order.status:'Check request'}</h3><p>Reference: {reference}</p>{order&&<p>{order.service} · {order.date} at {order.time} ({order.timezone})</p>}<button disabled={busy} onClick={status}>Check status</button>{payload&&<button disabled={busy} onClick={()=>send(payload)}>Retry same request</button>}{order&&<button disabled={busy} onClick={reset}>New request</button>}</div>:<form onSubmit={submit}><fieldset disabled={busy}>
  <label>Service<select name="service" required defaultValue={p.catalogue.includes(service)?service:''}><option value="">Choose a service</option>{p.catalogue.map((s,i)=><option key={i}>{s}</option>)}</select></label>
  <div className="wb-booking-two"><label>Preferred date<input type="date" required name="date"/></label><label>Preferred time<select required name="time"><option value="">Choose a time</option>{slotTimes.map(t=><option key={t}>{t}</option>)}</select></label></div>
  <label>Name<input name="name" required maxLength={100} autoComplete="name"/></label><PhoneField name="phone" label="Mobile number" required/>
  <label>Additional details (optional)<textarea name="notes" rows={3} maxLength={300}/></label>
  <label className="wb-booking-consent"><input type="checkbox" name="consent" required/> Share my details with {p.name} so they can contact me about this booking.</label>
  <button type="submit">{busy?'Sending…':'Request appointment'}</button>
 </fieldset></form>}
 </section>
}
export function BookingManager({path}){
 const [rows,setRows]=useState(null),[refresh,retry]=useState(0),[busy,setBusy]=useState(false),[note,setNote]=useState('')
 useEffect(()=>{
  const c=new AbortController()
  api.get(path+'/bookings',{signal:c.signal}).then(r=>{if(!c.signal.aborted)setRows(r.data.data)}).catch(()=>{if(!c.signal.aborted)setRows(false)})
  return()=>c.abort()
 },[path,refresh])
 async function change(booking,status){
  if(busy||!confirm('Mark this booking '+status+'? Contact the customer separately.'))return
  setBusy(true);setNote('')
  try{const r=await api.patch(path+'/bookings/'+booking._id,{status});setRows(old=>old.map(b=>b._id===booking._id?r.data.data:b));setNote('Booking updated.')}
  catch(e){setNote(e.response?.data?.message||'Booking update unavailable.')}
  finally{setBusy(false)}
 }
 return <section className="gh-panel wb-booking-manager"><div className="gh-between"><h2>Appointment requests</h2><button disabled={busy} onClick={()=>{setRows(null);retry(n=>n+1)}}>Refresh</button></div>
 <p>Latest 100 requests. Check your opening hours and contact the customer before confirming. One confirmed booking per half-hour slot.</p><p role="status">{note}</p>
 {!rows?<p>{rows===null?'Loading requests…':'Requests unavailable.'}</p>:!rows.length?<p>No appointment requests yet. Enable appointment requests in your premium website settings.</p>:<div className="wb-booking-list">{rows.map(b=><article key={b._id}><small>{b.status} · {b.reference}</small><strong>{b.service}</strong><span>{b.date} at {b.time} · {b.timezone}</span><span>{b.customerName} · {b.customerPhone}</span>{b.notes&&<p>{b.notes}</p>}<div>{b.status==='requested'&&<><button disabled={busy} onClick={()=>change(b,'confirmed')}>Confirm</button><button disabled={busy} onClick={()=>change(b,'rejected')}>Reject</button></>}{b.status==='confirmed'&&<><button disabled={busy} onClick={()=>change(b,'completed')}>Complete</button><button disabled={busy} onClick={()=>change(b,'cancelled')}>Cancel</button></>}</div></article>)}</div>}
 </section>
}
