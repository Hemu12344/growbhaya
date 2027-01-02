import TrialStatus from './v2/TrialStatus'
import {Wordmark} from './src/components/BusinessPreview'
import OrderInbox from './v2/OrderInbox'
import {dashboardFor} from './studio/workspace.mjs'
import WorkDesk from './v2/WorkDesk'
import HomeAgent from './studio/HomeAgent'
import {marketText} from './simple/marketText.mjs'
import {ShoppingBag,Package} from 'lucide-react'
import AccessRequest from './simple/AccessRequest'
import {labels} from './simple/copy.mjs'
import ShopActions from './simple/ShopActions'
import {useCallback,useEffect,useRef,useState} from 'react'
import {Link,Outlet,useLocation,useNavigate} from 'react-router-dom'
import {LayoutDashboard,Building2,ScanSearch,Target,TrendingUp,Megaphone,Globe2,Users,ChartColumn,Settings,Bell,Search,Menu,X,LogOut,ArrowUpRight,ShieldCheck,ChevronRight,MessageCircle,Store,ArrowRight} from 'lucide-react'
import {useAuth} from './src/context/authState'
import {useSite} from './siteState'
import {Theme} from './src/Site'
import GrovayaGuide from './GrovayaGuide'
import {translate} from './helpGuide.mjs'
import BusinessPulse from './BusinessPulse'
import WorkspaceSwitcher from './src/components/WorkspaceSwitcher'
import api from './src/services/api'
import {readExperiencePreference,saveExperiencePreference,fetchExperiencePreference} from './src/services/experience'
import {businessLink} from './experienceTools.mjs'
import './dashboard.css'

const sections=[
 ['Overview',LayoutDashboard,[['overview','Overview']]],
 ['My Business',Building2,[['businesses','Businesses']]],
 ['Intelligence',ScanSearch,[['seo','SEO Intelligence'],['geo','GEO Intelligence'],['search','Search rankings'],['scans','AI scans'],['intelligence','Research workspace']]],
 ['Competitors',Target,[['competitors','Competitor review']]],
 ['Growth Centre',TrendingUp,[['growth','Growth Centre'],['recommendations','Recommendations'],['tools','Growth tools']]],
 ['Marketing Studio',Megaphone,[['marketing','Campaigns'],['content','Content Studio'],['reputation','Reputation']]],
 ['Website Studio',Globe2,[['crawler','Website Crawler'],['presence','Presence Builder'],['tools','Website audit','website_audit']]],
 ['Leads & CRM',Users,[['leads','Lead CRM']]],
 ['Analytics & Reports',ChartColumn,[['analytics','Analytics'],['reports','Reports']]],
 ['Settings',Settings,[['settings','Account'],['workspace','Workspace'],['team','Team Members'],['subscription','Subscription & Billing'],['notifications','Notifications']]]
]
const simpleSections=[
 ['Home',LayoutDashboard,[['overview','Home']]],
 ['My website',Globe2,[['presence','Website & orders']]],
 ['Grow My Business',TrendingUp,[['growth','Get more customers'],['recommendations','What to do next'],['marketing','Promote my business'],['content','Create a post'],['scans','Check my business'],['tools','Growth tools']]],
 ['My Customers',Users,[['leads','Customer enquiries'],['reputation','Customer reviews']]],
 ['More',Settings,[['businesses','My businesses'],['analytics','My progress'],['reports','Reports'],['settings','Account'],['workspace','Workspace'],['team','Team'],['subscription','Subscription'],['notifications','Notifications']]]
]

