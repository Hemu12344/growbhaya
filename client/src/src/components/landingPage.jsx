import Entry from '../../v2/Entry'
import {journeys} from '../../v2/paths.mjs'
import FirstStep from '../../studio/FirstStep'
import {ProductStories, DemoPreference} from '../../landing/ProductStories'
import LandingPreferences from '../../landing/LandingPreferences'
import {preference,rememberLanding} from '../../landing/preferences.mjs'
import AdaptiveHome from './AdaptiveHome'
import {previewOnly} from '../services/api'
import {marketingOrigin} from '../../publicOrigin.mjs'
import { useEffect } from 'react'
import {initialChoice,publicRollout,readChoice} from '../../simple/startChoice.mjs'
import {entryLink} from '../../simple/entryDraft.mjs'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Check, CirclePlay, Plus } from 'lucide-react'
import LegalLinks from '../../legal/LegalLinks'
import BusinessPreview, { Wordmark } from './BusinessPreview'
import PublicNav from './PublicNav'
import Pricing from './Pricing'
import SearchTour from './SearchTour'
import { pageList, products, resources, solutions, guides } from './publicPages'
import '@fontsource-variable/dm-sans'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './publicSite.css'

const adaptive=publicRollout(import.meta.env.VITE_ADAPTIVE_HOME)

const oldLinks = {
  '#pricing':'/pricing', '#platform':'/products', '#features':'/products',
  '#solutions':'/solutions', '#how-it-works':'/demo', '#example':'/demo', '#faq':'/faq',
}

const questions = [
  ['Can I try Growbhaya without a card?', 'Yes. Your signup page shows your trial duration. You can review plan limits on the pricing page and choose whether to buy more time.'],
  ['Do I need an existing website?', 'No. You can create a business page from your details. You can also track a website you already own.'],
  ['Which plan includes an online store?', 'Growth, Max and Enterprise support a store and booking requests. Payment collection depends on your merchant setup.'],
  ['How do I check Google and Bing rankings?', 'Add your website and a search phrase. With SerpApi connected, Growbhaya checks up to ten organic results in India. You can also paste ordered URLs for a manual check. Maps and ads are excluded.'],
  ['How does AI visibility work?', 'A scan records which providers mention your business in their answers. You can inspect each response and available sources. Results vary with the provider, language and question.'],
  ['Can an agency use Growbhaya?', 'Yes. Group businesses in workspaces, invite teammates and share reports. The Max plan includes a portfolio view.'],
  ['Does Growbhaya guarantee higher rankings?', 'No. Search engines and AI providers decide which results appear. Use the reports to prioritise edits and check how results change.'],
]

function CallToAction({link,label,trial}) {
  return <>
    <div className="gb-buttons">
      <Link className="gb-primary" to={link}>{label}<ArrowRight size={19}/></Link>
      <Link className="gb-secondary" to="/demo"><CirclePlay size={20}/>Explore demo</Link>
    </div>
    {trial&&<div className="gb-trial"><Check size={15}/>Free trial<Check size={15}/>No card required</div>}
  </>
}

function Directory({items}) {
  return <div className="gb-directory">
    {items.map(({path,name,icon:Icon,summary})=><Link key={path} to={path}>
      <Icon size={25}/><div><b>{name}</b><p>{summary}</p></div><ArrowUpRight size={18}/>
    </Link>)}
  </div>
}

function HomePage({content,cta}) {
  // Existing workspaces can still publish their own copy through the site editor.
  const customTitle = content.headline && content.headline!=='Where do customers find you?'
  const customDescription = content.description && content.description!=='Track your website on Google and Bing, see who AI recommends, and find the next page worth improving.'
  return <>
    {adaptive?<AdaptiveHome {...{content,cta,customTitle,customDescription}}/>:<div className="gb-hero">
      <div className="gb-landscape"/>
      <div className="gb-copy">
        <h1 className={customTitle?'gb-custom':''}>{customTitle?content.headline:
          <>Grow your business,<em>all in one place.</em></>}</h1>
        <p>{customDescription?content.description:'Build your website, sell online, and turn visitors from Google and AI search into loyal customers.'}</p>
        <CallToAction {...cta}/>
      </div>
      <BusinessPreview/>
    </div>}
    {content.features!==false&&<section className="gb-story">
      {cta.enhanced?<ProductStories key={cta.choice.intent} start={cta.choice.intent} language={cta.choice.language} placement="solutions"/>:
      <img width="1100" height="733" loading="lazy" src={adaptive?'/growth/meadow.webp':'/growth/merchant.webp'} alt={adaptive?'':'A ceramics shop owner checking her phone while packing an order'}/>}
      <div>
        <span>Growbhaya for your business</span>
        <h2>What do you run?</h2>
        {solutions.map(({name,path,icon:Icon})=>
          <Link to={path} key={path}><Icon size={21}/>{name}<ArrowUpRight size={20}/></Link>
        )}
      </div>
    </section>}
    {content.testimonials?.filter(t=>t.approved).map((t,i)=>
      <blockquote key={i}>“{t.quote}”<cite>{t.author}</cite></blockquote>)}
  </>
}

