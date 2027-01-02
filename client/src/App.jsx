import {publicRollout as studioEnabled} from './simple/startChoice.mjs'
import {registrationDestination} from './simple/entryDraft.mjs'
import BusinessLookup from './src/pages/BusinessLookup'
import LegalPage from './legal/LegalPage'
import { getLegalPage } from './legal/content'
const StartStore=lazy(()=>import('./studio/StartStore'))
const GrowbhayaStudio=lazy(()=>import('./studio/Studio'))
const PublicFeedback=lazy(()=>import('./Reputation').then(module=>({default:module.PublicFeedback})))
const Market=lazy(()=>import('./simple/Market'))
const SharedReport=lazy(()=>import('./desks/SharedReport'))
const PublicPresence=lazy(()=>import('./Presence').then(module=>({default:module.PublicPresence})))
const Leads=lazy(()=>import('./Leads'))
const Home=lazy(()=>import('./Home'))
import { scheduleEffect } from './scheduleEffect.js'
import Verify from './Verify'
import './upgrade.css'
const Rankings=lazy(()=>import('./Rankings'))
const WebsiteCrawler = lazy(
  () => import('./src/pages/WebsiteCrawler')
)
import Account,{VerifyEmail} from './Account'
import Landing, { Theme } from './src/Site'
import { pageList } from './src/components/publicPages'
import { searchIndexPolicy } from './searchIndex.mjs'
import { useSite, mockOnly, defaultProviders } from './siteState'
const Owner=lazy(()=>import('./Owner'))
const Reach=lazy(()=>import('./simple/Reach'))
const Operations=lazy(()=>import('./v2/Operations'))
const DashboardLayout=lazy(()=>import('./DashboardLayout'))
import { useEffect, useState, lazy, Suspense } from 'react'

import {
Navigate,
Routes,
Route,
Link,
useLocation,
} from 'react-router-dom'

import {
ArrowUpRight,
Building2,
Check,
ChevronRight,
Command,
LoaderCircle,
Plus,
Search,
Sparkles,
Zap,
X,
ScanSearch,
RefreshCw,
} from 'lucide-react'

import AuthPage from './src/pages/AuthPage'
import AuthGuard from './src/components/AuthGaurd'
import { useAuth } from './src/context/authState'

import api,{previewOnly} from './src/services/api'

const Intelligence=lazy(()=>import('./src/pages/Intelligence'))
const AdvancedTools=lazy(()=>import('./src/pages/AdvancedTools'))
const Recommendation=lazy(()=>import('./src/pages/Recommendations'))
const Analytics=lazy(()=>import('./src/pages/Analytics'))
const ScanDetails=lazy(()=>import('./src/pages/scanDetails'))
const Reports=lazy(()=>import('./src/pages/Reports'))
const SettingsPage=lazy(()=>import('./src/pages/Settings'))
const TeamMembers=lazy(()=>import('./src/pages/TeamMembers'))
const Subscription=lazy(()=>import('./src/pages/Subscription'))
const Notifications=lazy(()=>import('./src/pages/Notifications'))
const Onboarding=lazy(()=>import('./src/pages/Onboarding'))
const AcceptInvitation=lazy(()=>import('./src/pages/AcceptInvitation'))
const WorkspaceManagement=lazy(()=>import('./src/pages/WorkspaceManagement'))

const cn = (...classes) => classes.filter(Boolean).join(' ')

// REUSABLE COMPONENTS

function PageHeading({ eyebrow, title, description, action }) {
return (
<div className="page-heading">
<div>
<div className="eyebrow">{eyebrow}</div>
<h1>{title}</h1>
<p>{description}</p>
</div>

{action}
</div>
)
}

function BusinessRow({ business }) {
return (
<div className="business-row">
<div className="business-avatar">
<Building2 size={19} />
</div>

<div className="business-info">
<b>{business.name}</b>
<span>
{business.category || 'Uncategorised'}
{' · '}
{business.city || 'Location not set'}
{business.area ? ` · ${business.area}` : ''}
</span>
</div>

<span
className={cn(
'business-status',
business.isActive === false && 'inactive',
)}
>
{business.isActive === false ? 'Inactive' : 'Active'}
</span>

<ChevronRight size={17} className="muted-icon" />
</div>
)
}

