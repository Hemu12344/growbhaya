import DeskExtras from './desks/DeskExtras'
import {languageCopy} from './desks/useDesk'
import ClientDesk from './desks/ClientDesk'
import GrowthDesk from './desks/GrowthDesk'
import BusinessPulse from './BusinessPulse'
import GrowthBrief from './GrowthBrief'
import GrowthProgress from './GrowthProgress'
import MonitoringPanel from './MonitoringPanel'
import Reputation from './Reputation'
import Presence from './Presence'
import ContentStudio from './ContentStudio'
import GeoBoard from './GeoBoard'
import SeoLab from './SeoLab'
import {useEffect,useState} from 'react'
import {Link,useSearchParams,useOutletContext} from 'react-router-dom'
import {ArrowUpRight,CalendarClock,Target,Users,Plus,RefreshCw} from 'lucide-react'
import {useAuth} from './src/context/authState'
import api from './src/services/api'
import CampaignStudio from './CampaignStudio'
import './home.css'
import './launchDashboard.css'
import {translate} from './helpGuide.mjs'

export default function Home({mode='overview'}){
 const {user,workspace}=useAuth()
 const {businessId,selectBusiness,lang,language,experienceMode}=useOutletContext()
 const [qs,setQs]=useSearchParams()
 const [rows,set]=useState(null),[failed,fail]=useState(false),[attempt,retry]=useState(0)
 const [summary,update]=useState(null)
 const desk=mode==='overview'&&workspace?.desk
 const kind=desk?(desk.team?'team':'web'):undefined
 const t=languageCopy(language||lang)
 const [expanded,expand]=useState(false)
 const requested=qs.get('business')||businessId
 const manage=['owner','admin','agency_manager'].includes(user?.workspaceRole)
 useEffect(()=>{
  let live=true
  async function load(){
   let page=1,all=[]
   while(live){
    const {data}=await api.get('/businesses',{params:{status:'active',page,limit:100}})
    all=all.concat(data.data)
    if(page++ >= (data.pages||1))break
   }
   if(live)set(all)
  }
  load().catch(()=>{if(live)fail(true)})
  return()=>{live=false}
 },[attempt])
 useEffect(()=>{
   if(mode!=='overview'||kind&&!expanded)return
   let live=true
   api.get('/insights').then(r=>{if(live)update(r.data)}).catch(()=>{if(live)update(false)})
   return()=>{live=false}
 },[attempt,mode,kind,expanded])
 const b=rows?.find(x=>x._id===requested)||rows?.[0]
 const id=b?._id
 useEffect(()=>{if(id)selectBusiness(id)},[id,selectBusiness])
 const title={reputation:'Reputation',presence:'Presence Builder',content:'Content Studio',geo:'GEO Intelligence',overview:'Overview',seo:'SEO Intelligence',growth:'Growth Centre',marketing:'Marketing Studio'}[mode]
 const local=mode==='presence'&&experienceMode==='simple'&&workspace?.simpleSetup&&workspace.advancedAccess&&b?.localOffer&&rows?.length===1
 return <div className="grohome" data-desk={kind}>
 {!local&&<div className="gh-head"><div><p>{new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</p><h1>{kind==='team'?t('Agency workspace','एजेंसी का काम','Agency workspace'):
   kind==='web'?t('Search & leads','खोज और लीड','Search aur leads'):translate(title,lang)}</h1></div>
 <div>{b&&<select aria-label="Active business" value={id} onChange={e=>{selectBusiness(e.target.value);setQs({business:e.target.value})}}>{rows.map(x=><option key={x._id} value={x._id}>{x.name} · {x.city}</option>)}</select>}
 {manage&&b&&<Link to="/dashboard/businesses" state={{createBusiness:true}}><Plus size={16}/> {kind==='team'?t('Add client','क्लाइंट जोड़ें','Client jodein'):t('Business','व्यवसाय','Business')}</Link>}</div></div>}
 {failed?<button onClick={()=>{fail(false);retry(v=>v+1)}}>Retry loading businesses</button>:!rows?<p>Loading your workspace…</p>:!b?<section className="gv-start">
 <span><Target size={26}/></span>
 <h2>{manage?'Set up your first growth check':'No active business'}</h2>
 <p>{manage?'Start with a business name, category and city. Then choose the questions your customers ask and run an AI scan.':'Ask a workspace manager to add or activate a business.'}</p>
 <div>{manage&&<Link to="/dashboard/businesses" state={{createBusiness:true}}><Plus size={16}/>Add business</Link>}<Link to="/dashboard/businesses">View businesses <ArrowUpRight size={15}/></Link></div>
 </section>:mode==='reputation'?<Reputation key={id} b={b}/>:mode==='presence'?<Presence key={id} b={b}/>:mode==='content'?<ContentStudio key={id} b={b}/>:mode==='geo'?<GeoBoard key={id} b={b} t={t}/>:mode==='seo'?<SeoLab key={id} b={b}/>:mode==='growth'?<GrowthWorkspace key={id} b={b} manage={manage} lang={lang} onUpdate={x=>set(old=>old.map(y=>y._id===x._id?x:y))}/>:mode!=='overview'?<CampaignStudio key={id+mode} mode={mode} b={b} onUpdate={x=>set(old=>old.map(y=>y._id===x._id?x:y))}/>:<>
 {manage&&workspace?.desk?.team&&<ClientDesk key={workspace.id+id} b={b} lang={language||lang} portfolio={workspace.desk.portfolio} review={workspace.desk.review} owner={user.workspaceRole==="owner"}/>}
 {manage&&workspace?.desk&&!workspace.desk.team&&<GrowthDesk key={workspace.id+id} b={b} lang={language||lang} owner={user.workspaceRole==="owner"}/>}
 <DeskExtras desk={desk} lang={language||lang} load={()=>expand(true)}>
 {manage&&<><BusinessPulse key={id} business={b} linkWebsite={['owner','admin'].includes(user?.workspaceRole)}/><GrowthBrief key={id} b={b} compact/><Pulse key={id+':'+attempt} b={b} refresh={()=>retry(v=>v+1)}/></>}
 <section className="gh-panel"><div className="gh-between"><h2>AI visibility</h2><Link to="/dashboard/analytics">Analytics <ArrowUpRight size={15}/></Link></div>
 <p>All businesses · last 30 days · excludes mock answers</p>
 {summary===false?<p>Workspace insights unavailable.</p>:!summary?<p>Loading…</p>:!summary.answers?<Link to="/dashboard/scans">Run your first scan →</Link>:<>
 <h3>{summary.mentions} {summary.mentions===1?'mention':'mentions'} in {summary.answers} answers</h3>
 {summary.providers?.map(x=><div className="gh-provider" key={x._id}><strong>{x._id}</strong><progress value={x.mentions} max={x.answers||1}/><span>{x.mentions}/{x.answers} · {x.grounded} grounded</span></div>)}</>}
 </section></DeskExtras></>}
 </div>
}
function Pulse({b,refresh}){
 const [stats,set]=useState(null)
 const id=b._id
 useEffect(()=>{
  let live=true
  const root='/campaigns/'+id
  Promise.allSettled([api.get(root+'/leads'),api.get(root+'/plan/current'),api.get('/seo/business/'+id,{params:{limit:1}}),api.get(root)]).then(results=>{
   if(live)set(results.map(r=>r.status==='fulfilled'?r.value.data:null))
  })
  return()=>{live=false}
 },[id])
 if(!stats)return <p>Checking your priorities…</p>
 const [crm,plan,profile,studio]=stats
 const date=new Date()
 const today=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
 const leads=crm?.items
 const pending=leads?.filter(l=>l.nextDate&&l.nextDate<=today&&!['Won','Lost'].includes(l.stage)).sort((x,y)=>x.nextDate.localeCompare(y.nextDate))
 const won=leads?.filter(x=>x.stage==='Won').length
 const audit=profile?.data?.audits?.[0]
 const n=plan?.done?.length||0
 const href=page=>'/dashboard/'+page+'?business='+id
 const due=href('leads')+'&filter=Due'
 return <>
 <div className="gh-between"><h2>Business snapshot</h2><button onClick={refresh}><RefreshCw size={14}/> Refresh</button></div>
 <div className="gh-stats">
 {[[Target,'7-day plan progress',plan?n+'/7':'Unavailable',href('growth')],[Target,'Profile completeness',profile?(audit?audit.profileCompletenessScore+'/100':'Not checked'):'Unavailable',href('growth')],[CalendarClock,'Follow-ups due',pending?.length??'Unavailable',due],[Users,'Leads won',leads?won+' / '+leads.length:'Unavailable',href('leads')]].map(([Icon,label,value,to])=><Link key={label} to={to}><Icon size={19}/><span>{label}</span><strong>{value}</strong></Link>)}
</div>
 {crm?.limited&&<p>CRM counts cover only the latest 500 records.</p>}
 {stats.includes(null)&&<p role="status">Some sources are unavailable. Refresh to retry.</p>}
 <div className="gh-grid"><section className="gh-panel"><div className="gh-between"><h2>Follow-ups</h2><Link to={href('leads')}>Lead CRM ↗</Link></div>
 {!pending?<p>Unavailable</p>:pending.length?pending.slice(0,3).map(l=><Link className="gh-item" key={l._id} to={due}><strong>{l.name}</strong><span>{l.nextDate===today?'Today':l.nextDate}</span></Link>):<p>No follow-ups due. Add the next enquiry in Lead CRM.</p>}</section>
 <section className="gh-panel"><div className="gh-between"><h2>Recent campaigns</h2><Link to={href('marketing')}>Studio ↗</Link></div>
 {!studio?<p>Unavailable</p>:studio.items.length?studio.items.slice(0,3).map(c=><div key={c._id} className="gh-item"><strong>{c.headline}</strong><span>{c.source}</span></div>):<Link to={href('marketing')}>Make your first poster →</Link>}</section></div>
 </>
}




// Load panels when needed, then preserve their unsaved local state while switching.
function GrowthWorkspace({b,manage,lang,onUpdate}){
 const [active,setActive]=useState('brief')
 const [visited,setVisited]=useState(['brief'])
 const tabs=[['brief','Today','आज'],...(manage?[['progress','Plan & progress','योजना और प्रगति']]:[]),['monitor','Monitoring','निगरानी'],['check','Business checklist','व्यवसाय चेकलिस्ट']]
 const select=id=>{setActive(id);setVisited(old=>old.includes(id)?old:[...old,id])}
 return <div className="gv-growth-workspace">
  <nav className="gv-growth-switch" aria-label="Growth centre sections">{tabs.map(([id,en,hi])=><button key={id} type="button" aria-pressed={active===id} onClick={()=>select(id)}>{lang==='hi'?hi:en}</button>)}</nav>
  {visited.includes('brief')&&<div hidden={active!=='brief'}><GrowthBrief b={b}/></div>}
  {manage&&visited.includes('progress')&&<div hidden={active!=='progress'}><GrowthProgress b={b}/></div>}
  {visited.includes('monitor')&&<div hidden={active!=='monitor'}><MonitoringPanel b={b}/></div>}
  {visited.includes('check')&&<div hidden={active!=='check'}><CampaignStudio b={b} mode="growth" onUpdate={onUpdate}/></div>}
 </div>
}
