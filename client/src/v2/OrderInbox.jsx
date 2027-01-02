import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import api from '../src/services/api'
import './orders.css'

const price=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
export default function OrderInbox({path,onChange}){
 const [batch,setBatch]=useState(null),[error,setError]=useState(false),[busy,setBusy]=useState(false)
 const [refresh,reload]=useState(0),[decline,ask]=useState(null),[result,setResult]=useState('')
 const [vibrate,enable]=useState(false),last=useRef('')
 useEffect(()=>{
  if(busy)return
  let pending
  async function check(){
   if(pending||document.hidden)return
   const controller=pending=new AbortController()
   try{
    const {data}=await api.get(path+'/order-inbox',{signal:controller.signal,timeout:12000})
    if(controller.signal.aborted)return
    setError(false);setBatch(data)
    const top=data.orders[0]?._id
    if(top&&top!==last.current&&vibrate)navigator.vibrate?.(140)
    last.current=top
   }catch{if(!controller.signal.aborted)setError(true)}
   finally{pending=null}
  }
  check()
  const timer=setInterval(check,20000)
  window.addEventListener('online',check)
  document.addEventListener('visibilitychange',check)
  return ()=>{clearInterval(timer);pending?.abort();window.removeEventListener('online',check);document.removeEventListener('visibilitychange',check)}
 },[busy,path,refresh,vibrate])
 const order=batch?.orders[0]
 async function decide(status){
  if(!order||busy||error)return
  setBusy(true);setResult('')
  try{
   const {data}=await api.patch(path+'/orders/'+order._id+'/status',{status})
   if(data.data.status!==status||data.data._id!==order._id)throw new Error()
   setResult(order.reference+' · '+status)
   setBatch(null);onChange?.()
  }catch{setError(true);setResult('Check the latest order status before retrying.')}
  finally{setBusy(false);ask(null)}
 }
 if(!order&&!result&&!error)return null
 return <section className="v2-inbox" aria-label="Order inbox">
  {result&&<p role="status">{result}</p>}
  {error?<p role="alert">Could not refresh orders. <button onClick={()=>reload(v=>v+1)}>Retry</button></p>:order&&
   <article key={order._id}>
    <small>{batch.name} · Awaiting review</small>
    <h3 aria-live="polite">{order.reference} · {price.format(order.totalMinor/100)}</h3>
    <p>{order.items.map(i=>i.quantity+' × '+i.name).join(' · ')}</p>
    <p>Payment · {order.paymentStatus}</p>
    <div>
     <button disabled={busy} onClick={()=>decide('confirmed')}>Accept</button>
     <Link to={'/dashboard/presence?tool=orders&business='+path.split('/').at(-1)}>Review orders</Link>
     {order.canDecline&&(decline===order._id?<><button disabled={busy} onClick={()=>decide('cancelled')}>Decline and restore stock</button><button onClick={()=>ask(null)}>Keep</button></>:<button disabled={busy} onClick={()=>ask(order._id)}>Decline</button>)}
    </div>
    {typeof navigator.vibrate==='function'&&<label><input type="checkbox" checked={vibrate} onChange={e=>enable(e.target.checked)}/> Vibrate for new orders while open</label>}
   </article>}
 </section>
}
