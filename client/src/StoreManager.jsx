import Wholesale from './v2/Wholesale'
import OrderInbox from './v2/OrderInbox'
import {ProductAgent} from './studio/Compose'
import OrderOperations from './OrderOperations'
import {packingList} from './merchantTasks.mjs'
import InventoryHistory from './InventoryHistory'
import {useEffect,useState} from 'react'
import BulkProductImport from './BulkProductImport'
import StorePricingSettings from './StorePricingSettings'
import api from './src/services/api'
import './storefront.css'
import {productDisplayName} from './experienceTools.mjs'
import {prepareImage} from './siteTools.mjs'
const empty={hsn:'',rate:'0',exclusive:false,sku:'',name:'',category:'',variantGroup:'',variantLabel:'',description:'',price:'',stock:'0',active:false,photo:''}
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(n/100)
function printDispatch(order) {
 const slip=window.open('', '_blank', 'width=560,height=720')
 if(!slip){window.alert('Allow pop-ups to print the dispatch slip.');return}
 slip.opener=null
 const doc=slip.document
 doc.title='Dispatch slip'
 doc.body.style.cssText='font:16px/1.5 system-ui;margin:24px;overflow-wrap:anywhere'
 function add(tag,value){
  const element=doc.createElement(tag)
  element.textContent=value
  doc.body.append(element)
  return element
 }
 add('h2',order.fulfillmentMethod==='pickup'?'Customer pickup':'Dispatch slip')
 add('strong',order.reference)
 add('h3',order.customerName)
 add('div',order.customerPhone)
 if(order.deliveryAddress)add('div',order.deliveryAddress).style.whiteSpace='pre-wrap'
 if(order.deliveryPin)add('div','PIN '+order.deliveryPin)
 add('hr','')
 for(const item of order.items)add('p',item.quantity+' × '+productDisplayName(item)+' · '+item.sku)
 add('hr','')
 add('small','Packing copy only. Not a tax invoice or prepaid courier label.')
 slip.focus()
 slip.print()
}

