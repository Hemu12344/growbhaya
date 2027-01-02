import WorkDesk from './v2/WorkDesk'
import {words} from './v2/paths.mjs'
import {useAuth} from './src/context/authState'
import {businessLink} from './experienceTools.mjs'
import {followUp} from './merchantTasks.mjs'
import PhoneField from './PhoneField'
import {useEffect,useState} from 'react'
import {useSearchParams,useOutletContext,Link} from 'react-router-dom'
import api from './src/services/api'
import './leads.css'
import WhatsAppInbox from './WhatsAppInbox'
const stages=['New','Contacted','Qualified','Won','Lost']
const blank={name:'',phone:'',stage:'New',source:'WhatsApp',campaign:'',nextDate:'',notes:''}
const today=()=>{const now=new Date();return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const due=x=>x.nextDate&&x.nextDate<=today()&&!['Won','Lost'].includes(x.stage)
export default function Leads(){
 const [params,change]=useSearchParams()
 const {user}=useAuth()
 const owner=user?.workspaceRole==='owner'
 const {businessId,selectBusiness,language}=useOutletContext()
 const [businesses,set]=useState(null),[err,error]=useState('')
 useEffect(()=>{let live=true;api.get('/businesses',{params:{status:'active',limit:100}}).then(r=>{if(live)set(r.data.data)}).catch(()=>error('Unable to load businesses. Reload to retry.'));return()=>{live=false}},[])
 const work=params.get('tool')==='work'
 const b=businesses?.find(x=>x._id===(params.get('business')||businessId))||(work&&params.get('business')?null:businesses?.[0])
 const selected=b?._id
 useEffect(()=>{if(selected)selectBusiness(selected)},[selected,selectBusiness])
 if(work&&(!owner||(businesses&&!b)))return <Link to="/dashboard/leads">Back to customers</Link>
 if(work&&b)return <WorkDesk key={b._id} business={b._id} language={language} name={b.name}/>
 if(!b)return <section className="gvstudio">{err||(businesses?<Link to="/dashboard/businesses">Add an active business</Link>:'Loading businesses…')}</section>
 return <section className="gvstudio crm"><div className="gvbar"><h2>Lead CRM</h2><select aria-label="Business" value={b._id} onChange={e=>{selectBusiness(e.target.value);change({business:e.target.value})}}>{businesses.map(x=><option key={x._id} value={x._id}>{x.name}</option>)}</select></div>{owner&&<Link className="secondary-button" to={businessLink('leads',b._id,'work')}>{words(language,['Manage my work','अपना काम संभालें','Apna kaam sambhalein'])} ↗</Link>}<WhatsAppInbox key={'wa:'+b._id} business={b}/><Board key={'lead-board:'+b._id+':'+params.toString()} b={b} initial={params.get('filter')}/></section>
}
function Board({b,initial}){
 const path='/campaigns/'+b._id
 const [rows,set]=useState([]),[campaigns,list]=useState([]),[draft,edit]=useState(null),[query,search]=useState(''),[filter,pick]=useState(['Due','New'].includes(initial)?initial:'All'),[campaign,choose]=useState(''),[busy,lock]=useState(true),[notice,note]=useState(''),[limited,limit]=useState(false),[failed,fail]=useState(false)
 useEffect(()=>{
  let live=true
  Promise.all([api.get(path+'/leads'),api.get(path)]).then(([r,c])=>{if(live){set(r.data.items);limit(r.data.limited);list(c.data.items)}}).catch(()=>{if(live)fail(true)}).finally(()=>{if(live)lock(false)})
  return()=>{live=false}
 },[path])
 const pool=rows.filter(x=>!campaign||x.campaign===campaign)
 const won=pool.filter(x=>x.stage==='Won').length
 const day=today()
 const visible=pool.filter(x=>(filter==='All'||(filter==='Stopped'&&x.blocked)||(filter==='Due'?due(x):x.stage===filter||followUp(x,day)===filter))&&[x.name,x.phone,x.notes,x.label].join(' ').toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>(a.nextDate||'9999').localeCompare(b.nextDate||'9999'))
 const update=(key,value)=>edit({...draft,[key]:value})
 async function contact(row,action){
  if(busy||!confirm(action==='stop'?'Stop manual follow-ups to this number across this business?':'Has this person asked for a reply to this enquiry?'))return
  lock(true)
  try{
   const {data}=await api.post(path+'/leads/'+row._id+'/contact',{action,revision:row.revision})
   if(data.blocked!==false){
    set(previous=>previous.map(x=>x.phone===row.phone?{...x,blocked:true}:x))
    note('Follow-ups stopped for this number.');return
   }
   if(action!=='check')return
   await navigator.clipboard.writeText(row.phone+'\n\nHi, this is '+b.name+'. Following up on your enquiry. Would you like more details?')
   note('Reply copied. Nothing has been sent.')
  }catch{note('Could not confirm the latest permission. Reload and try again.')}
  finally{lock(false)}
 }
 async function save(remove=false){
  if(remove&&!confirm('Permanently delete this enquiry?'))return
  lock(true);note('')
  try{
   const base=path+'/leads',url=base+'/'+draft._id
   const data=Object.fromEntries(Object.keys(blank).map(k=>[k,draft[k]||'']))
   data.phone=data.phone.replace(/[\s()-]/g,'')
   const r=remove?await api.delete(url,{params:{revision:draft.revision}}):draft._id?await api.patch(url,{...data,revision:draft.revision}):await api.post(base,{...data,requestKey:draft.requestKey})
   const rest=rows.filter(x=>x._id!==draft._id)
   set(remove?rest:[r.data,...rest]);edit(null);note(remove?'Lead deleted.':'Lead saved.');pick('All');search('');if(campaign!==data.campaign)choose('')
  }catch(e){note(e.response?.data?.message||'Unable to save changes. Reload and try again.')}
  finally{lock(false)}
 }
 const options=campaigns.map(c=><option value={c._id} key={c._id}>{c.headline} · {c.source} · {new Date(c.createdAt||c.updatedAt).toLocaleDateString()} · {c._id.slice(-4)}</option>)
 if(failed)return <p role="alert">Could not load lead history. Restart the updated backend and refresh.</p>
 return <>
 <div className="gvbar"><select aria-label="Campaign filter" value={campaign} onChange={e=>choose(e.target.value)}><option value="">All campaigns & direct enquiries</option>{options}</select><button className="gvsave" disabled={busy||!!draft} onClick={()=>{edit({...blank,campaign,requestKey:crypto.randomUUID()});note('')}}>+ Add lead</button></div>
 {limited&&<p role="alert">Only your 500 latest leads are included.</p>}
 <div className="gvrow">{['Overdue','Today','Unscheduled'].map(group=><button type="button" key={group} aria-pressed={filter===group} onClick={()=>{search('');pick(filter===group?'All':group)}}>{group} ({pool.filter(x=>followUp(x,day)===group).length})</button>)}</div>
 <div className="crmstats">{[['Enquiries',pool.length],['Due today or earlier',pool.filter(due).length],['Won',won],['Conversion',pool.length?(100*won/pool.length).toFixed(1)+'%':'—']].map(([k,v])=><div key={k}><small>{k}</small><strong>{busy?'…':v}</strong></div>)}</div>
 <p>Based on CRM entries only. Campaign Studio manual totals stay separate.</p><p>Website enquiries are not WhatsApp conversations. Reply only to a requested enquiry. Marketing requires separate consent. The connected pilot inbox above only allows replies to verified incoming WhatsApp chats.</p>
 {draft&&<form onSubmit={e=>{e.preventDefault();save()}}><fieldset disabled={busy}>
 <label>Name or reference<input autoFocus required maxLength={100} value={draft.name} onChange={e=>update('name',e.target.value)}/></label>
 <PhoneField label="Mobile number (optional)" defaultCountry={b.country} value={draft.phone} onChange={phone=>update('phone',phone)}/>
 <label>Campaign<select value={draft.campaign} onChange={e=>update('campaign',e.target.value)}><option value="">Direct enquiry</option>{options}{draft.campaign&&!campaigns.some(c=>c._id===draft.campaign)&&<option value={draft.campaign}>{draft.label} · historical</option>}</select></label>
 <label>Source<select disabled={!!draft.campaign} value={campaigns.find(c=>c._id===draft.campaign)?.source||draft.source} onChange={e=>update('source',e.target.value)}>{['WhatsApp','Instagram','Google Business Profile','Offline','Website','Referral','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Stage<select value={draft.stage} onChange={e=>update('stage',e.target.value)}>{stages.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Follow-up date<input disabled={['Won','Lost'].includes(draft.stage)} type="date" value={draft.nextDate} onChange={e=>update('nextDate',e.target.value)}/></label>
 <label className="wide">Notes · avoid sensitive details<textarea maxLength={600} value={draft.notes} onChange={e=>update('notes',e.target.value)}/></label>
 <div className="wide gvrow"><button className="gvsave">Save lead</button><button type="button" onClick={()=>edit(null)}>Cancel</button>{draft._id&&<button type="button" onClick={()=>save(true)}>Delete</button>}</div>
 </fieldset></form>}
 <p role="status">{notice}</p>
 <div className="gvrow"><input type="search" aria-label="Search leads" value={query} placeholder="Search leads or notes" onChange={e=>search(e.target.value)}/><select aria-label="Filter by stage" value={filter} onChange={e=>pick(e.target.value)}>{['All','Due','Overdue','Today','Upcoming','Unscheduled','Stopped',...stages].map(x=><option key={x}>{x}</option>)}</select></div>
 {!visible.length&&!busy&&<p>{rows.length?'No matching enquiries.':'Add your first enquiry to start tracking follow-ups.'}</p>}
 {visible.map(x=><article key={x._id}><div><strong>{x.name}</strong><p>{x.source} {x.label&&'· '+x.label} {x.phone&&'· '+x.phone}</p></div>
 <div><b>{x.stage}</b><p className={due(x)?'due':''}>{due(x)?'Due · ':''}{x.nextDate}</p></div>
 <div className="gvrow">{x.phone&&(x.blocked?<b>Follow-ups stopped</b>:<>
  {!['Won','Lost'].includes(x.stage)&&<button disabled={busy} type="button" onClick={()=>contact(x,'check')}>Copy business reply</button>}
  <button type="button" disabled={busy} onClick={()=>contact(x,'stop')}>Stop follow-ups</button></>)}<button disabled={busy||!!draft} onClick={()=>{note('');edit(x)}}>Edit</button></div></article>)}
 </>
}