const hinglish={'Home':'Home','Grow My Business':'Business badhao','My Customers':'Mere customers','AI Help':'AI madad','More':'Aur features','Get more customers':'Naye customers laayein','What to do next':'Aage kya karein','Promote my business':'Business promote karein','Create a post':'Post banayein','My website':'Meri website','Customer enquiries':'Customer enquiries','Customer reviews':'Customer reviews','Check my business':'Business check karein','My businesses':'Mere businesses','My progress':'Meri progress','My customers':'Mere customers','Check my visibility':'Online visibility check karein','What should I do next?':'Aage kya karun?'}
const simpleHindi={'Home':'होम','Grow My Business':'व्यवसाय बढ़ाएँ','My Customers':'मेरे ग्राहक','AI Help':'AI सहायता','More':'अन्य सुविधाएँ','Get more customers':'नए ग्राहक पाएँ','What to do next':'आगे क्या करें','Promote my business':'प्रचार करें','Create a post':'पोस्ट बनाएँ','My website':'मेरी वेबसाइट','Customer enquiries':'ग्राहक पूछताछ','Customer reviews':'ग्राहक समीक्षाएँ','Check my business':'व्यवसाय जाँचें','My businesses':'मेरे व्यवसाय','My progress':'मेरी प्रगति','My customers':'मेरे ग्राहक','Check my visibility':'ऑनलाइन दृश्यता जाँचें','What should I do next?':'आगे क्या करें?'}
const extras={evidence_gap:'Opportunity explorer',scan_compare:'Comparable scan lab',action_impact:'Action impact',local_prompts:'Local language studio',portfolio:'Agency portfolio'}
const pageKey=id=>id==='competitors'?'intelligence':id
function visible(id,role){
 if(role==='client_viewer')return ['reports','analytics','settings','workspace'].includes(id)
 if(['presence','team','reputation'].includes(id))return ['owner','admin'].includes(role)
 if(['growth','marketing','content','leads'].includes(id))return ['owner','admin','agency_manager'].includes(role)
 return true
}
function SimpleHome({name,canSee,role,tr,businessId,selectBusiness,goal,language,setup,plan}){
 const [businesses,setBusinesses]=useState(null),[error,setError]=useState(false),[attempt,retry]=useState(0)
 useEffect(()=>{let live=true;api.get('/businesses',{params:{status:'active',limit:100}}).then(r=>{if(live)setBusinesses(Array.isArray(r.data.data)?r.data.data:[])}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[attempt])
 const selected=businesses?.find(b=>String(b._id)===String(businessId))||businesses?.[0]
 useEffect(()=>{
  if(setup&&selected?._id&&businessId!==selected._id)selectBusiness(selected._id)
 },[setup,selected?._id,businessId,selectBusiness])
 const copy=labels(language)
 const link=id=>businessLink(id,selected?._id)
 const actions=[
 ['presence','My website','Edit your website, share its link and get enquiries.',Globe2],
 ['leads','My customers','Respond to new enquiries and follow up.',MessageCircle],
 ['content','Create a post','Make an offer or a promotional post.',Megaphone],
 ['growth','Get more customers','Find the next steps to grow locally.',TrendingUp],
 ['reputation','Customer reviews','Manage feedback from customers.',Users],
 ['scans','Check my visibility','Find out if people can discover your business.',ScanSearch]
 ].filter(([id])=>canSee(id))
 const first=({sales:'presence',customers:'leads',marketing:'content',visibility:'scans'})[goal]||'presence'
 const next=actions.find(a=>a[0]===first)||actions[0]
 return <section className="gv-simple-home">
 {setup?businesses?.length>1&&<label className="gs-business">{copy.your}<select value={selected._id} onChange={e=>selectBusiness(e.target.value)}>{businesses.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></label>:
 <div className="gv-simple-hero"><div><span className="gv-simple-kicker"><Store size={17}/> {selected?.name||'My business'}</span><h1>Welcome, {name.split(' ')[0]}.</h1><p>Everything you need to run and grow your business, in one place.</p></div>
 {selected&&<label className="gv-simple-select">Your business<select value={selected._id} onChange={e=>selectBusiness(e.target.value)}>{businesses.map(b=><option key={b._id} value={b._id}>{b.name}</option>)}</select></label>}</div>}
 {selected?.entryChannel==='work'&&role==='owner'?<WorkDesk key={selected._id} business={selected._id} name={selected.name} language={language}/>:error?<div className="surface-card gv-simple-empty"><p role="alert">Couldn't load your businesses.</p><button type="button" className="secondary-button" onClick={()=>{setError(false);retry(n=>n+1)}}>Try again</button></div>:businesses===null?<p role="status">Loading your business…</p>:!selected&&setup?.first?<ShopActions pilot={setup.merchantHome} language={language} canSee={canSee}/>:!selected?<div className="surface-card gv-simple-empty"><Store size={32}/><h2>Let's add your first business</h2><p>Add your shop or business to unlock your website and customer tools.</p>{canSee('businesses')&&<Link className="primary-button" to="/dashboard/businesses">{['owner','admin','agency_manager'].includes(role)?'Add my business':'View businesses'}</Link>}</div>:<>
 {setup?.orders&&selected.entryChannel!=='website'&&canSee('presence')&&<OrderInbox key={selected._id} path={'/presence/manage/'+selected._id}/>}
 {setup?<ShopActions offer={selected.localOffer} language={language} business={selected._id} name={selected.name} canSee={canSee} orders={setup.orders&&selected.entryChannel!=='website'} pilot={setup.merchantHome&&selected.entryChannel!=='website'} websiteOnly={selected.entryChannel==='website'} startWith={selected.entryChannel||selected.startWith} plan={plan} market={setup.market&&selected.entryChannel!=='website'} guided={!!selected.localOffer&&role==='owner'}/>:<>
 {next&&<div className="gv-simple-next"><div><small>YOUR NEXT STEP</small><h2>{tr(next[1])}</h2><p>{next[2]}</p></div><Link className="primary-button" to={link(next[0])}>Get started <ArrowRight size={18}/></Link></div>}
 <h2>What would you like to do?</h2><div className="gv-simple-actions">{actions.map(([id,title,description,Icon])=><Link className="surface-card gv-simple-action" key={id} to={link(id)}><span><Icon size={24}/></span><div><strong>{tr(title)}</strong><small>{description}</small></div><ChevronRight size={19}/></Link>)}</div>
 </>}
 {canSee('growth')&&<details className="gv-simple-progress"><summary>{setup?copy.progress:'See business performance'}</summary><BusinessPulse key={selected._id} business={selected} linkWebsite={canSee('presence')}/></details>}
 </>}
 {canSee('businesses')&&selected&&<Link className="secondary-button gv-simple-manage" to="/dashboard/businesses">{setup?copy.manage:'Manage my businesses'} <ArrowUpRight size={16}/></Link>}
 </section>
}
function Finder({items,close}){
 const dialog=useRef(null)
 const [query,set]=useState('')
 const matches=items.filter(item=>(item.label+' '+item.group+' '+item.id).toLowerCase().includes(query.trim().toLowerCase()))
 useEffect(()=>{
  const node=dialog.current
  node.showModal()
  return ()=>node.close()
 },[])
 return <dialog ref={dialog} aria-label="Find a feature" className="gv-find" onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <div><div className="gv-row"><Search size={19}/><input autoFocus aria-label="Search features" placeholder="Find a feature…" value={query} onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')dialog.current.querySelector('a')?.click()}}/><button onClick={close} aria-label="Close search"><X size={18}/></button></div>
  <div className="gv-results">{matches.map(({to,group,label})=><Link key={to} to={to} onClick={close}>{label}<small>{group}</small></Link>)}{!matches.length&&<p>No matches. Try another feature name.</p>}</div></div>
 </dialog>
}
export default function DashboardLayout(){
 const {user,workspace,logout,refreshUser}=useAuth()
 return <DashboardSession key={String(user?.id||user?._id)+':'+String(workspace?.id||workspace?._id)} {...{user,workspace,logout,refreshUser}}/>
}
function DashboardSession({user,workspace,logout,refreshUser}){
 const {content}=useSite()
 const location=useLocation()
 const navigate=useNavigate()
 const [selectedBusiness,setSelectedBusiness]=useState('')
 const queryBusiness=new URLSearchParams(location.search).get('business')||''
 const businessId=queryBusiness||selectedBusiness
 const selectBusiness=useCallback(value=>{setSelectedBusiness(value);const q=new URLSearchParams(location.search);if(q.has('business')&&q.get('business')!==value){if(value)q.set('business',value);else q.delete('business');navigate({pathname:location.pathname,search:q.toString()},{replace:true})}},[location.pathname,location.search,navigate])
 const [drafts]=useState(()=>new Map())
 const [open,show]=useState(false)
 const [search,find]=useState(false)
 const [plan,update]=useState(null)
 const access=workspace?.advancedAccess
 const locked=access ? access.status!=='approved' : Boolean(workspace?.simpleSetup?.first)
 const [businessType,setType]=useState(()=>readExperiencePreference(user,workspace).businessType)
 const mode=dashboardFor(workspace,user,businessType)
 useEffect(()=>{
   if (!['approved','pending'].includes(access?.status)) return
   const reload=()=>{if(document.visibilityState==='visible')void refreshUser()}
   window.addEventListener('focus',reload)
   const timer=setInterval(reload,60000)
   return ()=>{window.removeEventListener('focus',reload);clearInterval(timer)}
 },[access?.status,refreshUser])
 const [goal,setGoal]=useState(()=>readExperiencePreference(user,workspace).goal||'customers')
 const [lang,setLang]=useState(()=>readExperiencePreference(user,workspace).language||'en')
 const preferenceEdited=useRef(false)
 const [preferenceNote,setPreferenceNote]=useState('')
 useEffect(()=>{
  let live=true
  fetchExperiencePreference(user,workspace).then(p=>{
   if(live&&!preferenceEdited.current){if(p.businessType)setType(p.businessType);if(p.language)setLang(p.language);if(p.goal)setGoal(p.goal)}
  }).catch(()=>{})
  return()=>{live=false}
 },[user,workspace])
 function persist(changes){
  preferenceEdited.current=true
  setPreferenceNote('')
  saveExperiencePreference(user,workspace,changes).catch(()=>setPreferenceNote('Preference saved on this device only.'))
 }
 const changeLanguage=value=>{setLang(value);persist({language:value})}
 const tr=label=>lang==='hinglish'?(hinglish[label]||label):lang==='hi'?(simpleHindi[label]||translate(label,lang)):label
 const role=user?.workspaceRole
 const admin=user?.platformRole==='super_admin'
 const id=location.pathname.split('/')[2]||'overview'
 const cfg=content.pages[location.pathname.includes('/scans/')?'scanDetails':pageKey(id)]||{}
 const blocked=!admin&&(content.maintenance||cfg.hidden||content.pages[pageKey(id)]?.hidden)
 const focusedWork=workspace?.simpleSetup?.channel==='work'
 const canSee=k=>!(focusedWork&&k==='presence')&&visible(k,role)&&(admin||!content.pages[pageKey(k)]?.hidden)
 const tool=new URLSearchParams(location.search).get('tool')
 useEffect(()=>{
  const shortcut=e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();show(false);find(true)}
   if(e.key==='Escape'){show(false);find(false)}
  }
  window.addEventListener('keydown',shortcut)
  return ()=>window.removeEventListener('keydown',shortcut)
 },[])
 const billing=id==='subscription'
 useEffect(()=>{
  if(role==='client_viewer')return
  let live=true
  api.get('/subscriptions/current').then(r=>{if(live)update(r.data.data)}).catch(()=>{if(live)update(null)})
  return ()=>{live=false}
 },[workspace?.id,workspace?.plan,role,billing])
 const unlocked=plan?.subscriptionStatus==='active'?plan.tools||[]:[]
 const focusedWebsite=workspace?.simpleSetup?.channel==='website'||(id==='presence'&&tool==='editor')
 const audience=workspace?.access?.journey||workspace?.guidedStart
 const home=audience==='team'||audience==='web'?audience:mode==='simple'?(workspace?.simpleSetup?.merchantHome?'shop':undefined):
   workspace?.desk?(workspace.desk.team?'team':'web'):undefined
 const order=home==='team'?['Overview','My Business','Analytics & Reports','Competitors','Leads & CRM']:
   home==='web'?['Overview','Intelligence','Leads & CRM','Growth Centre','Competitors']:[]
 const sorted=[...sections].sort(([a],[b])=>(order.includes(a)?order.indexOf(a):99)-(order.includes(b)?order.indexOf(b):99))
 const professional=home==='team'||home==='web'
 const headings=home==='team'?{'Overview':'Portfolio','My Business':'Clients & locations','Intelligence':'Audits','Growth Centre':'Tasks & approvals','Analytics & Reports':'Reports & client access','Settings':'Team & billing'}:{Overview:'Growth home',Intelligence:'Search & AI visibility'}
 const groups=(mode==='simple'?simpleSections:sorted).map(([original,Icon,links])=>{
  const name=professional?(headings[original]||original):original
  if(focusedWebsite&&original==='My website')links=[['presence','My website']]
  if(professional&&original==='Website Studio'){
    links=links.filter(([key])=>key!=='presence')
  }
  const pages=links.filter(([key,,feature])=>canSee(key)&&(!feature||unlocked.includes(feature))).map(([key,label,feature])=>({
   id:key,group:name,label:focusedWebsite&&key==='presence'?'Website editor':mode==='simple'||feature?label:content.pages[pageKey(key)]?.title&&key!=='competitors'?content.pages[key].title:label,
   to:'/dashboard'+(key==='overview'?'':'/'+key)+(feature||businessId?'?'+new URLSearchParams({...(focusedWebsite&&key==='presence'?{tool:'editor'}:feature?{tool:feature}:{}),...(businessId?{business:businessId}:{})}).toString():''),
   active:id===key&&(feature?feature===tool:!(key==='tools'&&tool==='website_audit'&&unlocked.includes(tool)))
  }))
  const label=name==='Overview'&&home==='team'?(lang==='hi'?'क्लाइंट':'Clients'):
   name==='Overview'&&home==='web'?(lang==='hi'?'खोज और लीड':lang==='hinglish'?'Search aur leads':'Search & leads'):tr(name)
  return {name:professional&&name==='Website Studio'?tr('Website checks'):label,Icon,pages:pages.map(p=>({...p,label:tr(p.label),group:tr(p.group)})),active:pages.some(p=>p.active)}
 }).filter(g=>g.pages.length)
 const current=groups.find(g=>g.active)
 const items=groups.flatMap(g=>g.pages)
 // Keep eligible tools discoverable even when the main menu is short.
 if(mode==='simple'&&!locked)for(const [group,,pages] of sections){
   for(const [key,label,feature] of pages){
     if(!canSee(key)||feature&&!unlocked.includes(feature)||items.some(p=>p.id===key&&!feature))continue
     items.push({id:feature||key,label:tr(label),group:tr(group),to:businessLink(key,businessId,feature)})
   }
 }
 if(canSee('tools'))for(const [key,label] of Object.entries(extras)){
  if(unlocked.includes(key))items.push({id:key,label:tr(label),group:tr('Growth tools'),to:'/dashboard/tools?tool='+key})
 }
 if(admin)items.push({id:'owner',label:tr('Control centre'),group:'Administration',to:'/owner'})
 const name=user?.name||user?.email||'Account'
 const simpleGuide=mode==='simple'&&workspace?.simpleSetup
 const shopLabels=labels(lang)
 const quick=mode==='simple'&&access&&workspace?.simpleSetup&&role==='owner'&&businessId?[
   ['overview',null,LayoutDashboard,shopLabels.navHome],
   ...(focusedWork?[['reach',null,TrendingUp,shopLabels.navReach]]:!focusedWebsite&&workspace.simpleSetup.orders?[
     ['presence','orders',ShoppingBag,shopLabels.navOrders],
     ['presence','products',Package,shopLabels.navItems]
   ]:[!focusedWebsite&&home==='shop'?['presence','market',ShoppingBag,marketText(lang).title]:['presence',focusedWebsite?'editor':null,Globe2,shopLabels.navWeb],['reach',null,TrendingUp,shopLabels.navReach]]),
   ['leads',null,Users,shopLabels.navPeople]
 ].filter(([page])=>canSee(page==='reach'?'scans':page)).map(([page,section,Icon,name])=>({
   name,Icon,pages:[{to:businessLink(page,businessId,section)}],active:id===page&&(!section||section===tool)
 })):groups
 const help=!blocked&&<GrovayaGuide key={lang} lang={lang==='hinglish'?'en':lang} items={items}/>
 return <div className="app-shell gv" data-home={home} data-v2={Boolean(workspace?.access)}>
 {open&&<button className="gv-mask" aria-label="Dismiss navigation" onClick={()=>show(false)}/>}
 <aside className={'gv-side'+(open?' gv-open':'')} aria-label="Workspace menu">
  <div className="gv-row"><Link className="gv-brand" to="/"><Wordmark/></Link><button className="gv-mobile" onClick={()=>show(false)} aria-label="Close menu"><X/></button></div>
  <small className="gv-section">{tr('Workspace')}</small>
  <nav aria-label="Main navigation">{groups.map(({name,Icon,pages,active})=><Link key={name} to={pages[0].to} aria-current={active?'location':undefined} onClick={()=>show(false)}><Icon size={18}/>{name}{active&&<ChevronRight size={15}/>}</Link>)}</nav>
  <div className="gv-bottom">
   {admin&&<Link to="/owner"><ShieldCheck size={17}/>{tr('Control centre')}</Link>}
   {['owner','member'].includes(role)&&!focusedWork&&['growth','agency','enterprise'].includes(workspace?.plan)&&<Link to="/dashboard/operations" onClick={()=>show(false)}><Globe2 size={17}/>{focusedWebsite?'Domain settings':'Business operations'}</Link>}
   {canSee('subscription')&&<Link className="gv-plan" to="/dashboard/subscription" onClick={()=>show(false)}>
    <div className="gv-row"><b>{plan?.plans?.[plan.plan]?.name||workspace?.plan||'Workspace'} plan</b><ArrowUpRight size={16}/></div>
    <small>{plan?.subscriptionStatus==='active'&&plan.usage?.scansRemaining!=null?plan.usage.scansRemaining+' scans left this month':'View plans and usage'}</small>
   </Link>}
   <Link to="/"><Globe2 size={16}/>{tr('Visit website')}</Link>
   <div className="gv-row gv-user"><span>{user?.avatar?<img src={user.avatar} alt="" style={{width:35,height:35,borderRadius:12,objectFit:'cover'}}/>:name[0].toUpperCase()}</span><div><strong>{name}</strong><small>{role?.replaceAll('_',' ')}</small></div><button aria-label={tr('Logout')} onClick={()=>{logout();navigate('/login',{replace:true})}}><LogOut size={17}/></button></div>
  </div>
 </aside>
 <main className={'gv-body'+(mode==='simple'?' gv-simple-body':'')}>
  <style>{` .gv-simple-bottom{display:none} @media(max-width:767px){.gv-simple-body{padding-bottom:calc(80px + env(safe-area-inset-bottom,0px))}.gv-simple-bottom{position:fixed;bottom:0;left:0;right:0;z-index:30;display:flex;justify-content:space-around;gap:2px;padding:8px 4px calc(8px + env(safe-area-inset-bottom,0px));background:var(--surface,#fff);color:var(--text-primary,#172033);border-top:1px solid #8884;box-shadow:0 -4px 18px #0001}.gv-simple-bottom a{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:48px;text-decoration:none;color:inherit;font-size:10px;text-align:center}.gv-simple-bottom a[aria-current]{color:#6366f1;font-weight:700}.gv-simple-bottom svg{flex-shrink:0} } `}</style>
  <header className="gv-top">
   <button className="gv-mobile" aria-label="Open menu" onClick={()=>show(true)}><Menu/></button>
   <div className="gv-work">{workspace?.brandPhoto&&<img src={workspace.brandPhoto} alt="" style={{width:28,height:28,borderRadius:8,objectFit:'cover',float:'left',marginRight:8}}/>}<WorkspaceSwitcher/><strong>{workspace?.name||'My Workspace'}</strong></div>
   <button className="gv-search" aria-label="Find a feature" onClick={()=>find(true)}><Search size={17}/><span>{tr('Find a feature')}</span><kbd>Ctrl K</kbd></button>
   <select className="gv-lang" aria-label="Navigation and help language" value={lang} onChange={e=>changeLanguage(e.target.value)} title="Navigation and guide language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option></select>
   {simpleGuide&&help}
   <Theme/>
   {canSee('notifications')&&<Link to="/dashboard/notifications" aria-label="Notification settings"><Bell size={18}/></Link>}
  </header>
  {current?.pages.length>1&&<nav className="gv-tabs" aria-label={current.name}>{current.pages.map(p=><Link key={p.to} to={p.to} aria-current={p.active?'page':undefined}>{p.label}</Link>)}</nav>}
  <div className="page-content">
   {!blocked&&id==='settings'&&access&&role==='owner'&&<AccessRequest language={lang} access={access}/>}
   {!blocked&&audience&&id==='overview'&&role==='owner'&&<TrialStatus workspace={workspace} lang={lang} billing={canSee('subscription')}/>}
   {!blocked&&!professional&&id==='overview'&&canSee('presence')&&<HomeAgent websiteOnly={focusedWebsite} language={lang} t={a=>a[lang==='hi'?1:lang==='hinglish'?2:0]} dashboard/>}
   {preferenceNote&&<p role="status">{preferenceNote}</p>}
   {(content.announcement||cfg.note)&&<div className="announcement">{[content.announcement,cfg.note].filter(Boolean).join(' · ')}</div>}
   {blocked?<section className="surfaceV"><h2>{content.maintenance?'Maintenance in progress':'Page unavailable'}</h2><Link to="/">Back to home</Link></section>:(mode==='simple'&&id==='overview'&&role!=='client_viewer'?<SimpleHome plan={workspace?.plan} key={workspace?.id} name={name} canSee={canSee} role={role} tr={tr} businessId={businessId} selectBusiness={selectBusiness} goal={goal} language={lang} setup={role==='owner'?workspace?.simpleSetup:null}/>:<Outlet context={{businessId,selectBusiness,drafts,experienceMode:mode,language:lang,lang:lang==='hinglish'?'en':lang}}/>)}
  </div>
 {mode==='simple'&&<nav className="gv-simple-bottom" aria-label="Quick navigation">{quick.map(({name,Icon,pages,active})=><Link key={name} to={pages[0].to} aria-current={active?'location':undefined}><Icon size={21}/><span>{name}</span></Link>)}</nav>}
 </main>
 {search&&<Finder items={items} close={()=>find(false)}/>}
 {!simpleGuide&&help}
 </div>
}