export default function StoreManager({path,initialView='overview'}){
 const [view,setView]=useState(initialView)
 const [more,setMore]=useState({})
 async function older(kind){
  if(loading)return
  const rows=kind==='orders'?orders:products
  setLoading(true)
  try{
   const {data}=await api.get(path+'/'+kind,{params:{before:rows.at(-1)._id}})
   const update=kind==='orders'?setOrders:setProducts
   update(current=>[...current,...data.data])
   setMore(previous=>({...previous,[kind]:data.more}))
  }catch{setNote('Could not load more. Retry.')}
  finally{setLoading(false)}
 }
 const [inventoryQuery,setInventoryQuery]=useState(''),[inventoryFilter,setInventoryFilter]=useState('all')
 const [orderQuery,setOrderQuery]=useState(''),[orderFilter,setOrderFilter]=useState('all')
 const [insights,setInsights]=useState(null),[days,setDays]=useState(30)
 const [products,setProducts]=useState([]),[orders,setOrders]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[version,setVersion]=useState(null),[busy,setBusy]=useState(false),[note,setNote]=useState(''),[revision,refresh]=useState(0),[loading,setLoading]=useState(true)
 useEffect(()=>{const c=new AbortController();Promise.all([api.get(path+'/products',{signal:c.signal}),api.get(path+'/orders',{signal:c.signal})]).then(([p,o])=>{if(!c.signal.aborted){setProducts(p.data.data);setOrders(o.data.data);setMore({wholesale:p.data.wholesale,updates:o.data.deliveryUpdates,carrier:o.data.carrierEnabled,products:p.data.more,orders:o.data.more})}}).catch(e=>{if(!c.signal.aborted)setNote(e.response?.data?.message||'Could not load store.')}).finally(()=>{if(!c.signal.aborted)setLoading(false)});return()=>c.abort()},[path,revision])
 useEffect(()=>{const c=new AbortController();api.get(path+'/store-insights',{params:{days},signal:c.signal}).then(r=>{if(!c.signal.aborted)setInsights(r.data.data)}).catch(()=>{});return()=>c.abort()},[path,days,revision])
 async function transition(o,status){
  if(busy||!confirm('Change order status to '+status+'?'))return
  setBusy(true);setNote('')
  try{await api.patch(path+'/orders/'+o._id+'/status',{status});setNote('Order updated.');reload()}
  catch(e){setNote(e.response?.data?.message||'Order update failed.')}
  finally{setBusy(false)}
 }
 async function returnAction(o,action,options={}){
  if(busy||!confirm('Confirm return action: '+action+'?'))return
  setBusy(true);setNote('')
  try{await api.patch(path+'/orders/'+o._id+'/return',{action,...options});setNote('Return updated.');reload()}
  catch(e){setNote(e.response?.data?.message||'Unable to update return.')}
  finally{setBusy(false)}
 }
 async function progress(o,value){if(busy)return;setBusy(true);setNote('');try{await api.patch(path+'/orders/'+o._id+'/progress',{progress:value});setNote('Delivery progress updated.');reload()}catch(e){setNote(e.response?.data?.message||'Unable to update progress.')}finally{setBusy(false)}}
 function reload(){setLoading(true);setInsights(null);refresh(n=>n+1)}
 function field(k,v){setForm(f=>({...f,[k]:v}))}
 async function reconcile(o){
  if(busy)return
  setBusy(true);setNote('')
  try{const r=await api.post(path+'/orders/'+o._id+'/reconcile');setNote(r.data.data.refundPending?'Refund pending. Keep this order on hold.':'Verified payment status: '+r.data.data.paymentStatus);reload()}
  catch(e){setNote(e.response?.data?.message||'Reconciliation failed.')}
  finally{setBusy(false)}
 }
 async function editProduct(p){
  if(busy)return
  setBusy(true);setNote('')
  try{const {data}=await api.get(path+'/products/'+p._id);const item=data.data;setEditing(item._id);setVersion(item.updatedAt);setForm({hsn:item.tax?.hsn||'',rate:String((item.tax?.rateBps||0)/100),exclusive:false,sku:item.sku,name:item.name,category:item.category||'',variantGroup:item.variantGroup||'',variantLabel:item.variantLabel||'',description:item.description||'',price:String(item.priceMinor/100),stock:String(item.stock),active:item.active,photo:item.photo||''})}
  catch{setNote('Could not load this product.')}
  finally{setBusy(false)}
 }
 async function upload(e){
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  setBusy(true);setNote('')
  try{field('photo',await prepareImage(file,false))}catch(err){setNote(err.message||'Could not prepare photo.')}
  finally{setBusy(false)}
 }
 async function save(e){
  e.preventDefault();if(busy)return
  const tax=form.hsn?{hsn:form.hsn,rateBps:Math.round(Number(form.rate)*100)}:null
  const baseMinor=Math.round(Number(form.price)*100)
  const priceMinor=baseMinor+(tax&&form.exclusive?Math.round(baseMinor*tax.rateBps/10000):0),stock=Number(form.stock)
  if(!form.price.trim()||!Number.isSafeInteger(priceMinor)||priceMinor<0||!Number.isSafeInteger(stock)||stock<0)return setNote('Enter valid price and stock.')
  if(Boolean(form.variantGroup.trim())!==Boolean(form.variantLabel.trim()))return setNote('Enter both product group and variant option, or leave both blank.')
  setBusy(true);setNote('')
  try{
   const data={tax,name:form.name,category:form.category,variantGroup:form.variantGroup,variantLabel:form.variantLabel,description:form.description,priceMinor,stock,active:form.active,photo:form.photo}
   if(editing)await api.patch(path+'/products/'+editing,{...data,expectedUpdatedAt:version})
   else await api.post(path+'/products',{...data,sku:form.sku})
   setForm(empty);setEditing(null);setVersion(null);setNote('Product saved.');reload()
  }catch(e){setNote(e.response?.data?.message||'Product could not be saved.')}
  finally{setBusy(false)}
 }
 const packing=packingList(orders)
 return <section className="gh-panel storefront"><h2>Store management</h2><OrderInbox path={path} key={path} onChange={reload}/><p>Choose what you want to do today.</p><div className="store-owner-nav" role="group" aria-label="Store management sections">{[['overview','Overview'],['products','Products'],['orders','Orders'],['offers','Offers & delivery']].map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>setView(id)}>{label}{id==='orders'&&orders.filter(o=>o.status==='pending'&&!o.testOrder).length>0?' ('+orders.filter(o=>o.status==='pending'&&!o.testOrder).length+')':''}</button>)}</div><div hidden={view!=='overview'}> {insights?.today&&<section className="pilot-today">
  <small>Today’s orders · India time</small><h3>{money(insights.today.paidMinor)} net paid</h3>
  <p>{insights.today.orders} orders placed since midnight. Excludes test orders.</p>
  <div className="store-actions">{[['pending','Accept orders'],['confirmed','Pack & dispatch'],['unpaid','Collect payment'],['courier','Reconcile COD'],['returns','Review returns']].map(([filter,label])=><button key={filter} onClick={()=>{setOrderFilter(filter);setOrderQuery('');setView('orders')}}>{label}</button>)}</div>
  <details><summary>Paid customers · all time</summary>
   <p>Signed-in buyers with fulfilled, paid orders. Active returns are excluded.</p>
   {['first','repeat'].map(key=>{
    const group=insights.segments?.find(x=>x._id===key)
    return <p key={key}>{key==='first'?'One purchase':'Repeat purchases'} · {group?.buyers||0} buyers · {money(group?.net||0)} net</p>
   })}
  </details>
 </section>}
 <label>Order reporting period<select value={days} onChange={e=>{setInsights(null);setDays(Number(e.target.value))}}>{[7,30,90].map(d=><option key={d} value={d}>Last {d} days</option>)}</select></label>{insights?<div className="store-grid">{[['Net paid',money(insights.orders.paidMinor)],['Refunds',money(insights.orders.refundedMinor||0)],['Courier COD to reconcile',money(insights.orders.courierDueMinor||0)],['Unpaid order value',money(insights.orders.unpaidMinor)],['Orders',insights.orders.orders],['Fulfilled',insights.orders.fulfilled],['Active products',insights.inventory.active],['Low stock products',insights.inventory.lowStock]].map(([label,value])=><article key={label}><small>{label}</small><strong>{value}</strong></article>)}</div>:<p>Store insights loading or unavailable.</p>}<div className="store-actions"><button type="button" onClick={()=>setView('products')}>Manage products</button><button type="button" onClick={()=>{setInventoryQuery('');setInventoryFilter('low');setView('products')}}>Review low stock</button><button type="button" onClick={()=>{setInventoryQuery('');setInventoryFilter('out');setView('products')}}>Review out of stock</button><button type="button" onClick={()=>setView('orders')}>Manage orders</button><button type="button" onClick={()=>{setOrderQuery('');setOrderFilter('pending');setView('orders')}}>Review pending orders</button><button type="button" onClick={()=>setView('offers')}>Set an offer</button></div></div><button disabled={busy||loading} onClick={()=>reload()}>Refresh store</button><p role="status">{loading?'Loading store…':note}</p>
 <div hidden={view!=='products'}><p>Active products are visible on your published premium website. Stock changes affect new orders immediately.</p>
 <form onSubmit={save}><fieldset disabled={busy||loading}><h3>{editing?'Edit product':'Add product'}</h3>
 <label>SKU<input required maxLength={80} disabled={!!editing} value={form.sku} onChange={e=>field('sku',e.target.value)}/></label>
 <label>Product name<input required maxLength={150} value={form.name} onChange={e=>field('name',e.target.value)}/></label>
 <label>Product category<input maxLength={80} value={form.category} onChange={e=>field('category',e.target.value)} list="product-categories" placeholder="e.g. Grocery, Dairy, Snacks"/></label><datalist id="product-categories">{[...new Set(products.map(p=>p.category).filter(Boolean))].map(c=><option key={c} value={c}/>)}</datalist><label>Description<textarea name="productDescription" maxLength={700} value={form.description} onChange={e=>field('description',e.target.value)}/></label>
 <ProductAgent {...{form,path,field}}/>
 <details open={Boolean(form.variantGroup||form.variantLabel)}><summary>Product variants (optional)</summary><p>Use the same group name for every size, colour or pack. Each option needs its own SKU, price and stock.</p><label>Product group<input maxLength={120} value={form.variantGroup} onChange={e=>field('variantGroup',e.target.value)} placeholder="e.g. Cotton T-shirt" list="variant-groups"/></label><datalist id="variant-groups">{[...new Set(products.map(p=>p.variantGroup).filter(Boolean))].map(name=><option key={name} value={name}/>)}</datalist><label>Variant option<input maxLength={80} value={form.variantLabel} onChange={e=>field('variantLabel',e.target.value)} placeholder="e.g. Blue / XL"/></label></details>
 <details><summary>Product GST (optional)</summary>
 <label>HSN / SAC<input inputMode="numeric" pattern="[0-9]{4}([0-9]{2}){0,2}" value={form.hsn} onChange={e=>field('hsn',e.target.value)}/></label>
 {form.hsn&&<><label>GST (%)<input type="number" min="0" max="100" required step=".01" value={form.rate} onChange={e=>field('rate',e.target.value)}/></label>
 <label><input type="checkbox" checked={form.exclusive} onChange={e=>field('exclusive',e.target.checked)}/> Add GST to the entered price once</label>
 <small>Saved and displayed prices always include GST. Existing prices already include tax.</small></>}
 </details>
 <label>Price (₹)<input type="number" required min="0" max="1000000" step="0.01" value={form.price} onChange={e=>field('price',e.target.value)}/></label>
 <label>Product photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>{form.photo&&<><img className="store-manager-photo" src={form.photo} alt="Product preview"/><button type="button" onClick={()=>field('photo','')}>Remove photo</button></>}
 <label>Available stock<input type="number" required min="0" max="1000000" step="1" value={form.stock} onChange={e=>field('stock',e.target.value)}/></label>
 <label><input type="checkbox" checked={form.active} onChange={e=>field('active',e.target.checked)}/> Active in public store</label>
 <button type="submit">{busy?'Saving…':'Save product'}</button>{editing&&<button type="button" onClick={()=>{setEditing(null);setForm(empty)}}>Cancel edit</button>}</fieldset></form>
 {more.wholesale&&<Wholesale key={path} {...{path,products}}/>}
 <BulkProductImport path={path} onImported={reload}/>
 <h3>Inventory</h3>{more.products&&<button disabled={loading} onClick={()=>older('products')}>Load older products</button>}<InventoryHistory key={path+':'+revision} path={path}/><div className="store-grid" aria-label="Inventory summary">{[['Active products',products.filter(p=>p.active).length],['Low stock',products.filter(p=>p.active&&p.stock>0&&p.stock<=5).length],['Out of stock',products.filter(p=>p.active&&p.stock===0).length],['Inactive products',products.filter(p=>!p.active).length]].map(([label,value])=><article key={label}><small>{label}</small><strong>{loading?'…':value}</strong></article>)}</div><p>Summary covers the products currently loaded. Low stock means 1–5 units remaining.</p><div className="store-filters"><label>Find a product<input type="search" value={inventoryQuery} onChange={e=>setInventoryQuery(e.target.value)} placeholder="Name, SKU or category"/></label><label>Stock filter<select value={inventoryFilter} onChange={e=>setInventoryFilter(e.target.value)}><option value="all">All products</option><option value="low">Low stock (1–5)</option><option value="out">Out of stock</option><option value="inactive">Inactive</option></select></label></div><div className="store-grid">{products.filter(p=>[p.name,p.sku,p.category,p.variantGroup,p.variantLabel].filter(Boolean).join(' ').toLowerCase().includes(inventoryQuery.trim().toLowerCase())&&(inventoryFilter==='all'||inventoryFilter==='low'&&p.stock>0&&p.stock<=5||inventoryFilter==='out'&&p.stock===0||inventoryFilter==='inactive'&&!p.active)).map(p=><article key={p._id}><small>{p.category||'General'} · {p.sku}</small><strong>{productDisplayName(p)}</strong>{p.variantGroup&&<small>Group: {p.variantGroup}</small>}<span>{money(p.priceMinor)} · {p.stock} in stock</span><span>{p.active?'Active':'Inactive'}</span><button disabled={busy||loading} onClick={()=>editProduct(p)}>Edit</button></article>)}</div>{!loading&&!products.length&&<p>No products yet.</p>}
 </div><div hidden={view!=='orders'}><h3>Recent orders</h3>{more.orders&&<button disabled={loading} onClick={()=>older('orders')}>Load older orders</button>}<details><summary>Pack now · {packing.reduce((sum,item)=>sum+item.quantity,0)} units</summary>
 <p>Confirmed orders still preparing in the loaded orders, independent of search. Excludes tests, refunds and unpaid online orders.</p>
 {!packing.length && <p>No items to pack.</p>}
 {packing.map(item=><div className="store-order-card" key={item.key}><strong>{item.quantity} × {productDisplayName(item)}</strong><span>SKU {item.sku}</span></div>)}
 </details><div className="store-filters"><label>Search orders<input type="search" placeholder="Reference, customer or product" value={orderQuery} onChange={e=>setOrderQuery(e.target.value)}/></label><label>Order status<select value={orderFilter} onChange={e=>setOrderFilter(e.target.value)}>{['all','pending','confirmed','fulfilled','cancelled','returns','courier','unpaid'].map(v=><option key={v} value={v}>{v}</option>)}</select></label></div><p>Showing {orders.length} orders. Search and filters apply to loaded orders. Test transactions are excluded from real sales and inventory. Refund gateway payments in your own Razorpay dashboard, then reconcile here. Online orders must be verified paid before fulfilment; stock remains reserved if a gateway attempt is unresolved.</p><div className="store-grid">{orders.filter(o=>(orderFilter==='all'||o.status===orderFilter||orderFilter==='returns'&&['requested','approved','received'].includes(o.returnRequest?.status)||orderFilter==='courier'&&['pending','discrepancy'].includes(o.remittance)||orderFilter==='unpaid'&&!o.testOrder&&o.paymentStatus==='unpaid'&&o.status!=='cancelled')&&[o.reference,o.customerName,o.customerPhone,...o.items.map(productDisplayName)].join(' ').toLowerCase().includes(orderQuery.trim().toLowerCase())).map(o=><article key={o._id}><small>{o.reference}</small><OrderOperations updates={more.updates} carrier={more.carrier} order={o} path={path} reload={reload}/>{o.testOrder&&<span className="store-test">TEST ORDER · no fulfilment</span>}<strong>{o.customerName}</strong><span>{o.customerPhone}</span><span>Fulfilment: {o.fulfillmentMethod||'arrange'} · {o.deliveryProgress||'preparing'}</span>{o.deliveryAddress&&<p>Delivery address: {o.deliveryAddress}</p>}{o.status==='confirmed'&&!o.testOrder&&o.paymentMode!=='test'&&o.paymentStatus!=='refunded'&&(o.paymentMode!=='live'||o.paymentStatus==='paid')&&<button type="button" onClick={()=>printDispatch(o)}>Print packing slip</button>}{o.returnRequest&&<div className="store-order-card"><strong>Return: {o.returnRequest.status}</strong><p>{o.returnRequest.reason}</p>{o.returnRequest.status==='requested'&&<><button disabled={busy} onClick={()=>returnAction(o,'approve')}>Approve return</button><button disabled={busy} onClick={()=>returnAction(o,'reject')}>Reject return</button></>}{o.returnRequest.status==='approved'&&<><button disabled={busy} onClick={()=>returnAction(o,'receive',{restock:true})}>Items received · restore stock</button><button disabled={busy} onClick={()=>returnAction(o,'receive',{restock:false})}>Items received · do not restock</button></>}{o.returnRequest.status==='received'&&<><p>{o.returnRequest.exchange?'Confirm replacement handover to close.':o.cash?'Record the cash refund before closing.':o.paymentMode==='live'?'Reconcile the requested refund before closing.':'Confirm that any manual payment or refund has been resolved.'}</p><button disabled={busy||o.refundPending||(o.cash||o.paymentMode==='live')&&(o.refundedMinor||0)!==(o.returnRequest.refundMinor??o.totalMinor)} onClick={()=>returnAction(o,'close',{manualResolved:!!o.returnRequest.exchange||o.paymentMode!=='live'})}>Close return</button></>}</div>}{o.feedback&&<div className="store-feedback"><strong>Customer feedback: {o.feedback.rating}/5</strong><p>{o.feedback.comment}</p></div>}<span>{money(o.totalMinor)} · {o.status} · {o.paymentStatus}</span>{o.couponCode&&<small>Coupon {o.couponCode} · −{money(o.discountMinor)}</small>}{o.shippingMinor>0&&<small>Delivery {money(o.shippingMinor)}</small>}{o.deliveryPin&&<small>PIN {o.deliveryPin}</small>}{o.items.map(i=><span key={i.productId}>{productDisplayName(i)} × {i.quantity}</span>)}{(o.testOrder||o.paymentMode==='live')?<><span>{o.refundPending?'Refund pending · Do not dispatch':o.paymentAttempt||'Not initiated'}</span>{o.refundedMinor>0&&<span>Refunded: {money(o.refundedMinor)}</span>}<button disabled={busy||!o.gatewayOrderId} onClick={()=>reconcile(o)}>Check payment / refund</button></>:null}{!o.testOrder&&o.status==='pending'&&(o.paymentMode!=='live'||o.paymentStatus==='paid'&&!o.refundPending&&!o.refundedMinor)&&<button disabled={busy} onClick={()=>transition(o,'confirmed')}>Confirm order</button>}{!o.testOrder&&o.status==='confirmed'&&(o.paymentMode!=='live'||o.paymentStatus==='paid'&&!o.refundPending&&!o.refundedMinor)&&<><div className="store-actions">{(!o.deliveryProgress||o.deliveryProgress==='preparing')&&<>{o.fulfillmentMethod!=='delivery'&&<button disabled={busy} onClick={()=>progress(o,'ready')}>Ready for pickup</button>}{o.fulfillmentMethod!=='pickup'&&<button disabled={busy} onClick={()=>progress(o,'dispatched')}>Mark dispatched</button>}</>}{o.deliveryProgress==='dispatched'&&<button disabled={busy} onClick={()=>progress(o,'outForDelivery')}>Out for delivery</button>}</div>{!o.cash&&<button disabled={busy} onClick={()=>transition(o,'fulfilled')}>Mark delivered / collected</button>}</>}{!o.testOrder&&!(o.cash&&['dispatched','outForDelivery'].includes(o.deliveryProgress))&&['pending','confirmed'].includes(o.status)&&o.paymentStatus!=='paid'&&(o.paymentMode!=='live'||o.paymentStatus==='refunded'||o.status==='pending'&&!o.paymentAttempt&&!o.gatewayOrderId)&&<button disabled={busy} onClick={()=>transition(o,'cancelled')}>Cancel and restore stock</button>}</article>)}</div>{!loading&&!orders.length&&<p>No orders yet.</p>}
 </div><div hidden={view!=='offers'}><StorePricingSettings path={path}/></div>
 </section>
}
