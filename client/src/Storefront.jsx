import {Collection} from './simple/Collection'
import {collectionWords} from './simple/collection.mjs'
import {Heart,ShoppingBag} from 'lucide-react'
import ShopperAccount from './ShopperAccount'
import {useEffect,useRef,useState} from 'react'
import api from './src/services/api'
import PhoneField from './PhoneField'
import {Link,useSearchParams} from 'react-router-dom'
import {filterStoreProducts,productCategories,productCategory,cleanCart,orderProgress,groupStoreProducts,productDisplayName} from './experienceTools.mjs'
import {visitId} from './siteTools.mjs'
import './storefront.css'
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100)
let checkoutLoader
function loadCheckout(){
 if(window.Razorpay)return Promise.resolve(window.Razorpay)
 if(!checkoutLoader)checkoutLoader=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://checkout.razorpay.com/v1/checkout.js'
  const timer=setTimeout(()=>{script.remove();reject(Error('Checkout could not load.'))},15000)
  script.onload=()=>{clearTimeout(timer);if(window.Razorpay)resolve(window.Razorpay);else{script.remove();reject(Error('Checkout could not initialize.'))}}
  script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('Checkout could not load.'))}
  document.head.appendChild(script)
 }).catch(e=>{checkoutLoader=null;throw e})
 return checkoutLoader
}
function readReference(key){try{const r=sessionStorage.getItem(key);return /^[a-f0-9]{32}$/.test(r||'')?r:''}catch{return ''}}
function writeReference(key,value){try{if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key)}catch{/* Storage optional */}}
function readWishlist(slug){try{const raw=JSON.parse(localStorage.getItem('growbhaya-wishlist:'+slug)||'[]');return Array.isArray(raw)?[...new Set(raw.filter(id=>typeof id==='string'&&/^[a-f0-9]{24}$/i.test(id)))].slice(0,200):[]}catch{return []}}
export default function Storefront(props){
 return <StoreSession key={props.slug} {...props}/>
}
function StoreSession({onCount,collection,slug,name,visit,section='shop',initialCategory=''}){
 const [params]=useSearchParams()
 const detail=params.get('product')
 const [language,setLanguage]=useState(()=>{try{return localStorage.getItem('store-language')||'en'}catch{return 'en'}})
 const t=(en,hi,mix)=>language==='hi'?hi:language==='mix'?mix:en
 const buyerKey='growbhaya-buyer:'+slug
 const [buyer,setBuyer]=useState(()=>{try{return sessionStorage.getItem(buyerKey)||''}catch{return ''}})
 const buyerRequest=buyer?{headers:{'X-Store-Session':buyer}}:{}
 const [address,setAddress]=useState('')
 function changeBuyer(token){
  setJoin(false);setPoints('');setBuyer(token);setAddress('');setOrder(null);setPending(null)
  setCoupon("");setQuote(null)
  try{if(token)sessionStorage.setItem(buyerKey,token);else sessionStorage.removeItem(buyerKey)}catch{/* memory only */}
 }
 useEffect(()=>{
  if(!buyer)return
  const controller=new AbortController()
  api.get('/presence/public/'+encodeURIComponent(slug)+'/buyer',{headers:{'X-Store-Session':buyer},signal:controller.signal}).then(({data})=>{
   if(!controller.signal.aborted)setAddress(current=>current||data.address||'')
  }).catch(()=>{})
  return ()=>controller.abort()
 },[buyer,slug])
 const path='/presence/public/'+encodeURIComponent(slug), storageKey='growbhaya-store:'+slug
 const cartKey='growbhaya-cart:'+slug
 const [saved,setSaved]=useState(()=>({slug,ids:readWishlist(slug)})),[savedFilter,setSavedFilter]=useState('')
 if(saved.slug!==slug)setSaved({slug,ids:readWishlist(slug)})
 const savedIds=saved.slug===slug?saved.ids:[]
 const savedOnly=savedFilter===slug
 function setSavedOnly(update){setSavedFilter(previous=>update(previous===slug)?slug:'')}
 function toggleSaved(id){const ids=savedIds.includes(id)?savedIds.filter(x=>x!==id):[...savedIds,id].slice(-200);setSaved({slug,ids});try{localStorage.setItem('growbhaya-wishlist:'+slug,JSON.stringify(ids))}catch{/* optional storage */}}
 const shopUrl='/p/'+encodeURIComponent(slug)+'/shop',cartUrl='/p/'+encodeURIComponent(slug)+'/cart',trackUrl='/p/'+encodeURIComponent(slug)+'/track'
 const [products,setProducts]=useState(null),[cart,setCart]=useState(()=>{try{return cleanCart(JSON.parse(localStorage.getItem(cartKey)||'{}'))}catch{return {}}}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[order,setOrder]=useState(null)
 const [testEnabled,setTestEnabled]=useState(false),[test,setTest]=useState(false),[mode,setMode]=useState('manual'),[onlineCheckout,setOnlineCheckout]=useState(false)
 const [returnWindowDays,setReturnWindowDays]=useState(0)
 const [earnRate,setEarnRate]=useState(0),[join,setJoin]=useState(false),[points,setPoints]=useState('')
 const [methods,setMethods]=useState(['arrange','pickup','delivery'])
 const [cashOptions,setCashOptions]=useState({}),[payCash,setPayCash]=useState(false)
 const [slots,setSlots]=useState([]),[slot,setSlot]=useState('')
 const [coupon,setCoupon]=useState(''),[pin,setPin]=useState(''),[deliveryPricing,setDeliveryPricing]=useState(false),[quote,setQuote]=useState(null)
 const [variantChoices,setVariantChoices]=useState({})
 const [query,setQuery]=useState(''),[sort,setSort]=useState('featured'),[category,setCategory]=useState(initialCategory),[fulfillmentMethod,setFulfillmentMethod]=useState('arrange')
 useEffect(()=>{try{localStorage.setItem(cartKey,JSON.stringify(cleanCart(cart)))}catch{/* optional storage */}},[cart,cartKey])
 const reminderKey=cartKey+':reminder'
 const [reminders,setReminders]=useState(()=>{try{return !!localStorage.getItem(reminderKey)}catch{return false}})
 const [remindNow,due]=useState(()=>{
  try{const then=Number(localStorage.getItem(reminderKey));return then>0&&Date.now()-then>=3600000}catch{return false}
 })
 function reminder(enabled, timestamp){
  setReminders(enabled);due(false)
  try{if(enabled)localStorage.setItem(reminderKey,String(timestamp));else localStorage.removeItem(reminderKey)}
  catch{setError('Cart reminders require browser storage.')}
 }
 const [reference,setReference]=useState(()=>readReference(storageKey))
 const [pending,setPending]=useState(null),locked=useRef(false)
 useEffect(()=>{const c=new AbortController();api.get(path+'/products',{signal:c.signal}).then(async r=>{
  const rows=[...r.data.data]
  let more=r.data.more
  while(more&&!c.signal.aborted){
   const {data}=await api.get(path+'/products',{signal:c.signal,params:{before:rows.at(-1)._id}})
   rows.push(...data.data)
   more=data.more
  }
  if(!c.signal.aborted){
   const choices=r.data.fulfillmentMethods||['arrange','pickup','delivery']
   setMethods(choices)
   setFulfillmentMethod(value=>choices.includes(value)?value:choices[0])
   setProducts(rows);setEarnRate(r.data.earnPercent||0);setCashOptions(r.data.cash||{});setSlots(r.data.slots||[]);setTestEnabled(r.data.testCheckout===true);setMode(r.data.storeMode||'manual');setOnlineCheckout(r.data.onlineCheckout===true);setDeliveryPricing(r.data.deliveryPricing===true);setReturnWindowDays(Number(r.data.returnWindowDays)||0)}}).catch(e=>{if(!c.signal.aborted){setProducts([]);if(e.response?.status!==404)setError('Store temporarily unavailable.')}});return()=>c.abort()},[path])
 const selected=(products||[]).filter(p=>cart[p._id]>0)
 const shown=filterStoreProducts(savedOnly?(products||[]).filter(p=>savedIds.includes(p._id)):products,query,sort,category)
 const groups=groupStoreProducts(shown)
 const focused=products?.find(p=>p._id===detail)
 useEffect(()=>{onCount?.(Object.values(cart).reduce((sum,n)=>sum+n,0))},[cart,onCount])
 const missing=products&&selected.length!==Object.keys(cart).length
 const unavailable=missing||selected.some(p=>!p.inStock)
 const count=selected.reduce((n,p)=>n+cart[p._id],0)
 const total=selected.reduce((n,p)=>n+p.priceMinor*cart[p._id],0)
 const cash=!!(!test&&payCash&&cashOptions[fulfillmentMethod])
 const eligible=!!(buyer&&earnRate&&!test&&(cash||mode==='online'))
 const quoteInput={...(eligible&&join?{joinRewards:true,pointsUsed:Number(points)}:{}),...(cash?{cash:true}:{}),...(slot&&fulfillmentMethod==='delivery'?{slot}:{}),items:selected.map(p=>({productId:p._id,quantity:cart[p._id]})),fulfillmentMethod,...(coupon.trim()?{couponCode:coupon.trim().toUpperCase()}:{}),...(fulfillmentMethod==='delivery'&&pin.trim()?{deliveryPin:pin.trim()}:{})}
 const quoteKey=JSON.stringify([quoteInput,buyer])
 const currentQuote=quote?.key===quoteKey?quote.data:null
 const needsQuote=Boolean((eligible&&join)||cash||coupon.trim()||deliveryPricing&&fulfillmentMethod==='delivery')
 async function reviewTotal(){
  if(!begin())return
  try{const r=await api.post(path+'/quote',quoteInput,buyer?{headers:{'X-Store-Session':buyer}}:{});setQuote({key:quoteKey,data:r.data.data})}
  catch(e){setQuote(null);setError(e.response?.data?.message||'Unable to calculate your total.')}
  finally{end()}
 }
 function reorder(items){
  if(!products||busy||reference)return 'Wait for the shop to finish loading.'
  const next={...cart}
  for(const item of items){
   const product=products.find(p=>p._id===item.productId)
   if(!product?.inStock)return item.name+' unavailable. Cart unchanged.'
   const quantity=(next[item.productId]||0)+item.quantity
   if(quantity>100)return 'Limit of 100 per product. Cart unchanged.'
   next[item.productId]=quantity
  }
  if(Object.keys(next).length>20)return 'Limit of 20 products. Cart unchanged.'
  setCart(next)
  return 'Added to cart. Review current prices and quantities before ordering.'
 }
 function change(id,delta){setCart(c=>{const next=Object.fromEntries(Object.entries(c).filter(([key])=>products?.some(p=>p._id===key)));const quantity=Math.max(0,Math.min(100,(c[id]||0)+delta));if(quantity)next[id]=quantity;else delete next[id];return next})}
 function begin(){if(locked.current)return false;locked.current=true;setBusy(true);setError('');return true}
 function end(){locked.current=false;setBusy(false)}
 function accept(data){reminder(false);setOrder(data);setCart({});setPending(null)}
 async function sendOrder(payload){
  if(!begin())return
  try{const r=await api.post(path+'/orders',payload,buyer?{headers:{'X-Store-Session':buyer}}:{});accept(r.data.data)}
  catch(e){if(e.response?.status===400||['STORE_STOCK','STORE_METHOD'].includes(e.response?.data?.code)){setQuote(null);writeReference(storageKey,'');setReference('');setPending(null)}setError(e.response?.data?.message||'Order confirmation unavailable. Retry this same order or check its status.')}
  finally{end()}
 }
 function checkout(e){
  e.preventDefault();if(reference||!selected.length||unavailable||selected.length>20||locked.current||needsQuote&&!currentQuote||(!cash&&!test&&mode==='online'&&!onlineCheckout))return
  const form=new FormData(e.currentTarget),id=visitId()
  const payload={reference:id,visit,name:form.get('name'),phone:String(form.get('phone')||'').replace(/[\s()-]/g,''),consent:form.has('consent'),testOrder:test,onlinePayment:!cash&&!test&&mode==='online',...(fulfillmentMethod!=='arrange'?{fulfillmentMethod,deliveryAddress:fulfillmentMethod==='delivery'?String(form.get('deliveryAddress')||'').trim():''}:{}),...quoteInput,expectedTotalMinor:currentQuote?.totalMinor??total}
  setPending(payload);writeReference(storageKey,id);setReference(id);void sendOrder(payload)
 }
 async function checkStatus(){
  if(!reference||!begin())return
  try{
   const {data}=await api.post(path+'/orders/status',{reference},buyerRequest)
   accept(data.data)
   if(data.data.paymentMode==='live'||data.data.testOrder){const r=await api.post(path+'/payment/status',{reference},buyerRequest);accept(r.data.data)}
  }catch(e){setError(e.response?.data?.message||'Could not confirm status. Try again later.')}
  finally{end()}
 }
 async function pay(){
  if(!order||(!order.testOrder&&order.paymentMode!=='live')||order.paymentStatus!=='unpaid'||order.status==='cancelled'||!begin())return
  try{
   const Razorpay=await loadCheckout()
   const {data}=await api.post(path+'/payment/start',{reference},buyerRequest)
   accept(data.data)
   const c=data.checkout
   if(!c){end();return}
   if(!c.keyId?.startsWith(order.testOrder?'rzp_test_':'rzp_live_')||c.amount!==order.totalMinor||c.currency!==order.currency||!c.gatewayOrderId)throw Error('Unexpected payment details.')
   const popup=new Razorpay({key:c.keyId,amount:c.amount,currency:c.currency,order_id:c.gatewayOrderId,name,description:order.testOrder?'TEST payment · No real purchase':'Order '+reference,
    handler:async receipt=>{
     try{
      const r=await api.post(path+'/payment/verify',{reference,gatewayOrderId:receipt.razorpay_order_id,paymentId:receipt.razorpay_payment_id,signature:receipt.razorpay_signature},buyerRequest)
      accept(r.data.data)
      if(r.data.data.paymentStatus!=='paid')setError('Payment not confirmed. Check status.')
     }catch(e){setError(e.response?.data?.message||'Payment confirmation unavailable. Check status before paying again.')}
     finally{end()}
    },modal:{ondismiss:()=>{end();setError('Checkout closed. Check payment status before retrying.')}}})
   popup.on('payment.failed',()=>{setError('Payment failed. Close checkout and check status before retrying.')})
   popup.open()
  }catch(e){end();setError(e.response?.data?.message||e.message||'Checkout unavailable.')}
 }
 function next(){writeReference(storageKey,'');setReference('');setOrder(null);setPending(null);setError('')}
 if(collection&&!reference&&section==='home'&&!detail){
  const words=collectionWords(collection.profile.studioLanguage)
  if(!products||error)return error?<div role="alert">{error} <button type="button" onClick={()=>window.location.reload()}>{words.retry}</button></div>:<p role="status">{words.loading}</p>
  return <Collection {...collection} products={products} cart={cart} change={change} ids={savedIds} toggle={toggleSaved}
   image={row=>row.hasPhoto?<img src={api.defaults.baseURL+path+'/products/'+encodeURIComponent(row._id)+'/photo'} alt={row.name} loading="lazy"/>:null}/>
 }
 if(!products&&!reference)return <p role="status">Loading shop…</p>
 if(!products?.length&&!error&&!reference&&section!=='cart'&&section!=='account')return <p>No products are currently available. Contact the business for details.</p>
 return <section data-section={section} className="storefront pilot" aria-label="Shop" id="shop"><div className="store-heading"><div><h2>{section==='cart'?t('Your shopping cart','आपकी टोकरी','Aapka cart'):section==='account'?'My account':t('Shop','दुकान','Dukaan')}</h2><p>{section==='cart'?'Review your items and choose how you receive your order.':[methods.includes('delivery')&&cashOptions.delivery&&'Cash on delivery',methods.includes('pickup')&&cashOptions.pickup&&'Pay at pickup',methods.includes('delivery')&&deliveryPricing&&'Check delivery by PIN'].filter(Boolean).join(' · ')||'Shop directly from the store.'}</p></div><div className="store-actions"><select aria-label="Shopping language" value={language} onChange={e=>{setLanguage(e.target.value);try{localStorage.setItem('store-language',e.target.value)}catch{/* optional */}}}><option value="en">English</option><option value="hi">हिन्दी</option><option value="mix">Hinglish</option></select><Link className="store-link" to={shopUrl}>Shop</Link><Link className="store-link" to={cartUrl}><ShoppingBag size={16} aria-hidden="true"/> Cart ({count})</Link><Link className="store-link" to={trackUrl}>Track order</Link></div></div>
 {section!=='home'&&(!reference||section==='account')&&<ShopperAccount trackUrl={trackUrl} expanded={section==='account'} onReorder={reorder} onReward={code=>{
  if(section!=='cart')return 'Open Cart, then choose this reward in My account.'
  setCoupon(code);setQuote(null)
  return 'Code added. Check your total in the cart before ordering.'
 }} path={path} token={buyer} onSession={changeBuyer} onAddress={setAddress}/>}
 {section==='cart'&&buyer&&<p>{t('Use this account to check your payment, track delivery or request a return.','भुगतान, डिलीवरी और वापसी के लिए इसी खाते का उपयोग करें।','Payment, delivery aur return ke liye isi account ka use karein.')}</p>}
 {reference&&section!=='account'&&<Link to={'/p/'+encodeURIComponent(slug)+'/account'}>Open buyer account</Link>}
 {error&&<p className="store-notice" role="alert">{error}</p>}
 {reminders&&remindNow&&selected.length>0&&section!=='cart'&&!reference&&<aside className="store-order-card">
  <strong>Still in your cart · {money(total)}</strong><Link to={cartUrl}>Review {count} items at current prices</Link>
  <button type="button" onClick={()=>reminder(false)}>Turn off reminder</button></aside>}
 {missing&&<button type="button" onClick={()=>setCart(Object.fromEntries(selected.map(p=>[p._id,cart[p._id]])))}>Remove unavailable products</button>}
 {section==='account'?<Link to={shopUrl}>Browse products →</Link>:reference?<div className="store-confirmation" role="status">
 <h3>{order?order.testOrder?'Test order':'Order received':'Check order confirmation'}</h3><p>Reference: <strong className="store-reference">{reference}</strong></p><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(reference);setError('Order reference copied.')}catch{setError('Copy your reference from the text above.')}}}>Copy reference</button><p>Keep this reference to track your order later with your original mobile number.</p>
 {order?.updatesUrl&&<p><a href={order.updatesUrl} rel="noreferrer" target="_blank">{t('Get WhatsApp updates','WhatsApp पर अपडेट पाएँ','WhatsApp updates lein')}</a> · Send START from the order phone for status and one pickup reminder. Send STOP to unsubscribe.</p>}
 {order&&<><strong>{money(order.totalMinor)}</strong>{order.discountMinor>0&&<p>Discount: −{money(order.discountMinor)}</p>}{order.shippingMinor>0&&<p>Delivery: {money(order.shippingMinor)}</p>}<ol className="store-timeline">{orderProgress(order).map(step=><li key={step}>{step}</li>)}</ol><p>{order.testOrder?'TEST ONLY · ':''}{order.refundPending?'Refund pending · Do not pay again':order.paymentStatus==='paid'?(order.refundedMinor>0?'Partially refunded':'Payment verified'):order.paymentStatus==='refunded'?'Refund verified':order.status==='cancelled'?'Order cancelled':'Payment pending'}</p>{order.testOrder?<p>No actual sale, inventory movement or real payment takes place in test mode.</p>:<p>{order.cash?'Pay in cash on receipt. Track your order below.':order.paymentMode==='live'?'Save this reference. The business will arrange fulfilment after payment is verified.':'The business will contact you to arrange fulfilment and payment.'}</p>}</>}
 <div className="store-actions"><button disabled={busy} onClick={checkStatus}>Check status</button>{!order&&pending&&<button disabled={busy} onClick={()=>sendOrder(pending)}>Retry same order</button>}
 {order&&(order.testOrder?testEnabled:order.paymentMode==='live'&&onlineCheckout)&&order.paymentStatus==='unpaid'&&order.status!=='cancelled'&&<button className="store-primary" disabled={busy||['creating','review'].includes(order.paymentAttempt)} onClick={pay}>{order.testOrder?'Open test checkout':'Pay securely with Razorpay'}</button>}
 {order&&(order.paymentMode!=='live'||order.paymentStatus!=='unpaid'||order.status==='cancelled')&&<button disabled={busy} onClick={next}>Continue shopping</button>}</div>
 {order&&(order.testOrder||order.paymentMode==='live')&&['creating','review'].includes(order.paymentAttempt)&&<p>Payment setup requires merchant review. Keep this reference and contact the business.</p>}
 </div>:<fieldset disabled={busy}>
 {section!=='cart'&&<><button className="pilot-saved" type="button" aria-pressed={savedOnly} onClick={()=>{setSavedOnly(v=>!v);setQuery('');setCategory('')}}><Heart size={15} aria-hidden="true"/>{savedOnly?'Show all products':'Saved products ('+savedIds.length+')'}</button><p>Saved on this device.</p>{savedOnly&&<button type="button" disabled={!savedIds.length||!products?.some(p=>savedIds.includes(p._id)&&p.inStock&&!cart[p._id])||selected.length>=20} onClick={()=>setCart(previous=>{const next={...previous};let slots=20-(products||[]).filter(p=>next[p._id]>0).length;for(const p of products||[]){if(slots<=0)break;if(savedIds.includes(p._id)&&p.inStock&&!next[p._id]){next[p._id]=1;slots--}}return next})}>Add available saved items to cart</button>}<div className="store-categories" aria-label="Product categories">{['',...productCategories(products)].map(c=><button key={c} type="button" aria-pressed={category===c} onClick={()=>setCategory(c)}>{c||'All products'}</button>)}</div><div className="store-filters"><label>{t('Find a product','सामान खोजें','Product dhoondhein')}<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products…"/></label><label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name A–Z</option></select></label></div><p role="status">{groups.length} {groups.length===1?'product':'products'}{query?' found':''}</p>{detail&&<div className="product-focus"><Link to={shopUrl}>← All products</Link>{focused?<><div>{focused.hasPhoto&&<img className="store-photo" src={api.defaults.baseURL+path+'/products/'+focused._id+'/photo'} alt={focused.name}/>}<small>{productCategory(focused)} · {focused.sku}</small><h2>{productDisplayName(focused)}</h2><p>{focused.description}</p><strong>{money(focused.priceMinor)}</strong> <button type="button" className="store-primary" disabled={!focused.inStock||cart[detail]>=100||(!cart[detail]&&selected.length>=20)} onClick={()=>change(detail,1)}>{focused.inStock?'Add to cart':'Out of stock'}</button></div><h3>More in {productCategory(focused)}</h3></>:<p>Product unavailable</p>}</div>}<div className="store-grid">{(detail?groupStoreProducts(products.filter(p=>focused&&productCategory(p)===productCategory(focused)&&p._id!==focused._id)):groups).map(group=>{const p=group.options.find(option=>option._id===variantChoices[group.key])||group.options.find(option=>option.inStock)||group.options[0];return <article key={group.key}>{p.hasPhoto&&<img loading="lazy" className="store-photo" src={api.defaults.baseURL+path+'/products/'+encodeURIComponent(p._id)+'/photo'} alt={p.name}/>}<small>{productCategory(p)} · {p.sku}</small><h3><Link onClick={()=>window.scrollTo(0,0)} to={shopUrl+'?product='+p._id}>{group.name}</Link></h3>{p.variantLabel&&<label>Choose option<select aria-label={'Variant for '+group.name} value={p._id} onChange={e=>setVariantChoices(previous=>({...previous,[group.key]:e.target.value}))}>{group.options.map(option=><option key={option._id} value={option._id}>{option.variantLabel} · {money(option.priceMinor)}{option.inStock?'':' · Out of stock'}</option>)}</select></label>}<p>{p.description}</p><strong>{money(p.priceMinor)}</strong><button type="button" className="pilot-favorite" aria-label={(savedIds.includes(p._id)?'Remove from saved ':'Save for later ')+p.name} aria-pressed={savedIds.includes(p._id)} onClick={()=>toggleSaved(p._id)}><Heart size={17} fill={savedIds.includes(p._id)?'currentColor':'none'}/></button><button type="button" className="store-primary" disabled={!p.inStock||cart[p._id]>=100||(!cart[p._id]&&selected.length>=20)} onClick={()=>change(p._id,1)}>{p.inStock?(cart[p._id]?'Add another':t('Add to cart','टोकरी में डालें','Cart mein daalein')):'Out of stock'}</button>{cart[p._id]>0&&<div className="pilot-qty"><button aria-label={'Remove '+p.name} type="button" onClick={()=>change(p._id,-1)}>−</button><strong>{cart[p._id]}</strong><button aria-label={'Increase '+p.name} type="button" disabled={!p.inStock||cart[p._id]>=100} onClick={()=>change(p._id,1)}>+</button></div>}</article>})}</div>{!shown.length&&<p>No matching products. Try a different category or search.</p>}{selected.length>0&&<div className="store-cart-summary"><span>{count} {count===1?'item':'items'} · {money(total)}</span><Link className="store-link store-primary" to={cartUrl}>{t('View cart','टोकरी देखें','Cart dekhein')} →</Link></div>}</>}
 {section==='cart'&&(!selected.length?<div className="store-empty"><h3>Your cart is empty</h3><Link className="store-link" to={shopUrl}>Browse products</Link></div>:<form id="store-cart" onSubmit={checkout}><h3>Your cart</h3>{selected.map(p=><div className="store-line" key={p._id}><span>{productDisplayName(p)}</span><button type="button" aria-label={'Remove one '+productDisplayName(p)} onClick={()=>change(p._id,-1)}>−</button><span>{cart[p._id]}</span><button type="button" aria-label={'Add one '+productDisplayName(p)} onClick={()=>change(p._id,1)}>+</button><strong>{money(p.priceMinor*cart[p._id])}</strong></div>)}<h3>Product subtotal {money(total)}</h3><button type="button" onClick={()=>{setCart({});reminder(false)}}>Clear cart</button><Link className="store-link" to={shopUrl}>Continue shopping</Link>{unavailable&&<p role="alert">Some items are out of stock. Remove them before checkout.</p>}
 {testEnabled?<label><input type="checkbox" checked={test} onChange={e=>setTest(e.target.checked)}/> Simulate checkout in Razorpay TEST mode. No real payment or fulfilment.</label>:null}
 <p>{test?'Use test payment details only.':cash?'Pay the exact total when you receive your order.':mode==='online'?'Pay through this business’s own Razorpay account.':'The business will contact you for payment and fulfilment.'}</p><label>{t('Name','नाम','Naam')}<input name="name" required maxLength={100} autoComplete="name"/></label><PhoneField label={t('Mobile number','मोबाइल नंबर','Mobile number')} name="phone" required/><label>{t('How would you like to receive your order?','ऑर्डर कैसे लें?','Order kaise lena hai?')}<select value={fulfillmentMethod} onChange={e=>{setFulfillmentMethod(e.target.value);setPayCash(false);setSlot('');setPin('');setQuote(null)}}>
 {methods.includes('arrange')&&<option value="arrange">{t('Arrange with the business','दुकान से बात करके तय करें','Dukaan se tay karein')}</option>}
 {methods.includes('pickup')&&<option value="pickup">{t('Store pickup','दुकान से लें','Shop se lein')}</option>}
 {methods.includes('delivery')&&<option value="delivery">{t('Request delivery','घर पर मंगाएँ','Delivery chahiye')}</option>}
 </select></label>{fulfillmentMethod==='delivery'&&<label>{t('Delivery address','पता','Delivery ka pata')}<textarea value={address} onChange={e=>setAddress(e.target.value)} name="deliveryAddress" required maxLength={500} autoComplete="street-address" rows={3} placeholder="House, street, locality, city and PIN code"/></label>}{fulfillmentMethod==='delivery'&&deliveryPricing?<label>Delivery PIN code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,''))}/></label>:fulfillmentMethod==='delivery'&&<p>{t('Delivery availability and any extra charges must be agreed with the business.','डिलीवरी और शुल्क की पुष्टि दुकान से करें।','Delivery aur charges dukaan se confirm karein.')}</p>}
  {fulfillmentMethod==='delivery'&&slots.length>0&&<label>Preferred delivery window<select value={slot} onChange={e=>setSlot(e.target.value)}><option value="">Any time</option>{slots.map(s=><option key={s}>{s}</option>)}</select></label>}
  {!test&&cashOptions[fulfillmentMethod]&&<label>Payment<select value={cash?'cash':'default'} onChange={e=>setPayCash(e.target.value==='cash')}><option value="default">{mode==='online'?'Razorpay':'Arrange with merchant'}</option><option value="cash">{fulfillmentMethod==='pickup'?'Pay at pickup':'Cash on delivery'}</option></select></label>}
  {eligible&&<><label><input type="checkbox" checked={join} onChange={e=>setJoin(e.target.checked)}/> Earn {earnRate} points per ₹100 of paid products after delivery. Refunds reverse points.</label>
    {join&&<label>Use points · ₹1 each (see My account for balance)<input type="number" min="0" max="1000000" value={points} placeholder="0" onChange={e=>setPoints(e.target.value)}/></label>}</>}
  <label><input type="checkbox" checked={reminders} onChange={e=>reminder(e.target.checked,Date.now())}/> Remind me about this cart when I revisit this shop after an hour on this device.</label>
  <label>Coupon code (optional)<input value={coupon} maxLength={24} onChange={e=>setCoupon(e.target.value.toUpperCase())} placeholder="Enter offer code"/></label>
  {needsQuote&&<button type="button" onClick={reviewTotal} disabled={busy||!selected.length||unavailable}>Apply coupon / review total</button>}
  {currentQuote&&<div className="store-order-card"><span>Products {money(currentQuote.subtotalMinor)}</span><span>Discount −{money(currentQuote.discountMinor)}</span><span>Delivery {money(currentQuote.shippingMinor)}</span>{currentQuote.deliveryEstimate&&<span>Estimated delivery · {currentQuote.deliveryEstimate}</span>}<strong>Total {money(currentQuote.totalMinor)}</strong>{currentQuote.pointsEarned!=null&&<span>Points used {currentQuote.pointsUsed} · Potential earnings {currentQuote.pointsEarned}</span>}</div>}{returnWindowDays>0&&<p>Return requests accepted for {returnWindowDays} days after delivery. Subject to merchant review.</p>}<label><input type="checkbox" name="consent" required/> Share my details with this business to process my order.</label>{!cash&&!test&&mode==='online'&&!onlineCheckout&&<p role="status">Online checkout is temporarily unavailable. Contact this business.</p>}<button className="store-primary" type="submit" disabled={unavailable||needsQuote&&!currentQuote||(!cash&&!test&&mode==='online'&&!onlineCheckout)}>{busy?'Submitting…':test?'Create test order':cash?t('Place cash order','नकद ऑर्डर करें','Cash order karein'):mode==='online'?t('Place order and pay','भुगतान करें','Pay karein'):t('Place order','ऑर्डर करें','Order karein')}</button></form>)}
 </fieldset>}</section>
}
