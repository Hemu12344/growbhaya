import ReportStudio,{ReviewStep} from './ReportStudio'
import WorkSummary from './WorkSummary'
import {completedWork,inkFor,editionSelection} from './edition.mjs'
import {portfolioRows,providerLabel} from './portfolio.mjs'
import Evidence from './Evidence'
import {useState} from 'react'
import {AccessLink,PortfolioBoard} from './PortfolioBoard'
import {Link} from 'react-router-dom'
import {Layers,ArrowUpRight,Download} from 'lucide-react'
import {businessLink} from '../experienceTools.mjs'
import {Pending} from './GrowthDesk'
import {useDesk,languageCopy} from './useDesk'
import './desk.css'

function download(report){
  const doc=document.implementation.createHTMLDocument(report.agency?'Business review':'Growbhaya · Weekly review')
  doc.documentElement.lang='en'
  const add=(tag,content,parent=doc.body)=>{
    const node=doc.createElement(tag)
    node.textContent=content
    parent.append(node)
    return node
  }
  const meta=add('meta','',doc.head)
  meta.setAttribute('charset','utf-8')
  const viewport=add('meta','',doc.head)
  viewport.name='viewport'
  viewport.content='width=device-width,initial-scale=1'
  const policy=add('meta','',doc.head)
  policy.httpEquiv='Content-Security-Policy'
  policy.content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
  add('style','body{max-width:680px;margin:8% auto;padding:24px;font:16px/1.55 system-ui;color:#18224a;overflow-wrap:anywhere}h1{font-size:2rem;line-height:1.1}small{color:#5842ab;font-weight:bold}p{color:#495771}dl{margin:32px 0}div{display:flex;justify-content:space-between;border-top:1px solid #dadceb;padding:12px 0}dd{font-weight:bold}',doc.head)
  if(report.brand){
    add('style','body{border-top:8px solid '+inkFor(report.brand.theme)+'}small,h2{color:'+inkFor(report.brand.theme)+'}img{display:block;width:60px;height:60px;object-fit:contain}',doc.head)
    if(report.brand.logo?.startsWith('data:image/jpeg;base64,'))add('img','').src=report.brand.logo
  }
  add('small',report.agency?report.agency+' · '+report.days+' day review':'Growbhaya  /  Weekly business review')
  add('h1',report.name)
  add('p',report.category+' · '+report.city)
  add('h2',report.from+' – '+report.through+' UTC')
  const metrics=add('dl','')
  for(const [name,value] of [['Website leads',report.leads.current],['Previous '+(report.days||7)+' days',report.leads.previous],
    ['New leads now marked won',report.leads.won],['Competitors tracked',report.trackedCompetitors],['Open recommendations',report.openActions]]){
    const group=add('div','',metrics)
    add('dt',name,group)
    add('dd',String(value),group)
  }
  if(report.brand){
    add('h2','Recommendations marked complete · '+completedWork(report.work))
    for(const row of report.work)add('p',row.category+' · '+row.count)
    const m=report.benchmark
    if(m)add('p','Same prompt, provider, model and evidence type · '+m.beforeAt.slice(0,10)+' to '+m.afterAt.slice(0,10)+' · mentions '+m.beforeMentions+' to '+m.afterMentions+' across '+m.pairs+' matched answers')
  }
  if(report.days){
    const v=report.visibility
    add('h2','AI visibility')
    add('p',v?v.hits+' mentions in '+v.answers+' answers · '+v.grounded+' search-grounded · latest '+v.latest+' UTC':'No eligible answers in this period.')
    for(const r of v?.providers||[])add('p',providerLabel(r.provider)+' · '+r.hits+' / '+r.answers+' · '+r.grounded+' search-grounded · '+r.latest+' UTC')
    add('p','AI observations are samples, not rankings. Website leads can include store enquiries.')
  }
  add('p','Leads include CRM records marked Website, grouped by creation date. Won status, competitor count and recommendations reflect the time of export.')
  const url=URL.createObjectURL(new Blob(['<!doctype html>',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download=(report.agency?'business-review-':'growbhaya-review-')+report.through+'.html'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
export default function ClientDesk({b,lang,owner,portfolio,review}){
  const [days,period]=useState(()=>review&&portfolio?(new URLSearchParams(location.search).get('review')==='28'?28:7):null)
  const t=languageCopy(lang)
  return <section className="gd-desk gd-team">
    <header><div><small><Layers size={16}/>{t('Client portfolio','क्लाइंट पोर्टफ़ोलियो','Client portfolio')}</small>
      <h2>{days?t('Client performance','क्लाइंट के नतीजे','Client results'):t('Weekly review','साप्ताहिक समीक्षा','Hafte ka review')}</h2></div>
      <Link to="/dashboard/team">{t('Team','टीम','Team')} <ArrowUpRight size={15}/></Link>
    </header>
    {owner&&b.onboarding?.objective&&<p>{[b.onboarding.agency?.organization,b.onboarding.objective].filter(Boolean).join(' · ')}</p>}
    {days&&<div className="ga-period" role="group" aria-label={t('Review period','अवधि','Review period')}>
      {[7,28].map(n=><button key={n} aria-pressed={days===n} onClick={()=>period(n)}>{n} {t('days','दिन','din')}</button>)}
    </div>}
    {portfolio?<Reports key={days} {...{b,t,owner,days}}/>:<div className="gd-work">
      <h3>{b.name} · {b.city}</h3>
      <p>{t('Start with one client. Combined views and signed-off reports require Max or Enterprise.','एक क्लाइंट से शुरू करें। संयुक्त व्यू और मंज़ूर रिपोर्ट के लिए Max या Enterprise चाहिए।','Ek client se shuru karein. Combined view aur approved reports Max ya Enterprise par hain.')}</p>
      <footer><Link to={businessLink('geo',b._id)}>{t('Check visibility','उपस्थिति देखें','Visibility dekhein')}</Link>
      <Link to={businessLink('competitors',b._id)}>{t('Competitors','प्रतिस्पर्धी','Competitors')}</Link></footer>
    </div>}
  </section>
}
function Reports({b,t,owner,days}){
  const [draftMode,chooseDraft]=useState(true)
  const [access,created]=useState(null)
  const [city,choose]=useState('')
  const [filter,show]=useState('all')
  const query=days?'?days='+days:''
  const path='/tools/client-reports'
  const {data,busy,send,error,reload}=useDesk(path+query+(days?'&focus='+b._id:''))
  if(!data||error)return <Pending {...{error,reload,t}}/>
  const {studio}=data
  const prepared=Boolean(draftMode&&studio?.draft)
  const rows=data.items.map(row=>({...row,assigned:studio?.pending.includes(row.id),
    ready:studio?.draftStates?.[row.id]??row.ready}))
  const board=days?portfolioRows(rows,city,filter):null
  const active=(!board||board.rows.some(row=>row.id===b._id))&&data.items.find(row=>row.id===b._id)
  const selected=editionSelection(active,studio,prepared)
  async function configure(action,label,extra={}){
    if(!window.confirm(label+' · '+b.name+' · '+b.city+'?'))return
    const result=await send({action,approved:true,revision:studio.revision,...extra},'/tools/client-studio/'+b._id)
    if(result){chooseDraft(true);show('all')}
  }
  const report=selected?.snapshot
  async function decide(action,label,extra={}){
    if(!window.confirm(label+' · '+report.name+' · '+report.city+' · '+report.through+'?'))return
    const outcome=await send({action,revision:selected.revision,digest:selected.digest,approved:true,...extra},path+'/'+selected.id+(prepared?'?days='+report.days+'&prepared=1':query))
    if(outcome&&action==='approve'&&filter==='pending')show('all')
    if(outcome&&['withdraw','revoke'].includes(action))created(null)
    if(outcome?.key)created({url:location.origin+'/client-review#'+outcome.key,revision:selected.revision+1})
    if(outcome?.report)download(outcome.report)
  }
  const approve=t('Approve report','रिपोर्ट मंज़ूर करें','Report approve karein')
  const withdraw=t('Withdraw approval','मंज़ूरी वापस लें','Approval hatayein')
  const save=t('Download report','रिपोर्ट डाउनलोड करें','Report download karein')
  return <>
    {days?<p>{t('Complete UTC days compared with the preceding period. Website leads include store enquiries.','पूरे UTC दिनों की पिछली अवधि से तुलना। वेबसाइट लीड में स्टोर की पूछताछ भी है।','Poore UTC din ka pichhli period se comparison. Website leads mein store ki enquiries bhi hain.')}</p>:<p>{t('Website leads over 7 complete UTC days compared with the previous 7.','पिछले 7 पूरे UTC दिन की वेबसाइट लीड की तुलना उससे पहले के 7 दिनों से।','Pichhle 7 poore UTC din ki website leads ka usse pehle ke 7 din se comparison.')}</p>}
    {data.limited&&<p role="status">{t('Showing first 100 businesses.','पहले 100 व्यवसाय।','Pehle 100 businesses.')}</p>}
    {days?<PortfolioBoard pending={studio?.pending.length} {...{b,t,city,choose,filter,show,board}}/>:<div className="gd-clients">{data.items.map(({id,snapshot:s})=>
      <Link key={id} aria-current={id===b._id?'true':undefined} to={businessLink('overview',id)}>
        <span><strong>{s.name}</strong><small>{s.city} · {s.category}</small></span>
        <b>{s.leads.current}<small>{t('Previous','पिछले','Pehle')} · {s.leads.previous}</small></b>
        <ArrowUpRight size={17}/>
      </Link>)}</div>}
    {!report&&<p role="status">{t('This business is outside the current list. Select a business above.','इस सूची से व्यवसाय चुनें।','Upar ki list se business chunein.')}</p>}
    {studio&&report&&<ReportStudio studio={studio} submit={configure} choose={chooseDraft} {...{owner,b,t,busy,days,prepared}}/>}
    {report&&<div className="gd-work">
      <small>{selected.ready?t('Approved','मंज़ूर','Approved'):t('Private preview','निजी पूर्वावलोकन','Private preview')}</small>
      <h3>{report.name} · {report.city}</h3>
      {prepared&&<div className="gsr-brand" style={{background:inkFor(report.brand.theme)}}>
        {report.brand.logo&&<img alt="" src={report.brand.logo}/>}{report.brand.name}</div>}
      {days&&!prepared&&<p>{t('Prepared by','रिपोर्ट बनाने वाली टीम','Report by')} · {report.agency}</p>}
      <p>{report.from} – {report.through} UTC</p>
      <p>{t('Website leads','वेबसाइट लीड','Website leads')} · {report.leads.current} / {report.leads.previous} {t('previously','पहले','pehle')} · {report.leads.won} {t('won','सफल','won')}</p>
      <p>{report.trackedCompetitors} {t('competitors tracked','प्रतिस्पर्धी','competitors')} · {report.openActions} {t('open recommendations','बाकी सुझाव','pending suggestions')}</p>
      {days&&<><p>{report.visibility?<>
        {t('AI mentions','AI में ज़िक्र','AI mentions')} · {report.visibility.hits} / {report.visibility.answers} · {report.visibility.grounded} {t('search-grounded','खोज आधारित','search se')} · {report.visibility.latest} UTC
      </>:t('No eligible AI answers this period.','इस अवधि में कोई योग्य AI जवाब नहीं।','Is period mein AI data nahi hai.')}</p>
        {owner&&!selected.ready&&<p>{t('Approving replaces any older report and link for this business.','मंज़ूरी से पुरानी रिपोर्ट और उसका लिंक बदल जाएगा।','Approve karne par is business ki purani report aur link hat jayenge.')}</p>}
        {selected.signed&&!selected.ready&&<p role="status">{t('A different version was approved. Withdraw it or review this one.','पुराना वर्शन मंज़ूर है। उसे वापस लें या यह रिपोर्ट जाँचें।','Purana version approved hai. Approval hataein ya naya check karein.')}</p>}
      </>}
      {days&&report.visibility&&<Evidence data={report.visibility} t={t}/>}
      {prepared&&<><WorkSummary report={report} t={t}/><ReviewStep studio={studio} t={t} busy={busy} submit={configure}/></>}
      <p>{t('Export includes only this business. Withdrawal blocks future downloads and link access.','सिर्फ़ इस व्यवसाय का डेटा जाएगा। मंज़ूरी वापस लेने से आगे के डाउनलोड और लिंक बंद होंगे।','Sirf is business ka data jayega. Approval hatane se aage ke downloads aur link band honge.')}</p>
      <footer>
        {selected.ready&&!selected.needsCheck&&<button disabled={busy} onClick={()=>decide('export',save)}><Download size={15}/>{save}</button>}
        {owner&&(selected.ready||!selected.needsCheck)&&<button disabled={busy} onClick={()=>selected.ready?decide('withdraw',withdraw):decide('approve',approve)}>{selected.ready?withdraw:approve}</button>}
        {owner&&selected.signed&&!selected.ready&&<button disabled={busy} onClick={()=>decide('withdraw',withdraw)}>{withdraw}</button>}
        <Link to={businessLink('competitors',b._id)}>{t('Competitors','प्रतिस्पर्धी','Competitors')}</Link>
        <Link to={businessLink('tools',b._id,'portfolio')}>{t('AI benchmarks','AI तुलना','AI comparison')}</Link>
      </footer>
      {owner&&days&&selected.ready&&!selected.needsCheck&&<AccessLink key={selected.id+'-'+selected.revision} t={t} busy={busy} decide={decide} expires={selected.expires}
        url={access?.revision===selected.revision?access.url:null}/>}
    </div>}
  </>
}