function Intro({category,title,intro}) {
  return <div className="gb-intro"><span>{category}</span><h1>{title}</h1><p>{intro}</p></div>
}

function Steps({steps}) {
  return <ol className="gb-steps">{steps.map(([title,copy])=>
    <li key={title}><h2>{title}</h2><p>{copy}</p></li>
  )}</ol>
}

function Detail({page,cta,features}) {
  const product = products.includes(page)
  const guide = guides.includes(page)
  const parent = product?'/products':guide?'/guides':'/solutions'
  const related = page.links?.map(slug=>products.find(item=>item.path==='/products/'+slug))
  return <div className="gb-inner">
    <div className="gb-detail">
      <div>
        <Link to={parent}>{parent.slice(1)} / {page.name}</Link>
        <h1>{page.title||page.name}</h1>
        <p>{page.intro||page.summary}</p>
        {!guide&&<Link className="gb-primary" to={cta.signed&&page.action?page.action:cta.link}>
          {cta.signed&&page.action?'Open '+page.name:cta.label}<ArrowRight size={17}/>
        </Link>}
      </div>
      {product?<BusinessPreview initial={page.view} compact/>:guide?null:
        <aside><page.icon size={32}/><h2>How it works</h2><p>{page.example}</p></aside>}
    </div>
    {page.steps&&<Steps steps={page.steps}/>}
    {features&&related&&<Directory items={related}/>}
    {guide&&<Link className="gb-text-link" to="/guides">All guides <ArrowRight size={18}/></Link>}
  </div>
}

function PageContent({site,page,cta}) {
  switch(page.path) {
    case '/': return <HomePage content={site.content} cta={cta}/>
    case '/pricing': return <Pricing site={site} {...cta}/>
    case '/demo': return <div className="gb-inner">
      <Intro category="Product tour" title="Explore a sample business" intro="Switch between the store, leads and marketing views for a ceramics studio in Jaipur. Change the date range to compare performance."/>
      <BusinessPreview/>
      <SearchTour/>
    </div>
    case '/faq': return <div className="gb-inner gb-faq">
      <Intro category="Help" title="Common questions" intro="Find out how trials, websites and visibility reports work."/>
      {questions.map(([q,a])=><details key={q}><summary>{q}<Plus size={20}/></summary><p>{a}</p></details>)}
    </div>
    case '/products': return <div className="gb-inner">
      <Intro category="Products" title="Tools for your business" intro="Choose a starting point, from publishing your first page to following up with a customer."/>
      <Directory items={products}/>
    </div>
    case '/solutions': return <div className="gb-inner">
      <Intro category="Solutions" title="How businesses use Growbhaya" intro="Explore a workflow for your business and the tools that support it."/>
      <Directory items={solutions}/>
    </div>
    case '/guides': return <div className="gb-inner">
      <Intro category="Resources" title="Business guides" intro="Step-by-step help for opening your store, getting discovered and managing leads."/>
      <Directory items={guides}/>
    </div>
    default: return <Detail page={page} cta={cta} features={site.content.features!==false}/>
  }
}