function Loading() {
return (
<div className="loading-state">
<LoaderCircle className="spin" size={22} />
Loading workspace data...
</div>
)
}

function EmptyState({ icon: Icon, title, text }) {
return (
<div className="empty-state">
<div className="empty-icon">
<Icon size={24} />
</div>

<b>{title}</b>
<p>{text}</p>
</div>
)
}

// OVERVIEW PAGE

// BUSINESSES PAGE

function Businesses() {
const { user }=useAuth()
const canEdit=['owner','admin','agency_manager'].includes(user?.workspaceRole)
const [editing,setEditing]=useState(null)
const [businesses, setBusinesses] = useState([])
const [loading, setLoading] = useState(true)
const location=useLocation()
const [showForm, setShowForm] = useState(canEdit && location.state?.createBusiness===true)
const [saving, setSaving] = useState(false)
const [message, setMessage] = useState('')
const [error, setError] = useState('')

const [form, setForm] = useState({
name: '',
category: '',
city: '',
area: '',
website: '',
description: '',
services: '',
keywords: '',
aliases: '',
products: '', state: '', country: 'India', targetAudience: '', serviceAreas: '', googleBusinessUrl: '',
})

const load = async () => {
setError('')

try {
const res = await api.get('/businesses')
setBusinesses(res.data.data || [])
} catch {
setError('Unable to load businesses. Check backend connection.')
} finally {
setLoading(false)
}
}

useEffect(() => {
let ignore = false

const fetchBusinesses = async () => {
try {
const res = await api.get('/businesses')

if (!ignore) {
setBusinesses(res.data.data || [])
}
} catch {
if (!ignore) {
setError('Unable to load businesses. Check backend connection.')
}
} finally {
if (!ignore) setLoading(false)
}
}

fetchBusinesses()

return () => {
ignore = true
}
}, [])

const update = (event) => {
const { name, value } = event.target

setForm((current) => ({
...current,
[name]: value,
}))
}

const submit = async (event) => {
event.preventDefault()

setSaving(true)
setError('')
setMessage('')

try {
const payload = {
name: form.name,
phone:form.phone,address:form.address,postalCode:form.postalCode,hours:form.hours,googlePlaceId:form.googlePlaceId,
category: form.category,
city: form.city,
area: form.area,
website: form.website,
description: form.description,

services: form.services
.split(',')
.map((value) => value.trim())
.filter(Boolean),

keywords: form.keywords
.split(',')
.map((value) => value.trim())
.filter(Boolean),

aliases: form.aliases.split(',').map(value=>value.trim()).filter(Boolean),
products: form.products.split(',').map(value=>value.trim()).filter(Boolean),
serviceAreas:form.serviceAreas.split(',').map(value=>value.trim()).filter(Boolean),
state:form.state,country:form.country,targetAudience:form.targetAudience,googleBusinessUrl:form.googleBusinessUrl,
}
if(editing)await api.patch('/businesses/'+editing,payload)
else await api.post('/businesses',payload)
setEditing(null)

setForm({
name: '',
category: '',
city: '',
area: '',
website: '',
description: '',
services: '',
keywords: '',
aliases: '',
products: '', state: '', country: 'India', targetAudience: '', serviceAreas: '', googleBusinessUrl: '',
})

setShowForm(false)
setMessage(editing?'Business updated successfully.':'Business added successfully.')

await load()
} catch (err) {
setError(
err.response?.data?.message ||
'Business could not be created.',
)
} finally {
setSaving(false)
}
}

return (
<>
<PageHeading
eyebrow="BUSINESS MANAGEMENT"
title="Your businesses"
description="Add and manage every business you want to monitor across AI assistants."
action={canEdit &&
<button
className="primary-button"
onClick={() => {setEditing(null);setForm({name:'',category:'',city:'',area:'',website:'',description:'',services:'',keywords:'',aliases:'',products:'',state:'',country:'India',targetAudience:'',serviceAreas:'',googleBusinessUrl:''});setShowForm(value=>!value)}}
>
<Plus size={17} />
Add business
</button>
}
/>

{message && (
<div className="success-banner">
<Check size={16} />
{message}
</div>
)}

{error && <div className="error-banner">{error}</div>}

{showForm && (
<form onSubmit={submit} className="surface-card form-card">
<div className="section-heading">
<div>
<h2>{editing?'Edit business':'Register a business'}</h2>
<p>
Review the location and contact details for this branch.
</p>
</div>

<button
type="button"
className="icon-button"
onClick={() => setShowForm(false)}
aria-label="Close form"
>
<X size={18} />
</button>
</div>

<BusinessLookup key={editing||'new'} business={form} setBusiness={setForm}/>
<div className="form-grid">
{[
['name', 'Business name', 'Business name', true],
['category', 'Category', 'Business category', true],
['city', 'City', 'City', true],
['state','State','State',false],
['address','Street address','Building and street',false],
['postalCode','PIN / postal code','Postal code',false],
['phone','Business phone','Phone number',false],
['country','Country','Country',false],
['serviceAreas','Service areas','Comma-separated cities or areas',false],
['products','Products','Comma-separated products',false],
['targetAudience','Target audience','Customer segments',false],
['googleBusinessUrl','Business listing URL','https://...',false],
['area', 'Area / locality', 'Area or locality', false],
['website', 'Website', 'https://example.com', false],
['aliases', 'Alternative names', 'Comma-separated names', false],
['services', 'Services', 'Comma-separated services', false],
['keywords', 'Target keywords', 'Comma-separated keywords', false],
].map(([name, label, placeholder, required]) => (
<label className="field" key={name}>
<span>
{label}
{required && <i> *</i>}
</span>

<input
name={name}
value={form[name]??''}
onChange={update}
placeholder={placeholder}
required={required}
/>
</label>
))}

<label className="field full-field">
<span>Opening hours</span>
<textarea name="hours" value={form.hours||''} onChange={update} rows="3"/>
</label>
<label className="field full-field">
<span>Business description</span>

<textarea
name="description"
value={form.description}
onChange={update}
placeholder="Briefly describe what this business offers..."
rows="3"
/>
</label>
</div>

<div className="form-actions">
<button
type="button"
className="secondary-button"
onClick={() => setShowForm(false)}
>
Cancel
</button>

<button className="primary-button" disabled={saving}>
{saving ? (
<LoaderCircle className="spin" size={17} />
) : (
<Plus size={17} />
)}
{editing?'Save business':'Create business'}
</button>
</div>
</form>
)}

<section className="surface-card">
<div className="section-heading">
<div>
<h2>Business directory</h2>
<p>{businesses.length} registered businesses</p>
</div>

<div className="mini-search">
<Search size={16} />
<span>All businesses</span>
</div>
</div>

{loading ? (
<Loading />
) : businesses.length ? (
businesses.map((business) => (
<div key={business._id} className="business-edit-row"><BusinessRow business={business}/>{canEdit&&<div className="flex gap-2 flex-wrap"><button className="secondary-button" onClick={()=>{setEditing(business._id);setForm(Object.fromEntries(['name','category','city','area','website','description','services','keywords','aliases','products','state','country','targetAudience','serviceAreas','googleBusinessUrl','address','phone','postalCode','hours','googlePlaceId'].map(key=>[key,Array.isArray(business[key])?business[key].join(', '):business[key]||''])));setShowForm(true);window.scrollTo({top:0,behavior:'smooth'})}}>Edit</button><button className="secondary-button" disabled={saving} onClick={async()=>{setSaving(true);try{await api.patch('/businesses/'+business._id,{isActive:business.isActive===false});await load();setMessage('Business status updated.')}catch(e){setError(e.response?.data?.message||'Could not update business.')}finally{setSaving(false)}}}>{business.isActive===false?'Restore':'Archive'}</button></div>}</div>
))
) : (
<EmptyState
icon={Building2}
title="No businesses yet"
text="Create your first business to start an AI visibility scan."
/>
)}
</section>
</>
)
}

