import {ShoppingBag,Minus,Plus,ArrowRight,CheckCircle2,CircleDashed} from 'lucide-react'
import {productCategory} from '../experienceTools.mjs'
import {pageWords} from './storePages.mjs'
import './previewShop.css'

const format=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
const money=value=>format.format(value/100)

export function ShopCheck({session,language,navigate,fulfillment}){
 const delivery=!fulfillment||['both','delivery'].includes(fulfillment)
 const pickup=!fulfillment||['both','pickup'].includes(fulfillment)
 const {snapshot:s,reload}=session,t=pageWords(language)
 if(s===null)return <p role="status">{t.loading}</p>
 if(!s)return <button type="button" onClick={reload}>{t.retry}</button>
 return <details className="ps-check"><summary><ShoppingBag size={16}/>{t.try}</summary>
  <p>{t.practice}</p>
  {[[t.stock,s.products.some(p=>p.inStock)],[t.gateway,s.gateway],...(delivery?[[t.cod,s.cash],[t.maps,s.deliveryUpdates]]:[]),
   ...(pickup?[[t.pickup,s.pickup]]:[]),[t.returns,s.returns]].map(([key,ok])=>
    <div key={key}>{ok?<CheckCircle2 size={16}/>:<CircleDashed size={16}/>}{key}<small>{ok?t.ready:t.off}</small></div>)}
  <button type="button" onClick={()=>navigate('shop')}>{t.try}<ArrowRight/></button>
 </details>
}

// Private rehearsal has no checkout, buyer information, location, localStorage or write endpoint.
export function PreviewShop({preview,category,language,navigate,cart=false}){
 const {snapshot:s,basket,adjust,reload}=preview,t=pageWords(language)
 if(s===null)return <p role="status">{t.loading}</p>
 if(!s)return <button type="button" onClick={reload}>{t.retry}</button>
 const items=s.products.filter(p=>cart?basket[p._id]:!category||productCategory(p)===category)
 const count=Object.values(basket).reduce((a,b)=>a+b,0)
 const total=s.products.reduce((sum,row)=>sum+(basket[row._id]||0)*row.priceMinor,0)
 return <section className="ps-preview">
  <h2>{cart?t.cart:t.try}</h2><p>{t.practice}</p>
  {!s.products.length?<p>{t.noStock}</p>:!items.length?<p>{!cart&&category?t.noMatch:t.empty}</p>:<>
   {s.more&&!cart&&<small>{t.recent}</small>}
   {items.map(({name,variantLabel,priceMinor,inStock,_id})=><article key={_id}>
    <span><strong>{name} {variantLabel}</strong><small>{money(priceMinor)}</small></span>
    {!inStock?<small>{t.sold}</small>:basket[_id]?<div>
     <button type="button" aria-label={'− '+name} onClick={()=>adjust(_id,-1)}><Minus size={16}/></button>
     <b>{basket[_id]}</b>
     <button type="button" aria-label={'+ '+name} disabled={basket[_id]>=10} onClick={()=>adjust(_id,1)}><Plus size={16}/></button>
    </div>:<button type="button" onClick={()=>adjust(_id,1)}>{t.addCart}</button>}
   </article>)}
   {count>0&&<div className="ps-total" role="status">{t.subtotal} · {count}<strong>{money(total)}</strong></div>}
  </>}
  <button type="button" className="ps-next" onClick={()=>navigate(cart?'shop':'cart')}>{cart?t.more:t.cart}<ArrowRight size={16}/></button>
 </section>
}
