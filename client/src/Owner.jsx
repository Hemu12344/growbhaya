import PilotReview from './owner/PilotReview'
import DashboardRequests from './owner/DashboardRequests'
import { scheduleEffect } from './scheduleEffect.js'
import {useEffect,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {ResponsiveContainer,CartesianGrid,LineChart,Line,XAxis,YAxis,Tooltip,Legend} from 'recharts'
import api from './src/services/api'
import PlatformAdmin from './src/pages/PlatformAdmin'
import { Theme } from './src/Site'
import Operations from './owner/Operations'
import { useSite } from './siteState'
const rupee=n=>'₹'+(n/100).toLocaleString('en-IN')
const date=s=>s?new Date(s).toLocaleString('en-IN'):'—'
function Directory({tab}){
 const [q,setQ]=useState(''),[page,P]=useState(1),[result,R]=useState(null),[err,E]=useState('')
 const [version,V]=useState(0),[notice,N]=useState('')
 async function manage(r,action){
 const reason=prompt('Confirm '+action+' for '+r.email+' across all workspaces. Enter an audit reason (8–500 characters).')
 if(!reason)return
 try{await api.patch('/platform/customers/'+r._id,{action,reason});V(v=>v+1);N('Recorded '+action+' for '+r.email)}catch(e){N(e.response?.data?.message||'Update failed')}
 }
 const customers=tab==='Customers'
 useEffect(() => scheduleEffect(()=>{let ok=true;R(null);E('');const id=setTimeout(()=>api.get('/platform/'+tab.toLowerCase(),{params:{q,page}}).then(({data})=>{if(ok)R(data)}).catch(()=>{if(ok)E('Directory unavailable')}),250);return()=>{ok=false;clearTimeout(id)}}),[tab,q,page,version])
 return <section className="surfaceV"><input type="search" placeholder={customers?'Search email, name or workspace ID':'Search payment ID, order ID, workspace ID, plan or status'} aria-label="Search records" value={q} onChange={e=>{setQ(e.target.value);P(1)}}/>
 <p role="status">{notice}</p>{result?<><div className="ri-table-wrap"><table className="ri-table"><thead><tr>{(customers?['Customer','Joined / last login','Workspace · role · membership','Usage by UTC month']:['Workspace','Order / payment','Plan','Amount','Status','Created']).map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{result.rows.map(r=><tr key={r._id}>{customers?<><td><b>{r.name}</b><br/>{r.email}<br/> {r.status} · {r.emailVerified?'verified':'unverified'}{r.platformRole==='user'&&<div className="lang"><button onClick={()=>manage(r,'revoke')}>Sign out everywhere</button><button onClick={()=>manage(r,r.status==='active'?'suspend':'restore')}>{r.status==='active'?'Suspend':'Restore'}</button></div>}</td><td>{date(r.createdAt)}<br/>{date(r.lastLoginAt)}</td><td>{r.memberships.map((m,i)=><p key={i}>{m.workspace?.name} · {m.role} · {m.status}<br/><small>{m.workspace?._id} · {m.workspace?.plan}</small></p>)}</td><td>{r.memberships.map(({workspace:w},i)=><p key={i}>{w?.name} · {w?.usagePeriodKey||'—'} · {w?.monthlyScansUsed||0} scans · {w?.monthlyResponsesUsed||0} responses</p>)}</td></>:<><td>{r.workspaceId?.name}</td><td>{r.providerOrderId}<br/>{r.providerPaymentId}</td><td>{r.plan}</td><td>{rupee(r.amount)}</td><td>{r.mode} · {r.status}</td><td>{date(r.createdAt)}</td></>}</tr>)}</tbody></table></div><div className="spread"><button disabled={page===1} onClick={()=>P(page-1)}>← Previous</button>{result.total} records · Page {page}<button disabled={page*25>=result.total} onClick={()=>P(page+1)}>Next →</button></div></>:<p>{err||'Loading…'}</p>}</section>
}
function Editor({site}){
 const [form,F]=useState(site.content),[key,K]=useState('overview'),[status,S]=useState(''),[busy,B]=useState(false)
 const update=(k,v)=>{F({...form,[k]:v});S('Unpublished changes')}
 const selected=form.pages[key]
 const change=(k,v)=>update('pages',{...form.pages,[key]:{...selected,[k]:v}})
 async function save(e){e.preventDefault();if(!confirm('Publish these changes to all workspaces?'))return;B(true);try{await api.put('/platform/site',{revision:site.revision,content:form});window.dispatchEvent(new Event('published'));S('Published')}catch(e){S(e.response?.data?.message||'Publish failed')}finally{B(false)}}
 return <form onSubmit={save} className="editV"><section className="surfaceV"><h2>Homepage</h2>{[['headline','Headline',95],['description','Description',320],['cta','Trial button',35],['announcement','Site announcement',180]].map(([k,t,max])=><label key={k}>{t}<textarea rows={k==='description'?4:2} value={form[k]} maxLength={max} required={k!=='announcement'} onChange={e=>update(k,e.target.value)}/></label>)}
 <h3>Customer testimonials</h3><small>Publish only with customer permission. Remove a quote to withdraw it.</small>
 {form.testimonials?.map((t,i)=><fieldset key={i}>{['author','quote','approved'].map(k=><label key={k}>{k==='approved'?'Permission confirmed':k==='author'?'Name and company':'Exact quote'}<input required type={k==='approved'?'checkbox':'text'} value={k==='approved'?undefined:t[k]} checked={k==='approved'?t[k]:undefined} maxLength={k==='author'?90:300} onChange={e=>update('testimonials',form.testimonials.map((x,j)=>i===j?{...x,[k]:k==='approved'?e.target.checked:e.target.value}:x))}/></label>)}<button type="button" onClick={()=>update('testimonials',form.testimonials.filter((_,j)=>j!==i))}>Remove</button></fieldset>)}
 <button type="button" className="secondary-button" disabled={form.testimonials?.length>=6} onClick={()=>update('testimonials',[...(form.testimonials||[]),{author:'',quote:'',approved:false}])}>Add testimonial</button>
 {['features','pricing','faq'].map(k=><label key={k}><input type="checkbox" checked={form[k]} onChange={e=>update(k,e.target.checked)}/> Show {k}</label>)}</section>
 <div><section className="surfaceV"><h2>Page settings</h2><select aria-label="Page" value={key} onChange={e=>K(e.target.value)}>{Object.keys(form.pages).map(k=><option key={k}>{k}</option>)}</select>
 <label>Page heading<input value={selected.title} maxLength={50} onChange={e=>change('title',e.target.value)}/></label><label>Page message<textarea value={selected.note} maxLength={250} onChange={e=>change('note',e.target.value)}/></label>
 {!['login','overview','onboarding','invitation','workspace','settings'].includes(key)&&<label><input type="checkbox" checked={selected.hidden} onChange={e=>change('hidden',e.target.checked)}/> Hide page for customers</label>}<small>Page visibility controls the interface. API permissions stay unchanged.</small></section>
 <section className="surfaceV"><h2>Operations</h2>{[['pauseSignup','Pause new accounts'],['pauseCheckout','Pause new payment orders'],['maintenance','Maintenance · pause customer changes']].map(([k,t])=><label key={k}><input type="checkbox" checked={form[k]} onChange={e=>update(k,e.target.checked)}/> {t}</label>)}<small>Sign-in, payment confirmation and queued jobs remain active.</small></section>
 <button className="primary-button" disabled={busy}>Publish changes</button> <span role="status">{status||'Published revision '+site.revision}</span></div></form>
}
export default function Owner(){
 const [params,set]=useSearchParams(),tab=params.get('tab')||'Overview',site=useSite()
 const [data,D]=useState(),[error,E]=useState(''),[tick,T]=useState(0)
 const reloadSite=()=>window.dispatchEvent(new Event('published'))
 useEffect(() => scheduleEffect(()=>{
   const controller = new AbortController()
   E('')
   D(undefined)
   api.get('/platform/metrics',{signal:controller.signal})
     .then(r=>{if(!controller.signal.aborted)D(r.data)})
     .catch(()=>{if(!controller.signal.aborted)E('Unable to load operator metrics. Refresh to try again.')})
   return ()=>controller.abort()
 }),[tick,tab])
 const [clock] = useState(() => Date.now())
 const points=Array.from({length:31},(_,i)=>{const d=new Date(clock+19800000-(30-i)*86400000).toISOString().slice(0,10);return {date:d.slice(5),users:0,scans:0,failed:0,rupees:0,...data?.receipts?.find(r=>r._id===d),...data?.signups?.find(r=>r._id===d),...data?.activity?.find(r=>r._id===d)}})
 return <main className="ownerV"><header className="spread"><Link to="/dashboard">← Workspace</Link><Theme/></header><div className="spread"><h1>Owner dashboard</h1><button onClick={()=>{T(tick+1);reloadSite()}}>Refresh metrics</button></div>
 <nav>{['Overview','Operations',...(data?.pilot?['Pilot']:[]),'Access','Customers','Workspaces','Payments','Pages','Activity'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>set({tab:t})}>{t}</button>)}</nav>
 {error&&<p role="alert">{error}</p>}
 {!error&&!data&&['Operations','Overview','Activity','Pilot'].includes(tab)&&<p role="status">Loading metrics…</p>}
 {tab==='Pilot'&&data&&(data.pilot?<PilotReview/>:<p role="status">Pilot recording is disabled on this service.</p>)}
 {tab==='Access'&&<DashboardRequests/>}
 {tab==='Operations'&&data&&<Operations data={data} site={site} refresh={reloadSite} refreshSpend={()=>T(n=>n+1)}/>}
 {tab==='Overview'&&data&&<><div className="statsV">{[['Accounts',data.users],['Workspaces',data.spaces],['Live receipts · 30d',rupee(data.paid)],['Failed scans · 30d',points.reduce((n,x)=>n+x.failed,0)]].map(([k,v])=><article key={k} className="surfaceV"><small>{k}</small><h2>{v}</h2></article>)}</div>
 <section className="surfaceV"><h2>Platform activity</h2><p>Last 30 days · IST · Includes development scans</p><ResponsiveContainer height={300} width="100%"><LineChart data={points}><CartesianGrid stroke="var(--edge)" vertical={false}/><XAxis dataKey="date" minTickGap={32}/><YAxis allowDecimals={false} width={38}/><Tooltip contentStyle={{background:'var(--paper)'}}/><Legend/>{['scans','users','failed'].map((k,i)=><Line key={k} dataKey={k} name={['Scans','New accounts','Failed scans'][i]} stroke={['#9171ff','#0dafa4','#f06b58'][i]} dot={false} strokeWidth={3}/>)}</LineChart></ResponsiveContainer></section>
 <section className="surfaceV"><h2>Live receipts · INR</h2><ResponsiveContainer height={200} width="100%"><LineChart data={points}><XAxis dataKey="date" minTickGap={32}/><YAxis/><Tooltip contentStyle={{background:'var(--paper)'}}/><Line dataKey="rupees" name="INR" stroke="#0dafa4" dot={false} strokeWidth={3}/></LineChart></ResponsiveContainer>Razorpay · {data.billing} · {data.count} live paid orders in the last 30 days. Excludes refunded orders and test payments.</section></>}
 {tab==='Workspaces'&&<PlatformAdmin/>}{['Payments','Customers'].includes(tab)&&<Directory key={tab} tab={tab}/>}
 {tab==='Pages'&&(site.revision!=null?<Editor key={site.revision} site={site}/>:<p>Waiting for page settings…</p>)}
 {tab==='Activity'&&<section className="surfaceV"><h2>Latest 25 operator changes</h2>{data?.audit.map(a=><article key={a._id}><b>{a.action}</b> · {a.actor?.email} · {date(a.createdAt)}<p>{a.reason} · {a.workspace}</p></article>)}{data&&!data.audit.length&&'No changes recorded.'}</section>}</main>
}