// SCAN HISTORY PAGE

function ScanHistory() {
const {workspace}=useAuth()
const requestedBusiness = new URLSearchParams(useLocation().search).get('business')
const [businesses, setBusinesses] = useState([])
const [scans, setScans] = useState([])
const [selected, setSelected] = useState('')
const [providers, setProviders] = useState(defaultProviders)

const [loading, setLoading] = useState(true)
const [running, setRunning] = useState(false)
const [error, setError] = useState('')
const [notice, setNotice] = useState('')

const loadScans = async (businessId) => {
if (!businessId) {
setScans([])
return
}

try {
const res = await api.get(
`/scans/business/${businessId}`,
)

setScans(res.data.data || [])
} catch {
setError('Could not load scan history.')
}
}

useEffect(() => {
let ignore = false

const fetchBusinesses = async () => {
try {
const res = await api.get('/businesses',{params:{status:'active',limit:100}})
const list = res.data.data || []

if (!ignore) {
setBusinesses(list)
setSelected(requestedBusiness ? list.find(b=>b._id===requestedBusiness)?._id || '' : list[0]?._id || '')
}
} catch {
if (!ignore) {
setError('Could not load businesses.')
}
} finally {
if (!ignore) setLoading(false)
}
}

fetchBusinesses()

return () => {
ignore = true
}
}, [requestedBusiness])

useEffect(() => scheduleEffect(() => {
let ignore = false

if (!selected) {
setScans([])
return
}

const fetchScans = async () => {
try {
const res = await api.get(
`/scans/business/${selected}`,
)

if (!ignore) {
setScans(res.data.data || [])
}
} catch {
if (!ignore) {
setError('Could not load scan history.')
}
}
}

fetchScans()

return () => {
ignore = true
}
}), [selected])

useEffect(()=>{
 if(!selected||!scans.some(s=>s.status==='running'))return
 const timer=setInterval(()=>loadScans(selected),5000)
 return()=>clearInterval(timer)
},[selected,scans])
const toggleProvider = (provider) => {
setProviders((current) =>
current.includes(provider)
? current.filter((item) => item !== provider)
: [...current, provider],
)
}

const startScan = async () => {
if (!selected || !providers.length) return
if(providers.some(p=>workspace?.extraScanProviders?.includes(p))&&
  !window.confirm('Send the business prompts to '+providers.join(', ')+'? Each answer counts toward your plan.'))return

setRunning(true)
setError('')
setNotice('')

try {
const created = await api.post('/scans', {
businessId: selected,
providers,
})

const scanId = created.data.data?._id

if (!scanId) {
throw new Error('Scan ID was not returned by the server.')
}

setNotice('Scan created. Starting selected AI providers...')

await api.post(`/scans/${scanId}/run`)

setNotice(
'Scan request accepted. Results will appear when processing is complete.',
)

await loadScans(selected)
} catch (err) {
setError(
err.response?.data?.message ||
err.message ||
'Scan could not be started. Check backend logs and provider access.',
)

await loadScans(selected)
} finally {
setRunning(false)
}
}

return (
<>
<PageHeading
eyebrow="AI VISIBILITY MONITORING"
title="AI scan center"
description="Choose a business and run customer-intent prompts across selected AI providers."
/>

{error && <div className="error-banner">{error}</div>}

{notice && (
<div className="success-banner">
<Check size={16} />
{notice}
</div>
)}

<section className="surface-card scan-launch">
<div className="section-heading">
<div>
<h2>Launch a new scan</h2>
<p>One scan can test multiple AI providers.</p>
</div>

<div className="launch-icon">
<Zap size={22} />
</div>
</div>

<label className="field">
<span>Select business</span>

<select
value={selected}
onChange={(event) => setSelected(event.target.value)}
>
<option value="">Choose a business</option>

{businesses.map((business) => (
<option key={business._id} value={business._id}>
{business.name} — {business.city}
</option>
))}
</select>
</label>

<div className="provider-label">AI PROVIDERS</div>

<div className="provider-grid">
{(mockOnly?[['mock','Mock AI','Simulated answers only','M']]:[
['openai', 'OpenAI', 'OpenAI model', 'O'],
['gemini', 'Gemini', 'Google AI model', 'G'],
...(workspace?.extraScanProviders||[]).map(p=>[p,p==='claude'?'Claude':'Perplexity','Direct answer',p[0].toUpperCase()]),
]).map(([id, name, detail, letter]) => (
<button
key={id}
type="button"
className={cn(
'provider-choice',
providers.includes(id) && 'provider-selected',
)}
onClick={() => toggleProvider(id)}
aria-pressed={providers.includes(id)}
>
<span className={`provider-letter ${id}`}>
{letter}
</span>

<span>
<b>{name}</b>
<small>{detail}</small>
</span>

<span className="provider-check">
{providers.includes(id) && <Check size={14} />}
</span>
</button>
))}
</div>

<button
className="primary-button scan-button"
disabled={
!selected ||
!providers.length ||
running ||
loading
}
onClick={startScan}
>
{running ? (
<>
<LoaderCircle className="spin" size={17} />
Starting scan...
</>
) : (
<>
<Sparkles size={17} />
Run AI visibility scan
<ArrowUpRight size={17} />
</>
)}
</button>

<p className="subtle-note">
Real provider calls require valid API configuration and
network access. Scan results are shown after backend
processing.
</p>
</section>

<section className="surface-card history-card">
<div className="section-heading">
<div>
<h2>Scan history</h2>
<p>Previous scans for the selected business.</p>
</div>

<button
className="icon-button"
onClick={() => loadScans(selected)}
disabled={!selected}
aria-label="Refresh scan history"
>
<RefreshCw size={17} />
</button>
</div>

{loading ? (
<Loading />
) : !selected ? (
<EmptyState
icon={ScanSearch}
title="Select a business"
text="Add a business or choose one to view its scan history."
/>
) : scans.length ? (
scans.map((scan) => (
<Link
to={`/dashboard/scans/${scan._id}`}
className="history-row"
key={scan._id}
style={{
textDecoration: 'none',
color: 'inherit',
}}
>
<div className="history-icon">
<ScanSearch size={18} />
</div>

<div className="history-info">
<b>AI visibility scan</b>
<span>
{new Date(scan.createdAt).toLocaleString()}
{' · '}
{(scan.providers || ['mock']).join(', ')}
</span>
</div>

<span
className={cn(
'business-status',
scan.status !== 'completed' && 'inactive',
)}
>
{scan.status==='completed'&&scan.results?.some(r=>r.status==='failed')?'Partial · '+scan.results.filter(r=>r.status==='completed').length+'/'+scan.results.length:scan.status || 'pending'}
</span>

<span className="text-violet-400 text-xs font-semibold">
View report <ArrowUpRight size={14} className="inline" />
</span>
</Link>
))
) : (
<EmptyState
icon={ScanSearch}
title="No scans yet"
text="Launch your first scan to see results here."
/>
)}
</section>
</>
)
}

