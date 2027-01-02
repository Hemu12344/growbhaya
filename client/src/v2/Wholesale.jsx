import {useEffect,useState} from 'react'
import api from '../src/services/api'

const blank={productId:'',buyer:'',minimum:1,packs:1,units:1,rate:''}
const money=minor=>'₹'+(minor/100).toFixed(2)
export default function Wholesale({path,products}){
 const [draft,set]=useState(blank),[rows,list]=useState([]),[error,warn]=useState(''),[busy,lock]=useState(false)
 const [key,reset]=useState(()=>crypto.randomUUID())
 const url=path+'/wholesale'
 useEffect(()=>{
  const c=new AbortController()
  api.get(url,{signal:c.signal}).then(({data})=>{if(!c.signal.aborted)list(data.quotes)})
   .catch(()=>{if(!c.signal.aborted)warn('Reopen this page to refresh quotes.')})
  return ()=>c.abort()
 },[url])
 const {productId,buyer,minimum,packs,units,rate}=draft
 const minor=/^\d{1,7}(\.\d{1,2})?$/.test(rate)?Math.round(Number(rate)*100):0
 function change(next){set(next);reset(crypto.randomUUID());warn('')}
 const update=k=>e=>change({...draft,[k]:e.target.value})
 async function save(e){
  e.preventDefault()
  if(!minor||busy)return
  lock(true);warn('')
  try{
   const {data:{quote}}=await api.post(url,{key,productId,buyer,units:+units,packs:+packs,minimum:+minimum,packMinor:minor})
   list(all=>[quote,...all.filter(q=>q._id!==quote._id)].slice(0,30));change(blank)
  }catch(e){warn(e.response?.data?.message||'Quote not confirmed. Retry with the same details.')}
  finally{lock(false)}
 }
 return <details><summary>Wholesale quotes</summary>
  <p>Private estimate only. Stock, payments and credit stay unchanged.</p>
  <form onSubmit={save}><fieldset disabled={busy}>
   <label>Retailer alias<input required value={buyer} maxLength={64} onChange={update('buyer')}/></label>
   <label>Product<select required value={productId} onChange={update('productId')}><option value="">Choose an item</option>
    {products.map(p=><option key={p._id} value={p._id}>{p.name} · {p.sku}</option>)}</select></label>
   {Object.entries({units:'Units per pack',minimum:'Minimum packs',packs:'Number of packs',rate:'Price per pack (₹)'}).map(([k,title])=>
    <label key={k}>{title}<input type="number" required min={k==='rate'?0.01:k==='packs'?minimum:1} step={k==='rate'?'0.01':1} max="1000000" value={draft[k]} onChange={update(k)}/></label>)}
   <p>{units*packs} units · {money(minor*packs)}</p>
   <button disabled={!minor||!products.some(p=>p._id===productId)}>Save private quote</button>
  </fieldset></form>
  {error&&<p role="alert">{error}</p>}
  {rows.map(q=><p key={q._id}>{q.buyer} · {q.product} ({q.sku}) · {q.packs} × {q.units} units · {money(q.totalMinor)} <button disabled={busy} onClick={()=>change({buyer:q.buyer,productId:q.productId,packs:q.packs,minimum:q.minimum,units:q.units,rate:(q.packMinor/100).toFixed(2)})}>Use terms again</button></p>)}
 </details>
}
