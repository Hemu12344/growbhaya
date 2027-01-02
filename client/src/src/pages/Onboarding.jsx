import LocalSetup from '../../simple/LocalSetup'
import {sameSession} from '../../sessionPolicy.mjs'
import {publicRollout,setupSuggestion} from '../../simple/startChoice.mjs'
import {resumeRegistration} from '../../simple/shopHandoff.mjs'
import FirstWebsite from '../../simple/FirstWebsite'
import GuidedSetup from '../../simple/GuidedSetup'
import BusinessLookup from './BusinessLookup'
import { mockOnly, defaultProviders } from '../../siteState'
import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
ArrowLeft,
ArrowRight,
Building2,
Check,
CheckCircle2,
ChevronRight,
Globe2,
MapPin,
Sparkles,
Target,
Bot,
Rocket,
LoaderCircle, Store, BriefcaseBusiness, ShoppingBag, Megaphone, Users, TrendingUp,
} from 'lucide-react'

import api from '../services/api'
import {useAuth} from '../context/authState'
import {saveExperiencePreference} from '../services/experience'
import {DraftPanel} from './SmartProfile'
import {useDrafts,splitItems} from './useDrafts'
import SetupSuggestions from './SetupSuggestions'
import '../css/Onboarding.css'
import './setupLayout.css'

const steps = [
'Welcome',
'Business',
'Services',
'AI providers',
'Complete',
]

function LocalStart({user,workspace}){
  const [review]=useState(()=>resumeRegistration(sessionStorage,user,workspace))
  return review?<GuidedSetup FullSetup={FullSetup} review={review}/>:<FirstWebsite/>
}

function Onboarding() {
const {user,workspace}=useAuth()
if (user?.workspaceRole==='owner' && workspace?.simpleSetup?.first) {
  if(workspace.simpleSetup.firstWebsite)return <LocalStart key={(user.id||user._id)+':'+workspace.id} user={user} workspace={workspace}/>
  return <GuidedSetup key={user.id+':'+workspace.id} FullSetup={FullSetup}/>
}
const hint=setupSuggestion(window.location.search,user?.workspaceRole==='owner'&&localStorage.getItem('rankai_onboarding_pending')==='true')
return <FullSetup key={[user?.id||user?._id,workspace?.id||workspace?._id].join(":")} suggestion={hint}/>
}

