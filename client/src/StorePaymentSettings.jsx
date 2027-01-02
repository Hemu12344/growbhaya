import {useEffect,useState} from 'react'
import api from './src/services/api'
export default function StorePaymentSettings({path,mode,published}){
 const [settings,setSettings]=useState(undefined),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[revision,refresh]=useState(0),[confirmed,confirmOwner]=useState(false)
 const url=path+'/payment-connection'
 useEffect(()=>{const c=new AbortController();api.get(url,{signal:c.signal}).then(r=>{if(!c.signal.aborted)setSettings(r.data.data)}).catch(e=>{if(!c.signal.aborted){setSettings(false);setNote(e.response?.status===403?'Only the workspace owner can connect a merchant account.':'Payment settings unavailable.')}});return()=>c.abort()},[url,revision])
 async function submit(e,kind){
  e.preventDefault();if(busy)return
  const form=e.currentTarget,data=new FormData(form)
  setBusy(true);setNote('')
  try{
   if(kind==='connect')await api.post(url,{keyId:data.get('keyId'),keySecret:data.get('keySecret'),ownerConfirmed:data.has('ownerConfirmed')})
   else await api.post(path+'/payment-webhook',{mode:data.get('mode'),secret:data.get('secret')})
   setNote(kind==='connect'?'Merchant account verified.':'Webhook URL created. Complete setup in Razorpay.');refresh(n=>n+1)
  }catch(e){setNote(e.response?.data?.message||'Could not save payment setup.')}
  finally{form.reset();setBusy(false)}
 }
 async function activate(enabled){
  if(busy||enabled&&!confirmed)return
  if(!window.confirm(enabled?'Enable live merchant checkout for this business?':'Disable new online payments? Existing orders can still be reconciled.'))return
  setBusy(true);setNote('')
  try{await api.post(path+'/payment-activation',{enabled,ownerConfirmed:enabled&&confirmed});setNote(enabled?'Merchant enabled. Choose online payments and publish your website.':'Live checkout disabled.');confirmOwner(false);refresh(n=>n+1)}
  catch(e){setNote(e.response?.data?.message||'Could not change payment activation.')}
  finally{setBusy(false)}
 }
 if(mode==='enquiry'&&!settings?.live?.enabledAt)return null
 if(settings===undefined)return <p>Loading merchant setup…</p>
 if(settings===false)return <p role="status">{note}</p>
 function account(kind){
  const c=settings[kind],isTest=kind==='test'
  return <div key={kind}><h4>{isTest?'Test account':'Live merchant account'} · {c?'Verified':'Not connected'}</h4>
  {!c&&<form onSubmit={e=>submit(e,'connect')} autoComplete="off"><fieldset disabled={busy||!settings.encryptionReady}><label>{isTest?'Test':'Live'} key ID<input name="keyId" required pattern={'rzp_'+kind+'_[A-Za-z0-9]+'} maxLength={100} autoComplete="off"/></label><label>Key secret<input name="keySecret" type="password" required minLength={8} maxLength={200} autoComplete="new-password"/></label><label className="merchant-check"><input type="checkbox" name="ownerConfirmed" required/> I own this business merchant account and authorize Growbhaya to process its orders.</label><button type="submit">{busy?'Verifying…':'Verify merchant account'}</button></fieldset></form>}
  {c&&<><p>{c.webhookVerifiedAt?'Signed payment webhook verified.':'Set up a signed webhook to confirm payment and refund events.'}</p>{c.webhookId?<label>Webhook URL<input readOnly value={api.defaults.baseURL+'/store-webhook/'+c.webhookId}/></label>:<form onSubmit={e=>submit(e,'webhook')}><fieldset disabled={busy}><input type="hidden" name="mode" value={kind}/><label>Create a webhook secret<input name="secret" type="password" required minLength={24} maxLength={200} autoComplete="new-password"/></label><button type="submit">Create webhook URL</button></fieldset></form>}<p>In your own Razorpay {kind.toUpperCase()} dashboard, add this URL using the same secret. Subscribe to payment.captured, order.paid, refund.created, refund.processed and refund.failed. Secret or account rotation requires support.</p></>}
  </div>
 }
 return <section className="merchant-settings"><h3>Your own payment account</h3><p>All customer payments go through your own Razorpay merchant account, not Growbhaya's subscription account. Complete identity, bank and business verification directly with <a href="https://dashboard.razorpay.com/" target="_blank" rel="noreferrer">Razorpay</a>. Never enter bank details, card numbers or PINs here.</p>
 {!settings.encryptionReady&&<p role="status">Secure merchant setup is not configured by Growbhaya yet.</p>}
 <details open={mode==='online'}><summary>1. Connect and test your account</summary>{account('test')}<p>{settings.testVerified?'Test payment and signed webhook complete.':settings.testCheckoutEnabled?'Publish first using manual orders, add an active product, then run a test checkout and check the webhook.':'Test checkout is not enabled by Growbhaya yet.'}</p></details>
 <details open={mode==='online'}><summary>2. Activate real payments</summary>{!settings.liveCheckoutEnabled?<p>Live payments are not enabled by Growbhaya yet. You can publish an enquiry or manual-order website without waiting.</p>:!settings.testVerified||!published?<p>Publish your site and finish the test payment and signed webhook first.</p>:<>{account('live')}{settings.live?.enabledAt?<><p>Live merchant enabled. Only published online-payment sites can accept new payments.</p><button type="button" disabled={busy} onClick={()=>activate(false)}>Disable live checkout</button></>:settings.live?.webhookId&&<><label className="merchant-check"><input type="checkbox" checked={confirmed} onChange={e=>confirmOwner(e.target.checked)}/> I confirm this business owns the approved live merchant account, configured automatic capture and the webhook, and accepts provider fees and settlement terms.</label><button type="button" disabled={busy||!confirmed} onClick={()=>activate(true)}>Enable live merchant checkout</button></>}</>}</details>
 {!settings.liveCheckoutEnabled&&settings.live?.enabledAt&&<button type="button" disabled={busy} onClick={()=>activate(false)}>Disable live checkout</button>}
 <button type="button" disabled={busy} onClick={()=>refresh(n=>n+1)}>Refresh payment setup</button><p role="status">{note}</p>
 </section>
}