// NOT FOUND

function NotFound() {
return (
<div className="not-found">
<Command size={35} />
<h1>Page not found</h1>

<Link to="/dashboard" className="primary-button">
Back to dashboard
</Link>
</div>
)
}

// APP ROUTES

export default function App() {
const { isAuthenticated, loading, user, workspace, sessionUnavailable, refreshUser, logout } = useAuth()
const {content}=useSite()
const {pathname,search}=useLocation()
const pendingLocal=(user?.mobileVerified||workspace?.guidedStart==='local')&&workspace?.simpleSetup?.first
const buildingFirst=pendingLocal&&workspace.simpleSetup?.firstWebsite&&pathname==='/dashboard/presence'&&new URLSearchParams(search).get('start')==='first'
const pending=user?.workspaceRole==='owner'&&(!workspace?.advancedAccess||pendingLocal)&&workspace?.simpleSetup?.first!==false&&localStorage.getItem('rankai_onboarding_pending')==='true'
const guided=pathname==='/onboarding'&&user?.workspaceRole==='owner'&&workspace?.simpleSetup?.first
const page=content.pages[{'/login':'login','/onboarding':'onboarding','/accept-invitation':'invitation'}[pathname]]

const legalPage = getLegalPage(pathname)
const robotsPolicy = searchIndexPolicy(pathname, window.location.hostname, pageList, legalPage)
useEffect(() => {
  if (!robotsPolicy) return
  const meta = document.createElement('meta')
  meta.name = 'robots'
  meta.content = robotsPolicy
  meta.dataset.platformIndexPolicy = ''
  document.head.appendChild(meta)
  return () => meta.remove()
}, [robotsPolicy])
if (legalPage) return <LegalPage page={legalPage} Theme={Theme} />

if ((pathname==='/start-store'||pathname==='/start-store/')&&studioEnabled(import.meta.env.VITE_GROWBHAYA_STUDIO)) {
 return loading?<main role="status">Growbhaya…</main>:<Suspense fallback={<main role="status">Growbhaya…</main>}><StartStore key={[workspace?.id,user?.id].join('-')}/></Suspense>
}
if ((pathname==='/studio'||pathname==='/studio/')&&studioEnabled(import.meta.env.VITE_GROWBHAYA_STUDIO)) {
 return loading?<main role="status">Growbhaya Studio…</main>:<Suspense fallback={<main role="status">Growbhaya Studio…</main>}><GrowbhayaStudio key={[workspace?.id,user?.id].join('-')}/></Suspense>
}
if (pageList.some(page => page.path === (pathname.replace(/\/$/, '') || '/'))) return <Landing/>

if (previewOnly) return <main className="flex min-h-screen items-center justify-center bg-[#080b14] px-6 text-white">
  <section className="surface-card max-w-md p-6">
    <h1 className="text-xl font-semibold">This preview is for exploring</h1>
    <p className="my-4">Sign-in and shop changes are paused until a separate test server is connected. Try the demo with sample data.</p>
    <Link className="primary-button" to="/demo">Explore demo</Link>
  </section>
</main>

if (loading) {
return (
<div className="flex min-h-screen items-center justify-center bg-[#080b14] text-white">
<LoaderCircle
className="animate-spin text-violet-500"
size={34}
/>
</div>
)
}

if (sessionUnavailable && (pathname === '/login' || pathname === '/onboarding' || pathname === '/owner' || pathname.startsWith('/dashboard'))) {
return <main className="flex min-h-screen items-center justify-center bg-[#080b14] px-6 text-white">
  <section role="alert" className="surface-card max-w-md p-6">
    <h1 className="text-xl font-semibold">Unable to verify your session</h1>
    <p className="my-4">Your connection or Growbhaya may be temporarily unavailable. Retry without signing in again.</p>
    <div className="flex flex-wrap gap-3">
      <button className="primary-button" onClick={()=>refreshUser()}>Retry connection</button>
      <button className="secondary-button" onClick={logout}>Sign in again</button>
    </div>
  </section>
</main>
}
if(user && (user.verificationStep||(!user.emailVerified && !user.mobileVerified)) && pathname!=='/' && !pathname.startsWith('/p/') && !pathname.startsWith('/store/') && !pathname.startsWith('/feedback/') && !pathname.startsWith('/account/') && pathname!=='/accept-invitation') return <Verify key={user.id+user.verificationStep}/>
return (
<Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#080b14] text-white">Loading Growbhaya…</div>}>
 {page&&((pathname!=='/login'&&!guided)||[page.title,page.note,content.announcement].some(t=>t?.trim()))&&<div className="spread announcement"><div><b>{page.title}</b> {page.note} {content.announcement}</div>{pathname!=='/login'&&!guided&&<Theme/>}</div>}<Routes><Route path="/account/:kind" element={<Account/>}/>
<Route path="/feedback/:code" element={<PublicFeedback/>}/>
<Route path="/store/:slug" element={<Market/>}/>
<Route path="/client-review" element={<SharedReport/>}/>
<Route path="/p/:slug/:section?" element={<PublicPresence/>}/>

<Route path="/accept-invitation" element={<AcceptInvitation/>}/>
<Route
path="/login"
element={
isAuthenticated ? (
<Navigate to={pending?registrationDestination(search):'/dashboard'} replace />
) : (
<AuthPage />
)
}
/>

<Route element={<AuthGuard />}>
<Route path="/owner" element={user?.platformRole==='super_admin'?<Owner/>:<Navigate to="/dashboard" replace/>}/>
<Route path="/onboarding" element={!pendingLocal&&workspace?.advancedAccess&&workspace.advancedAccess.status!=='approved'?<Navigate replace to="/dashboard"/>:<Onboarding/>}/>
<Route path="/dashboard" element={buildingFirst&&pending?<Onboarding/>:pending?(<Navigate to="/onboarding" replace/>):(<DashboardLayout key={workspace?.id} />)}>
<Route index element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Home />} />
<Route path="operations" element={<Operations/>}/>
<Route path="reach" element={['owner','admin','agency_manager'].includes(user?.workspaceRole)?<Reach/>:<Navigate to="/dashboard" replace/>}/>
<Route path="seo" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Home mode="seo"/>}/>
<Route path="geo" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Home mode="geo"/>}/>
<Route path="growth" element={['owner','admin','agency_manager'].includes(user?.workspaceRole)?<Home mode="growth"/>:<Navigate to="/dashboard" replace/>}/>
<Route path="marketing" element={['owner','admin','agency_manager'].includes(user?.workspaceRole)?<Home mode="marketing"/>:<Navigate to="/dashboard" replace/>}/>
<Route path="content" element={['owner','admin','agency_manager'].includes(user?.workspaceRole)?<Home mode="content"/>:<Navigate to="/dashboard" replace/>}/>
<Route path="presence" element={['owner','admin'].includes(user?.workspaceRole)?<Home mode="presence"/>:<Navigate to="/dashboard" replace/>}/>
<Route path="reputation" element={['owner','admin'].includes(user?.workspaceRole)?<Home mode="reputation"/>:<Navigate to="/dashboard" replace/>}/>
<Route path="leads" element={["owner","admin","agency_manager"].includes(user?.workspaceRole)?<Leads/>:<Navigate to="/dashboard" replace/>}/>
<Route path="businesses" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Businesses />} />
<Route path="platform" element={user?.platformRole==='super_admin'?<Navigate to="/owner" replace/>:<Navigate to="/dashboard" replace/>}/>
<Route path="competitors" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Intelligence key="competitors" competitorsOnly/>}/>
<Route path="intelligence" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Intelligence/>}/>
<Route path="search" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Rankings/>}/>
<Route path="tools"  element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<AdvancedTools/>}/>
<Route path="scans" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<ScanHistory />} />
<Route path="scans/:scanId" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<ScanDetails />} />
<Route path="analytics" element={<Analytics/>}/>
<Route path="recommendations" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Recommendation/>}/>
<Route path="reports" element={<Reports/>}/>
<Route path="settings" element={<><VerifyEmail/><SettingsPage/></>}/>
<Route path="team" element={['owner','admin'].includes(user?.workspaceRole)?<TeamMembers/>:<Navigate to="/dashboard" replace/>}/>
<Route path="subscription" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Subscription/>}/>
<Route path="notifications" element={user?.workspaceRole==='client_viewer'?<Navigate to="/dashboard/reports" replace/>:<Notifications/>}/>
<Route path="workspace" element={<WorkspaceManagement/>}/>
<Route
  path="crawler"
  element={
    user?.workspaceRole === 'client_viewer'
      ? <Navigate to="/dashboard/reports" replace />
      : <WebsiteCrawler />
  }
/>
</Route>
</Route>

<Route path="*" element={<NotFound />} />
</Routes>
</Suspense>
)
}