function FullSetup({initialType,initialLanguage,onBack,suggestion={}}) {
const navigate = useNavigate()
const {user,workspace,refreshUser}=useAuth()

const [session]=useState(()=>localStorage.getItem('rankai_token'))
const [quick,setQuick]=useState(()=>suggestion.businessType==='small' && publicRollout(import.meta.env.VITE_LOCAL_CONVERSATION))
const [status,setStatus]=useState('')
const currentSession=()=>sameSession(session,localStorage.getItem('rankai_token'))
const [step, setStep] = useState(initialType ? 1 : 0)
const [businessType, setBusinessType] = useState(initialType || suggestion.businessType || 'small')
const [language, setLanguage] = useState(initialLanguage || suggestion.language || 'en')
const [goal, setGoal] = useState(suggestion.goal || 'customers')
const simple = businessType === 'small'
const saveExperience = () => saveExperiencePreference(user,workspace,{businessType,language,goal,mode:simple?'simple':'advanced'},session)
const createdBusiness = useRef(null)
const saveInProgress=useRef(false)
const [saving, setSaving] = useState(false)
const [error, setError] = useState('')

const [business, setBusiness] = useState({
name: '',address:'',phone:'',hours:'',postalCode:'',googleBusinessUrl:'',googlePlaceId:'',
category: '',
website: '',
country: 'India',
state: '',
presence: '',
city: '',
area: '',
description: '',
products: '',
targetAudience: '',
services: '',
keywords: '',
})

const ai=useDrafts(business)
const [providers, setProviders] = useState(defaultProviders)

const updateBusiness = (event) => {
const { name, value } = event.target

setBusiness((current) => ({
...current,
[name]: value,
}))

setError('')
}

const toggleProvider = (provider) => {
setProviders((current) =>
current.includes(provider)
? current.filter((item) => item !== provider)
: [...current, provider],
)

setError('')
}

const nextStep = () => {
setError('')

if (step === 1) {
if(business.country.trim().toLowerCase()==='india'&&business.postalCode&&!/^[1-9]\d{5}$/.test(business.postalCode.trim()))return setError('Enter a valid six-digit PIN.')
if(business.phone&&!/^\+?[0-9 ()-]{7,40}$/.test(business.phone.trim()))return setError('Check your business phone number.')
if (
!business.name.trim() ||
!business.category.trim() ||
!business.country.trim() ||
!business.city.trim()
) {
setError(
'Business name, category, country and district / city are required.',
)
return
}
}

if (step === 3 && providers.length === 0) {
setError('Please select at least one AI provider.')
return
}

setStep((current) => simple && current === 1 ? 4 : Math.min(current + 1, 4))
}

const previousStep = () => {
if (onBack && step === 1) return onBack()
setError('')
setStep((current) => simple && current === 4 ? 1 : Math.max(current - 1, 0))
}

const finishSetup = async () => {
if (saveInProgress.current || saving || status==='unverified') return
if (!currentSession()) return setError(quick?'expired':'Your session changed. Reload before continuing.')

setError('')

if (
!business.name.trim() ||
!business.category.trim() ||
!business.country.trim() ||
!business.city.trim()
) {
setError(
'Business name, category, country and district / city are required.',
)
setStep(1)
return
}

if (!simple && providers.length === 0) {
setError('Please select at least one AI provider.')
setStep(3)
return
}

const toArray = splitItems

saveInProgress.current=true
setSaving(true)

try {
if (!createdBusiness.current) {
const response=await api.post('/businesses', {
name: business.name.trim(),
address:business.address.trim(),phone:business.phone.trim(),postalCode:business.postalCode.trim(),
hours:business.hours.trim(),googlePlaceId:business.googlePlaceId,googleBusinessUrl:business.googleBusinessUrl.trim(),
category: business.category.trim(),
website: business.website.trim(),
city: business.city.trim(),
area: business.area.trim(),
description: business.description.trim(),
services: toArray(business.services),
products: toArray(business.products),
targetAudience: business.targetAudience.trim(),
keywords: toArray(business.keywords),
country: business.country.trim(),
state: business.state.trim(),
}, {expectedSession:session})
createdBusiness.current=response.data?.data?._id||response.data?.data?.id||true
}

if (!currentSession()) throw new Error('Session changed')
if(!mockOnly)localStorage.setItem('rankai_providers',providers.join(','))
await saveExperience()
if (!currentSession()) throw new Error('Session changed')
localStorage.removeItem('rankai_onboarding_pending')

if(workspace?.simpleSetup?.first) void refreshUser()
navigate('/dashboard'+(typeof createdBusiness.current==='string'?'?business='+encodeURIComponent(createdBusiness.current):''), { replace: true })
} catch (err) {
if (!currentSession()) {
  setError(quick?'expired':'Your session changed. Reload before continuing.')
} else if (!quick) {
  setError(err.response?.data?.message || 'Unable to save your business. Please try again.')
} else if (createdBusiness.current) {
  setStatus('created')
  setError('preferenceRetry')
} else if (err.response?.status>=400 && err.response.status<500 && err.response.status!==408) {
  setError('fixDetails')
} else {
  // A lost response is not proof of failure. Never replay a non-idempotent create.
  setStatus('unverified')
  setError('checkSave')
}
} finally {
saveInProgress.current=false
setSaving(false)
}
}

if (quick) return <LocalSetup
  {...{business,session,language,setLanguage,saving,status,error}}
  reviewing={step===4}
  onChange={changes=>{setError('');setBusiness(old=>({...old,...changes}))}}
  onReview={review=>{setError('');setStep(review?4:1)}}
  onManual={page=>{setStep(page);setQuick(false);setError('')}}
  onConfirm={finishSetup}
  openDashboard={()=>{
    if(!currentSession()) return window.location.replace('/dashboard')
    if(status==='unverified') localStorage.removeItem('rankai_onboarding_pending')
    navigate('/dashboard',{replace:true})
  }}
/>

const displayedSteps = simple ? [0,1,4] : [0,1,2,3,4]
const displayIndex=displayedSteps.indexOf(step)
const progress = ((displayIndex + 1) / displayedSteps.length) * 100

return (
<main className="onboarding-page gv-setup">
<div className="onboarding-ambient onboarding-ambient-one" />
<div className="onboarding-ambient onboarding-ambient-two" />

<header className="onboarding-header">
<div className="onboarding-brand">
<div className="onboarding-brand-icon">
<Sparkles size={22} />
</div>

<span>
Grow<span>bhaya</span>
</span>
</div>

<div className="onboarding-header-label">
ACCOUNT SETUP
</div>
</header>

<div className="onboarding-container">
<div className="onboarding-progress">
<div className="onboarding-progress-top">
<span>Getting started</span>
<span>
Step {displayIndex + 1} of {displayedSteps.length}
</span>
</div>

<div className="onboarding-progress-track">
<div
className="onboarding-progress-fill"
style={{ width: `${progress}%` }}
/>
</div>

<div className="onboarding-step-labels">
{displayedSteps.map(index => (

<span
key={steps[index]}
className={index <= step ? 'completed' : ''}
>
{steps[index]}
</span>
))}
</div>
</div>

<section className="onboarding-card">
{step === 0 && (
<div className="onboarding-welcome ob-v2-welcome">
<div className="onboarding-hero-icon"><Sparkles size={30}/></div>
<h1>Set up your business</h1>
<p className="onboarding-description">Tell us what you do and what you want to achieve.</p>
<h2>What kind of business do you run?</h2>
<div className="ob-v2-options" role="group" aria-label="Business type">
{[
['small','Local shop or small business','Local services, retail, food and wellness',Store],
['medium','Growing business','More customers, team and growth tools',TrendingUp],
['large','Established company','Search, AI visibility and growth reports',Building2],
['agency','Agency','Manage and grow multiple client businesses',BriefcaseBusiness]
].map(([id,label,desc,Icon])=><button type="button" key={id} className="ob-v2-option" aria-pressed={businessType===id} onClick={()=>setBusinessType(id)}><Icon size={25}/><span><strong>{label}</strong><small>{desc}</small></span><i>{businessType===id&&<Check size={15}/>}</i></button>)}
</div>
<h2>What matters most right now?</h2>
<div className="ob-v2-goals" role="group" aria-label="Main goal">
{[['customers','Get more customers',Users],['sales','Sell more online',ShoppingBag],['visibility','Be found online',Globe2],['marketing','Promote my business',Megaphone]].map(([id,label,Icon])=><button type="button" key={id} aria-pressed={goal===id} onClick={()=>setGoal(id)}><Icon size={18}/>{label}</button>)}
</div>
<h2>Choose your language</h2>
<div className="ob-v2-goals" role="group" aria-label="Preferred language">{[['en','English'],['hi','हिन्दी'],['hinglish','Hinglish']].map(([id,label])=><button key={id} type="button" aria-pressed={language===id} onClick={()=>setLanguage(id)}>{label}</button>)}</div>
<div className="ob-v2-note"><CheckCircle2 size={21}/><span><strong>{simple?'3 steps to get started':'5 steps to get started'}</strong><small>{simple?'No AI configuration needed. Start selling, getting enquiries and promoting your shop.':'Full business profile, AI configuration and growth tools.'}</small></span></div>
</div>
)}

{step===1&&<BusinessLookup business={business} setBusiness={setBusiness}/>}
{step === 1 && simple && (<div className="onboarding-form-step ob-v2-simple"><div className="onboarding-step-icon"><Store size={23}/></div><h1>Tell us about your shop.</h1><p className="onboarding-description">Review the details customers use to find you.</p><div className="onboarding-form-grid"><label className="onboarding-field full"><span>Business name *</span><input name="name" value={business.name} onChange={updateBusiness} placeholder="e.g. Sharma Kirana Store" autoComplete="organization"/></label><div className="onboarding-field full"><span>What kind of business? *</span><div className="ob-v2-goals">{['Grocery / Kirana','Restaurant / Café','Clothing / Retail','Salon / Beauty','Clinic / Wellness','Services'].map(category=><button type="button" aria-pressed={business.category===category} key={category} onClick={()=>setBusiness(v=>({...v,category}))}>{category}</button>)}</div><input aria-label="Business category" name="category" value={business.category} onChange={updateBusiness} placeholder="Or enter another category"/></div><label className="onboarding-field"><span>City / district *</span><input name="city" value={business.city} onChange={updateBusiness} placeholder="e.g. Mathura" autoComplete="address-level2"/></label><label className="onboarding-field"><span>Country *</span><input name="country" value={business.country} onChange={updateBusiness} autoComplete="country-name"/></label><label className="onboarding-field full"><span>Area / locality (optional)</span><input name="area" value={business.area} onChange={updateBusiness} placeholder="e.g. Krishna Nagar"/></label><label className="onboarding-field full"><span>What do you sell or offer? (optional)</span><textarea name="products" value={business.products} onChange={updateBusiness} placeholder="Milk, groceries, snacks…" rows={3}/></label><label className="onboarding-field full"><span>Existing website (optional)</span><input name="website" value={business.website} onChange={updateBusiness} placeholder="https://…"/></label></div></div>)}
{step === 1 && !simple && (
<div className="onboarding-form-step">
<div className="onboarding-step-icon">
<Building2 size={23} />
</div>

<div className="onboarding-eyebrow">
BUSINESS PROFILE
</div>

<h1>Tell us about your business.</h1>

<p className="onboarding-description">
Enter the name and location your customers know.
</p>


<div className="onboarding-form-grid">
<label className="onboarding-field full">
<span>Business name *</span>
<input
name="name"
value={business.name}
onChange={updateBusiness}
placeholder="Enter your business name"
required
/>
</label>

<div className="gv-field-group">
<label className="onboarding-field full">
<span>Business category *</span>
<input
name="category"
value={business.category}
onChange={updateBusiness}
placeholder="Enter your business category"
required
/>
</label>
<DraftPanel field="category" business={business} setBusiness={setBusiness} ai={ai} />
</div>

<label className="onboarding-field full">
<span>Website (optional)</span>
<input
name="website"
value={business.website}
onChange={updateBusiness}
placeholder="https://example.com"
/>
</label>

<SetupSuggestions business={business} setBusiness={setBusiness} />


<div className="gv-field-group">
<label className="onboarding-field full">
<span>Business description</span>
<textarea
name="description"
value={business.description}
onChange={updateBusiness}
placeholder="Describe your business and what makes it useful to customers..."
rows={3}
/>
</label>
<DraftPanel field="description" business={business} setBusiness={setBusiness} ai={ai} />
</div>
</div>
</div>
)}

{step===1&&<div className="onboarding-form-grid">
{[...(simple?[['state','State / region',100]]:[]),['postalCode','PIN / postal code',16],['phone','Business phone',40],['address','Full street address',500],['googleBusinessUrl','Google Maps link',1000]].map(([key,label,max])=><label key={key} className={'onboarding-field '+(max>100?'full':'')}><span>{label}</span><input name={key} type={key==='phone'?'tel':'text'} maxLength={max} value={business[key]} onChange={updateBusiness}/></label>)}
<label className="onboarding-field full"><span>Opening hours</span><textarea name="hours" rows={4} maxLength={1500} value={business.hours} onChange={updateBusiness}/></label>
</div>}
{step === 2 && (
<div className="onboarding-form-step">
<div className="onboarding-step-icon">
<Target size={23} />
</div>

<div className="onboarding-eyebrow">
STEP 03 · SERVICES & KEYWORDS
</div>

<h1>What do you offer?</h1>

<p className="onboarding-description">
Help Growbhaya understand what customers might ask AI
assistants when searching for your services.
</p>

<div className="onboarding-form-grid single">

<div className="gv-field-group">
<label className="onboarding-field full">
<span>Products (optional)</span>
<textarea name="products" value={business.products} onChange={updateBusiness} rows={2} placeholder="Separate products with commas" />
</label>
<DraftPanel field="products" business={business} setBusiness={setBusiness} ai={ai} />
</div>
<div className="gv-field-group">
<label className="onboarding-field full">
<span>Target audience (optional)</span>
<input name="targetAudience" value={business.targetAudience} onChange={updateBusiness} placeholder="Who do you serve?" />
</label>
<DraftPanel field="targetAudience" business={business} setBusiness={setBusiness} ai={ai} />
</div>
<div className="gv-field-group">
<label className="onboarding-field full">
<span>Services offered</span>
<textarea
name="services"
value={business.services}
onChange={updateBusiness}
placeholder="Enter services separated by commas"
rows={4}
/>

</label>
<DraftPanel field="services" business={business} setBusiness={setBusiness} ai={ai} />
</div>

<div className="gv-field-group">
<label className="onboarding-field full">
<span>Target keywords</span>
<textarea
name="keywords"
value={business.keywords}
onChange={updateBusiness}
placeholder="Enter keywords separated by commas"
rows={4}
/>

</label>
<DraftPanel field="keywords" business={business} setBusiness={setBusiness} ai={ai} />
</div>
</div>

<div className="onboarding-tip">
<Sparkles size={17} />
<span>
More relevant business information can help generate
better customer-intent prompts.
</span>
</div>
</div>
)}

{step === 3 && (
<div className="onboarding-form-step">
<div className="onboarding-step-icon">
<Bot size={23} />
</div>

<div className="onboarding-eyebrow">
STEP 04 · AI CONFIGURATION
</div>

<h1>Choose your AI providers.</h1>

<p className="onboarding-description">
Select the providers you want to use for your AI
visibility scans.
</p>

{mockOnly?<div>Mock AI · simulated development data</div>:<div className="onboarding-provider-list">
<button
type="button"
className={`onboarding-provider ${
providers.includes('gemini') ? 'selected' : ''
}`}
onClick={() => toggleProvider('gemini')}
>
<div className="onboarding-provider-logo gemini-logo">
G
</div>

<div>
<strong>Google Gemini</strong>
<small>
AI-powered business discovery analysis
</small>
</div>

<span className="onboarding-provider-check">
{providers.includes('gemini') && (
<Check size={16} />
)}
</span>
</button>

<button
type="button"
className={`onboarding-provider ${
providers.includes('openai') ? 'selected' : ''
}`}
onClick={() => toggleProvider('openai')}
>
<div className="onboarding-provider-logo openai-logo">
<Bot size={21} />
</div>

<div>
<strong>OpenAI</strong>
<small>
AI-powered search response analysis
</small>
</div>

<span className="onboarding-provider-check">
{providers.includes('openai') && (
<Check size={16} />
)}
</span>
</button>
</div>}

<div className="onboarding-tip">
<Globe2 size={17} />
<span>
Actual provider availability depends on backend
configuration and valid API credentials.
</span>
</div>
</div>
)}

{step === 4 && (
<div className="onboarding-complete">
<div className="onboarding-complete-icon">
<CheckCircle2 size={42} />
</div>

<div className="onboarding-eyebrow">
SETUP READY
</div>

<h1>Review your business details</h1>

<p className="onboarding-description">
Review your business information and complete setup.
Your business profile will be saved to your workspace.
</p>

<div className="onboarding-summary">
<div>
<Building2 size={17} />
<span>Business</span>
<strong>{business.name || 'Not entered'}</strong>
</div>

<div>
<MapPin size={17} />
<span>Location</span>
<strong>
{[business.address||[business.area,business.city,business.state,business.country].filter(Boolean).join(", "),business.postalCode]
.filter(Boolean)
.join(', ') || 'Not entered'}
</strong>
</div>

<div>
<Building2 size={17}/><span>Category</span><strong>{business.category}</strong></div>
{business.phone&&<div><span>Phone</span><strong>{business.phone}</strong></div>}
<div><Bot size={17} />
<span>Selected providers</span>
<strong>
{simple ? 'Automatic configuration' : providers.length ? providers.join(', ') : 'None selected'}
</strong>
</div>
</div>

<div className="onboarding-tip">
<Rocket size={17} />
<span>
{simple ? 'Your dashboard will guide you to your first goal, with a website builder and customer tools in one place.' : 'Your business profile and selected preferences will be saved before opening your workspace.'}
</span>
</div>
</div>
)}

{error && (
<div
className="onboarding-error"
role="alert"
style={{
marginTop: '16px',
padding: '12px 14px',
borderRadius: '10px',
color: '#a32121',
background: 'rgba(239, 68, 68, 0.10)',
border: '1px solid rgba(239, 68, 68, 0.25)',
fontSize: '14px',
}}
>
{error}
</div>
)}

<div className="onboarding-actions">
{step > 0 ? (
<button
type="button"
className="onboarding-back-button"
onClick={previousStep}
disabled={saving}
>
<ArrowLeft size={17} />
Back
</button>
) : null}

{step < 4 ? (
<button
type="button"
className="onboarding-next-button"
onClick={nextStep}
disabled={
(step === 1 &&
(!business.name.trim() ||
!business.category.trim() ||
!business.country.trim() ||
!business.city.trim())) ||
(step === 3 && providers.length === 0) ||
saving
}
>
{step === 0 ? "Let's begin" : 'Continue'}
<ArrowRight size={17} />
</button>
) : (
<button
type="button"
className="onboarding-next-button"
onClick={finishSetup}
disabled={saving}
>
{saving ? 'Saving business...' : 'Open my dashboard'}

{saving ? (
<LoaderCircle
size={18}
className="animate-spin"
/>
) : (
<ChevronRight size={17} />
)}
</button>
)}
</div>
</section>

<p className="onboarding-footer">
Growbhaya · Your business growth partner
</p>
</div>
</main>
)
}

export default Onboarding