export default function LandingPage({ site, auth, Theme }) {
  const {pathname,hash,search} = useLocation()
  const navigate=useNavigate()
  const enhanced=adaptive&&publicRollout(import.meta.env.VITE_LANDING_TOOLS)
  const choice=readChoice(search)||(enhanced&&preference()?.choice)||initialChoice(search,navigator.language)
  function choose(next) {
    if(enhanced&&preference()?.remember)rememberLanding(true,next)
    const params=new URLSearchParams(search)
    params.set('start',next.intent)
    params.set('lang',next.language)
    navigate({pathname,hash,search:params.toString()},{replace:true,preventScrollReset:true})
  }
  const path = pathname.replace(/\/$/,'')||'/'
  const {content} = site
  const signed=auth.isAuthenticated
  const trial=!previewOnly&&!signed&&!content.pauseSignup
  const guided=adaptive&&path==='/'
  const welcome=guided&&enhanced&&publicRollout(import.meta.env.VITE_GROWBHAYA_STUDIO)&&!hash&&!new URLSearchParams(search).has('start')&&!new URLSearchParams(search).has('themes')
  const signup=guided?entryLink('/login?mode=register',choice.intent,choice.language):'/login?mode=register'
  const cta={
    signed,trial,welcome,...(guided?{choice,choose,enhanced}:{}),
    link:previewOnly?'/demo':signed?'/dashboard':trial?signup:'/login',
    label:previewOnly?'Explore demo':signed?'Open dashboard':trial?content.cta||'Start free trial':'Sign in',
  }
  const page=pageList.find(item=>item.path===path)
  const hidden = (content.features===false&&/^\/(products|solutions)/.test(path)) ||
    (path==='/pricing'&&content.pricing===false)||(path==='/faq'&&content.faq===false)
  const footerGroups = [
    ...(content.features===false?[]:[['Products',products],['Solutions',solutions]]),
    ['Resources',resources.filter(item=>item.path!=='/faq'||content.faq!==false)],
  ]
  useEffect(()=>{
    const title=document.title
    const meta=document.querySelector('meta[name="description"]')
    const description=meta?.content
    document.title=path==='/'?'Growbhaya | Websites, online stores, SEO and CRM':page.name+' | Growbhaya'
    if(meta) meta.content=page.intro||page.summary||page.name+' · Websites, commerce, search visibility and lead management with Growbhaya.'
    const review=path==='/'&&hash==='#human-review'&&document.getElementById('human-review')
    if(review)review.scrollIntoView({block:'start',behavior:'instant'})
    else window.scrollTo({top:0,behavior:'instant'})
    return ()=>{
      document.title=title
      if(meta) meta.content=description
    }
  },[page,path,hash])
  if (path==='/' && oldLinks[hash]) return <Navigate replace to={oldLinks[hash]}/>
  if (hidden) return <Navigate replace to="/"/>
  const index=journeys.findIndex(row=>row.path===path)
  if(index>=0||(path==='/'&&import.meta.env.VITE_GROWBHAYA_V2!=='false'&&!new URLSearchParams(search).has('themes')&&!hash))return <>
    <link rel="canonical" href={marketingOrigin(window.location.origin)+path}/>
    <Entry key={path} {...{content,signed,index}}/>
  </>
  return <div key={path} className={'gb-public'+(path==='/'?' gb-home':'')+(guided?' gb-guided':'')}>
    <link rel="canonical" href={marketingOrigin(window.location.origin)+path}/>
    {path==='/' && marketingOrigin(window.location.origin)==='https://growbhaya.com' && <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"https://growbhaya.com/#organization","name":"Growbhaya","url":"https://growbhaya.com/"},{"@type":"WebSite","@id":"https://growbhaya.com/#website","name":"Growbhaya","url":"https://growbhaya.com/","publisher":{"@id":"https://growbhaya.com/#organization"}},{"@type":"SoftwareApplication","@id":"https://growbhaya.com/#software","name":"Growbhaya","url":"https://growbhaya.com/","applicationCategory":"BusinessApplication","operatingSystem":"Web","description":"Build business websites and online stores, manage enquiries and understand search and AI visibility.","publisher":{"@id":"https://growbhaya.com/#organization"}}]})}</script>}
    <PublicNav demos={enhanced} audience={choice.intent} language={choice.language} Theme={Theme} content={content} {...cta} previewOnly={previewOnly}/>
    {(content.maintenance||content.announcement)&&<div role="status" className="gb-alert">
      {content.maintenance?'Maintenance in progress. ':''}{content.announcement}
    </div>}
    <main>{welcome&&<FirstStep language={choice.language}/>}<PageContent page={page} site={site} cta={cta}/></main>
    <div className="gb-footer">
      <div className="gb-map">
        <div><Link to="/" aria-label="Growbhaya home"><Wordmark/></Link>
          {content.pricing!==false&&<Link to="/pricing">Pricing</Link>}
          <Link to={cta.link}>{cta.label} ↗</Link>
          {enhanced&&<DemoPreference language={choice.language}/>}
          {enhanced&&<LandingPreferences choice={choice} ask={guided}/>}
        </div>
        {footerGroups.map(([title,items])=><div key={title}>
          <b>{title}</b>{items.map(item=><Link key={item.path} to={item.path}>{item.name}</Link>)}
        </div>)}
      </div>
      <footer className="dv-wrap dv-between dv-legal-footer">
        <span>© {new Date().getFullYear()} Growbhaya</span>
        <LegalLinks />
        <div className="gb-theme">Appearance <Theme/></div>
      </footer>
    </div>
  </div>
}
