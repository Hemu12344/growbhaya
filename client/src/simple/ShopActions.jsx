import {words} from '../v2/paths.mjs'
import MerchantHome from './MerchantHome'
import {marketText} from './marketText.mjs'
import ShopResults from './ShopResults'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight, ArrowUpRight, Camera, ChartNoAxesCombined, ChevronDown, Globe2, MessagesSquare, PackagePlus, ShoppingBag, Sparkles, TrendingUp} from 'lucide-react'
import api from '../src/services/api'
import {businessLink} from '../experienceTools.mjs'
import {scheduleEffect} from '../scheduleEffect'
import {labels} from './copy.mjs'
import './shop.css'

const priority={returns:'orders',orderReview:'orders',newLead:'customers',startSite:'website',continueSite:'website',checkReach:'reach'}
export default function ShopActions({language,business,name,offer,canSee,orders,guided,market,pilot,plan,startWith,websiteOnly=false}) {
  const t={...labels(language),market:marketText(language).title}
  if(websiteOnly){
    t.startSite=words(language,['Pick a design and preview your website privately.','डिज़ाइन चुनकर वेबसाइट की निजी झलक देखें।','Design chunein aur apni website ka private preview dekhein.'])
    t.restTools=words(language,['More ways to grow','आगे बढ़ने के और तरीके','Aage badhne ke aur tareeke'])
  }
  const [result,set]=useState(null)
  const [version,reload]=useState(0)
  useEffect(()=>scheduleEffect(()=>{
    if(!guided)return
    const controller=new AbortController()
    const options={signal:controller.signal,timeout:7000,expectedSession:localStorage.getItem('rankai_token')}
    api.get('/presence/manage/'+business+'/today?summary=1',options)
      .then(({data})=>{if(!controller.signal.aborted)set({business,version,task:data.task,summary:data.summary,home:data.home})})
      .catch(()=>{if(!controller.signal.aborted)set({business,version,task:null})})
    return ()=>controller.abort()
  }),[business,guided,version])
  const pending=guided&&(result?.business!==business||result?.version!==version)
  const task=guided&&!pending?result.task:null
  if(pilot&&pending&&market)return <section className="gs-today gs-focus" aria-busy="true"><p role="status">{t.loading}</p></section>
  if(task&&result.home&&market&&guided)return <MerchantHome key={business+version}
    {...{name,business,language,canSee,offer}} home={result.home} summary={result.summary} refresh={()=>reload(v=>v+1)}/>
  const tasks=business?[
    ...(market&&guided?[['market','presence',ShoppingBag]]:[]),
    ['website','presence',Globe2],
    ...(guided&&!websiteOnly?[['addList','presence',Camera]]:[]),
    ...(orders?[['orders','presence',ShoppingBag],['products','presence',PackagePlus]]:[]),
    ['customers','leads',MessagesSquare],
    ['reach','scans',ChartNoAxesCombined],
    ['grow','growth',TrendingUp],
    ['post','content',PackagePlus],
    ['reviews','reputation',MessagesSquare],
  ].filter(([,page])=>canSee(page)):[['resume','onboarding',Globe2]]
  const first=tasks.find(([id])=>id===(market&&guided&&task==='startSite'&&(startWith==='store'||(!startWith&&(!plan||plan==='trial')))?'market':priority[task]))
  const others=tasks.filter(item=>item!==first)
  const main=guided?others.filter(([id])=>!['post','grow','reviews'].includes(id)):others
  const more=others.filter(item=>!main.includes(item))
  function link([id,page,Icon],featured=false) {
    const tool=id==='addList'?'catalogue':['orders','products','market'].includes(id)?id:undefined
    const target=businessLink(id==='reach'?'reach':page,business,id==='website'&&websiteOnly?'editor':tool)
    const to=!business?'/onboarding':featured&&task==='newLead'?target+'&filter=New':target
    const label=id==='website'&&task&&!['startSite','continueSite'].includes(task)?t.viewWebsite:t[id]
    return <Link key={id} to={to} aria-label={label}>
      <Icon size={21}/><strong>{label}</strong>{featured?<ArrowRight size={19}/>:<ArrowUpRight size={16}/>}
    </Link>
  }
  return <section className={'gs-today'+(guided?' gs-focus':'')} lang={language==='hi'?'hi':'en'}>
    <div><Sparkles size={17}/>{t.assistant}</div>
    {name&&<h1>{name}</h1>}
    {first?<article className="gs-next">
      <small><Sparkles size={15}/>{t.priority}</small>
      <p>{first[0]==='market'?marketText(language).summary:t[task]}</p>{link(first,true)}
    </article>:pending?<p role="status">{t.loading}</p>:guided&&<p role="status">{t.noTask} <button type="button" onClick={()=>reload(v=>v+1)}>{t.refresh}</button></p>}
    {task&&result?.summary&&<ShopResults websiteOnly={websiteOnly} website={websiteOnly} key={business} language={language} summary={result.summary}/>}
    <h2>{t.today}</h2>
    <nav aria-label={t.today}>{main.map(item=>link(item))}</nav>
    {more.length>0&&<details><summary>{t.restTools}<ChevronDown size={16}/></summary>
      <nav aria-label={t.restTools}>{more.map(item=>link(item))}</nav></details>}
  </section>
}
