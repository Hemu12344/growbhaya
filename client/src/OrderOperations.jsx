import {DeliveryEditor} from './DeliveryUpdate'
import {useRef,useState} from 'react'
import api from './src/services/api'

const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100)
export default function OrderOperations({updates,carrier,order:o,path,reload}){
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const lock=useRef(false)
 if(o.testOrder)return null
 const preparing=o.status==='confirmed'&&o.deliveryProgress==='preparing'
 const transit=['dispatched','outForDelivery'].includes(o.deliveryProgress)
 const delivery=o.fulfillmentMethod==='delivery'
 const refund=o.returnRequest?.refundMinor??o.totalMinor
 const cash=o.cash&&o.status==='confirmed'
 async function checkCarrier(){
  setBusy(true)
  try{
   const response=await api.post(path+'/orders/'+o._id+'/carrier-status')
   setMessage('Shiprocket · '+response.data.status)
  }catch{setMessage('Tracking unavailable. Check the carrier portal.')}
  finally{setBusy(false)}
 }
 async function draft(event){
  event.preventDefault()
  const fields=new FormData(event.currentTarget)
  const destination=fields.get('destination')
  const format=event.nativeEvent.submitter.value
  const credit=fields.has('credit')
  if(!confirm('Confirm place of supply '+destination+'? The first download saves this draft permanently.'))return
  setBusy(true)
  try{
   const response=await api.post(path+'/orders/'+o._id+'/tax-draft',{destination,credit,format},{responseType:'blob'})
   const link=document.createElement('a')
   link.href=URL.createObjectURL(response.data)
   link.download=(credit?'credit-':'invoice-')+'draft-'+o.reference+'.'+format
   link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),10000)
   setMessage('Downloaded draft for review.')
  }catch{setMessage('Draft unavailable. Check owner access, tax details, place of supply and return status.')}
  finally{setBusy(false)}
 }
 async function submit(event){
  event.preventDefault()
  if(lock.current)return
  const action=event.currentTarget.dataset.action
  const data=Object.fromEntries(new FormData(event.currentTarget))
  if(action==='settle'){
   data.amountMinor=Math.round(Number(data.amount)*100)
   data.feeMinor=Math.round(Number(data.fee)*100)
   delete data.amount
   delete data.fee
  }
  if(action==='rto')data.restock=data.restock==='yes'
  if(action==='collect'||action==='refund')data.amountMinor=action==='refund'?refund:o.totalMinor
  if(!confirm('Record '+action+' for '+o.reference+'? No money will be transferred.'))return
  lock.current=true
  setBusy(true)
  setMessage('')
  try{
   const {data:result}=await api.post(path+'/orders/'+o._id+'/operations',{action,key:crypto.randomUUID(),...data})
   setMessage(result.data.remittance==='discrepancy'?'Mismatch recorded. Check the statement and enter corrected totals.':'Saved')
   reload()
  }catch(e){setMessage(e.response?.data?.message||'Refresh and check the order before retrying.')}
  finally{setBusy(false);lock.current=false}
 }
 return <div className="order-ops">
  {o.cash&&<strong>{delivery?'COD':'Pay at pickup'} · {money(o.totalMinor)}</strong>}
  {o.deliveryEstimate&&<p>{o.deliveryEstimate}</p>}{o.slot&&<p>Requested window · {o.slot}</p>}
  {o.shipment&&<p>{o.shipment.awb?o.shipment.carrier+' · '+o.shipment.awb:'Assigned to '+o.shipment.assignedTo}</p>}
  {updates&&delivery&&transit&&o.status==='confirmed'&&!o.refundPending&&!o.refundedMinor&&o.paymentStatus!=='refunded'&&
    <DeliveryEditor key={o.deliveryVersion||0} order={o} path={path} reload={reload}/>}
  {carrier&&o.shipment?.awb&&<button type="button" disabled={busy} onClick={checkCarrier}>Check Shiprocket status</button>}
  {preparing&&delivery&&!o.refundPending&&!o.refundedMinor&&!o.shipment&&<details><summary>Assign delivery or add courier</summary>
   <form data-action="assign" onSubmit={submit}><label>Delivery person<input required name="assignedTo" maxLength={100}/></label><button disabled={busy}>Assign delivery</button></form>
   <form data-action="courier" onSubmit={submit}><p>Book with the carrier first. These details are visible to the buyer.</p>
    <label>Carrier<input required name="carrier" maxLength={100}/></label>
    <label>AWB number<input required name="awb" maxLength={100}/></label>
    <label>HTTPS tracking link<input required type="url" name="url" maxLength={500}/></label>
    <button disabled={busy}>Save courier</button></form>
  </details>}
  {cash&&['ready','outForDelivery'].includes(o.deliveryProgress)&&<form data-action="collect" onSubmit={submit}>
   <button disabled={busy}>Confirm {money(o.totalMinor)} collected &amp; complete</button></form>}
  {cash&&transit&&<details><summary>Failed delivery · goods received back</summary>
   <form data-action="rto" onSubmit={submit}><label>Reason<input name="reason" required maxLength={100}/></label>
    <label>Goods returned to shop<select required name="restock" defaultValue=""><option value="">Choose</option><option value="yes">Received · restock</option><option value="no">Received · do not restock</option></select></label>
    <button disabled={busy}>Confirm returned to origin</button></form></details>}
  {o.remittance&&<p>Courier settlement · {o.remittance}</p>}
  {['pending','discrepancy'].includes(o.remittance)&&<details><summary>Reconcile courier payment · owner</summary>
   <form data-action="settle" onSubmit={submit}><label>Gross cash collected {money(o.totalMinor)}</label>
    <label>Received (₹)<input name="amount" type="number" required min="0" step=".01"/></label>
    <label>Fees (₹)<input name="fee" type="number" required min="0" step=".01"/></label>
    <label>Statement reference<input name="reference" required maxLength={100}/></label>
    <button disabled={busy}>Record settlement</button></form></details>}
  {o.returnRequest?.quantities&&<div><b>{o.returnRequest.exchange?'Same-SKU exchange':'Refund '+money(refund)}</b>{o.items.map((i,n)=>o.returnRequest.quantities[n]?<p key={i.sku}>{i.sku} × {o.returnRequest.quantities[n]}</p>:null)}{o.returnRequest.exchange&&<p>Receiving items deducts replacement stock. Close after handing over the replacements.</p>}</div>}
  {o.cash&&refund>0&&!o.refundedMinor&&o.returnRequest?.status==='received'&&o.paymentStatus==='paid'&&<form data-action="refund" onSubmit={submit}>
   <label>Refund reference<input name="reference" required maxLength={100}/></label>
   <label>Reason<input name="reason" required maxLength={100}/></label>
   <button disabled={busy}>Record {money(refund)} already refunded · owner</button></form>}
  {o.status==='fulfilled'&&o.items.every(i=>i.tax)&&<details><summary>GST draft · owner review</summary>
   <form onSubmit={draft}>
    <p>For review only. Confirm GST registration, supply state and tax rates with your accountant before issuing any invoice.</p>
    <label>Place of supply · two-digit state code<input required name="destination" inputMode="numeric" pattern="[0-9]{2}"/></label>
    {o.returnRequest?.status==='closed'&&!o.returnRequest.exchange&&<label><input type="checkbox" name="credit"/> Credit note against saved draft</label>}
    <button value="pdf" disabled={busy}>Download draft PDF</button>
    <button value="csv" disabled={busy}>Export draft CSV</button>
   </form></details>}
  {!!o.operations?.length&&<details><summary>Activity</summary>{o.operations.map(op=><p key={op.key}>{new Date(op.at).toLocaleString('en-IN')} · {op.action} {op.amountMinor!=null&&money(op.amountMinor)} {op.feeMinor!=null&&'fees '+money(op.feeMinor)} {op.reference} {op.reason}</p>)}</details>}
  {message&&<p role="status">{message}</p>}
 </div>
}
