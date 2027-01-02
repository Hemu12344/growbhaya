import {DeliveryNotice} from './DeliveryUpdate'
import {Link,useLocation} from 'react-router-dom'
import {useEffect,useState} from 'react'
import api from './src/services/api'
import PhoneField from './PhoneField'
import {orderProgress,productDisplayName} from './experienceTools.mjs'
import './storefront.css'
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100)
export default function OrderTracking({slug}){
 const path='/presence/public/'+encodeURIComponent(slug)+'/orders'
 function account(){
  try{
   const token=sessionStorage.getItem('growbhaya-buyer:'+slug)
   if(token)return {headers:{'X-Store-Session':token}}
  }catch{/* Guest lookup still works if storage is unavailable. */}
  return {}
 }
 const buyerSession=account().headers?.['X-Store-Session']
 const fromHistory=useLocation().state?.trackingReference
 const [reference,setReference]=useState(()=>{if(/^[a-f0-9]{32}$/.test(fromHistory||''))return fromHistory
 try{return sessionStorage.getItem('growbhaya-store:'+slug)||''}catch{return ''}})
 const [record,setRecord]=useState(null),[proof,setProof]=useState(null),[busy,setBusy]=useState(false),[note,setNote]=useState(''),[rating,setRating]=useState(5),[comment,setComment]=useState('')
 const [quantities,setQuantities]=useState([]),[exchange,setExchange]=useState(false)
 const [returnReason,setReturnReason]=useState('')
 const [watch,enable]=useState(false)
 const refreshing=!!record?.deliveryUpdate?.refreshing
 useEffect(()=>{
  if(!watch||!refreshing||!proof||!buyerSession||busy)return
  let controller
  function stop(){enable(false);controller?.abort()}
  document.addEventListener('visibilitychange',stop)
  const timer=setInterval(async()=>{
   if(document.hidden||sessionStorage.getItem('growbhaya-buyer:'+slug)!==buyerSession)return stop()
   if(controller)return
   controller=new AbortController()
   const {signal}=controller
   try{
    const {data}=await api.post(path+'/track',proof,{headers:{'X-Store-Session':buyerSession},signal})
    if(!signal.aborted)setRecord(data.data)
   }catch{
    if(!signal.aborted){enable(false);setRecord(null);setProof(null);setNote('Refresh stopped. Find your order again.')}
   }finally{controller=null}
  },20000)
  return ()=>{clearInterval(timer);controller?.abort();document.removeEventListener('visibilitychange',stop)}
 },[watch,refreshing,proof,buyerSession,busy,path,slug])
 async function requestReturn(e){
  e.preventDefault();if(!proof||busy||!record?.canRequestReturn)return
  setBusy(true);setNote('')
  try{const r=await api.post(path+'/return',{...proof,quantities,exchange,reason:returnReason.trim()},account());setRecord(previous=>({...previous,canRequestReturn:false,returnRequest:r.data.data}));setReturnReason('');setNote('Return request sent to the merchant.')}
  catch(err){setNote(err.response?.data?.message||'Could not send the return request.')}
  finally{setBusy(false)}
 }
 async function track(e){
  e.preventDefault();if(busy)return
  const f=new FormData(e.currentTarget),details={reference:reference.trim().toLowerCase(),phone:String(f.get('phone')||'').replace(/[\s()-]/g,'')}
  enable(false);setBusy(true);setNote('');setRecord(null);setProof(null)
  try{const r=await api.post(path+'/track',details,account());setRecord(r.data.data);setQuantities((r.data.data.items||[]).map(i=>i.quantity));setExchange(false);setProof(details)}
  catch(err){setNote(err.response?.data?.message||'Unable to find your order. Try again.')}
  finally{setBusy(false)}
 }
 async function submit(e){
  e.preventDefault();if(!proof||busy||!record?.canLeaveFeedback)return
  setBusy(true);setNote('')
  try{await api.post(path+'/feedback',{...proof,rating,comment:comment.trim()},account());setRecord(r=>({...r,canLeaveFeedback:false,feedbackSubmitted:true}));setNote('Thank you. Your feedback has been sent to the business.')}
  catch(err){setNote(err.response?.data?.message||'Unable to submit feedback.')}
  finally{setBusy(false)}
 }
 return <section className="storefront store-tracking"><h2>Track your order</h2><p>Enter your order reference and the mobile number used at checkout. For an account order, <Link to={'/p/'+encodeURIComponent(slug)+'/account'}>sign in to the same account</Link> first.</p><form onSubmit={track} onChange={()=>{setRecord(null);setProof(null)}}><fieldset disabled={busy}><label>Order reference<input required pattern="[a-fA-F0-9]{32}" maxLength={32} value={reference} onChange={e=>{setReference(e.target.value);setRecord(null);setProof(null)}} placeholder="32-character order reference" autoComplete="off"/></label><PhoneField label="Original mobile number" name="phone" required/><button className="store-primary" type="submit">{busy?'Checking…':'Find my order'}</button></fieldset></form>
 {note&&<p role="status">{note}</p>}
 {record&&<article className="store-order-card"><h3>{record.testOrder?'Test order':'Order progress'}</h3><p className="store-reference">{record.reference}</p> {refreshing&&buyerSession&&<button type="button" aria-pressed={watch} onClick={()=>enable(!watch)}>{watch?'Stop refreshing':'Refresh delivery every 20 seconds'}</button>}{record.deliveryUpdate&&<DeliveryNotice update={record.deliveryUpdate}/>}{!record.deliveryUpdate&&record.deliveryEstimate&&<p>Estimated delivery · {record.deliveryEstimate}</p>}{record.slot&&<p>Requested window · {record.slot}</p>}{record.shipment&&<p>{record.shipment.carrier} · AWB {record.shipment.awb} <a href={record.shipment.url} target="_blank" rel="noopener noreferrer">Track with carrier ↗</a></p>}<ol className="store-timeline">{orderProgress(record).map(step=><li key={step}>{step}</li>)}</ol><p>{record.cash?'Cash · ':''}Payment: {record.refundPending?'Refund pending':record.paymentStatus==='paid'?'Verified paid':record.paymentStatus==='refunded'?'Refunded':'Not verified paid'}</p>{record.items?.map((item,i)=><div className="store-order-line" key={i}><span>{productDisplayName(item)} × {item.quantity}</span><strong>{money(item.unitPriceMinor*item.quantity)}</strong></div>)}{record.discountMinor>0&&<p>Discount: −{money(record.discountMinor)}</p>}{record.shippingMinor>0&&<p>Delivery: {money(record.shippingMinor)}</p>}<strong>Total: {money(record.totalMinor)}</strong>{record.returnRequest&&<p>Return status: {record.returnRequest.status}</p>}{record.returnRequest?.refundMinor>0&&<p>Requested refund · {money(record.returnRequest.refundMinor)}</p>}{record.refundedMinor>0&&<p>Refunded · {money(record.refundedMinor)}</p>}{record.canRequestReturn&&<form onSubmit={requestReturn}><h3>Request a return</h3><p>One request per order. Select quantities. Delivery charges are included only on a full refund.</p>
 {record.items?.map((item,i)=><label key={i}>{productDisplayName(item)}<input type="number" min="0" max={item.quantity} step="1" required value={quantities[i]??0} onChange={e=>setQuantities(quantities.map((n,j)=>i===j?Number(e.target.value):n))}/></label>)}
 <label><input type="checkbox" checked={exchange} onChange={e=>setExchange(e.target.checked)}/> Request same-item exchange instead of refund</label><label>Reason<textarea required minLength={3} maxLength={500} rows={3} value={returnReason} onChange={e=>setReturnReason(e.target.value)}/></label><button type="submit" disabled={busy}>Request return</button></form>}{record.feedbackSubmitted&&<p>Feedback received. Thank you!</p>}{record.canLeaveFeedback&&<form onSubmit={submit}><h3>How was your order?</h3><label>Rating<select value={rating} onChange={e=>setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n=><option key={n} value={n}>{n} / 5</option>)}</select></label><label>Your feedback (optional)<textarea maxLength={500} rows={3} value={comment} onChange={e=>setComment(e.target.value)} placeholder="Tell the business about your experience"/></label><p>Your feedback is shared privately with the business.</p><button className="store-primary" disabled={busy} type="submit">Send feedback</button></form>}</article>}
 </section>
}
