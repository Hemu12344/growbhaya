import {useEffect,useRef,useState} from 'react'
import {ChartNoAxesCombined,ChevronDown,Download,Upload,ArrowRight} from 'lucide-react'
import {businessLink} from '../experienceTools.mjs'
import {setupApproval,chosenModel,labels} from '../v2/modelChoice.mjs'
import api from '../src/services/api'
import {useDesk} from './useDesk'
import {downloadSummary} from './searchSummary.mjs'
import {prepareImport} from './searchImport.mjs'
import {SearchReport,RivalReport,FollowUp} from './SearchReport'

function connect(){
 if(window.google?.accounts?.oauth2)return Promise.resolve()
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.async=true
  const timer=setTimeout(()=>reject(Error()),12000)
  script.onload=()=>{clearTimeout(timer);resolve()}
  script.onerror=()=>{clearTimeout(timer);reject(Error())}
  document.head.appendChild(script)
 })
}
export function ImportFiles({t,days,submit,busy,allowTerms=true}){
 const [csv,set]=useState(null),[terms,choose]=useState(null),[review,show]=useState(null)
 const [error,fail]=useState(false),[reading,wait]=useState(false)
 async function prepare(){
  wait(true);fail(false);show(null)
  try{
   if(csv.size>2000000||terms?.size>2000000)throw Error()
   show(prepareImport(await csv.text(),terms?await terms.text():'',days))
  }catch{fail(true)}finally{wait(false)}
 }
 return <fieldset disabled={busy||reading} className="gs-import">
  <p>{t('Export Web results in English from Search Console. Use a date chart covering','Search Console से अंग्रेज़ी में वेब डेटा निर्यात करें। दिन की रिपोर्ट लें','Search Console se English mein Web export karein. Chart mein rakhein')} {2*days} {t('complete days.','पूरे दिन।','poore din.')}</p>
  <label>Chart.csv / Dates.csv<input type="file" accept=".csv,text/csv" onChange={e=>{show(null);set(e.target.files[0])}}/></label>
  {allowTerms&&<label>Queries.csv · {t('optional','वैकल्पिक','optional')}<input type="file" accept=".csv,text/csv" onChange={e=>{show(null);choose(e.target.files[0])}}/></label>}
  {terms&&<p>{t('Use a separate query export for the last','केवल अंतिम','Alag queries file mein last')} {days} {t('days ending on the same date.','दिन, उसी अंतिम तिथि तक।','din usi end date tak rakhein.')}</p>}
  {!review&&<button disabled={!csv} onClick={prepare}>{t('Review files','फ़ाइलें जाँचें','Files check karein')} <ArrowRight size={15}/></button>}
  {error&&<p role="alert">{t('Check English headers, date format, numbers and file size (2 MB max).','कॉलम, दिनांक और फ़ाइल का आकार जाँचें (2 MB तक)।','English headers, dates, numbers aur 2 MB limit check karein.')}</p>}
  {review&&<>
   <b>{review.data.dates.length} {t('daily rows through','दिनों का डेटा','days tak')} {review.data.end}</b>
   <p>{review.data.queries.length} {t('queries included. Remove private terms. Skipped','खोजें। निजी शब्द हटाएँ। छोड़ी गईं','queries. Private terms hatayein. Skip hue')} · {review.skipped}</p>
   {review.data.queries.map(q=><div className="gs-remove" key={q.term}>{q.term}
    <button onClick={()=>show({...review,data:{...review.data,queries:review.data.queries.filter(r=>r!==q)}})}>{t('Remove','हटाएँ','Hatayein')}</button>
   </div>)}
   <button className="gs-submit" onClick={()=>submit(review.data)}>{t('Use reviewed data','चुना डेटा लें','Reviewed data use karein')}</button>
  </>}
 </fieldset>
}

function Draft({options,check,auditId,topic,current,onApply,t,lang,path,session}){
 const [text,write]=useState(topic),[provider,select]=useState('')
 const [result,review]=useState(''),[busy,wait]=useState(false),[error,fail]=useState(false)
 async function ask(){
  const language=['hi','hinglish'].includes(lang)?lang:'en'
  const approval=setupApproval(chosenModel(options,provider),language,[check.key,text,language])
  if(!approval?.approval)return
  wait(true);fail(false)
  try{
   const {data}=await api.post(path+'/draft',{...approval,key:check.key,audit:auditId,topic:text.trim(),language},{expectedSession:session,timeout:35000})
   review(data.text)
  }catch{fail(true)}finally{wait(false)}
 }
 return <section className="gs-draft">
  <h3>{t('Improve','सुधारें','Improve')} · {check.title}</h3>
  <p>{t('Only the field name, your topic and language go to the selected model. Remove personal information.','सिर्फ फ़ील्ड, विषय और भाषा मॉडल के पास जाएँगे। निजी जानकारी हटाएँ।','Sirf field, topic aur language model ko jayenge. Private details hatayein.')}</p>
  <label>{t('Confirmed topic','पुष्ट विषय','Confirmed topic')}<input maxLength="100" value={text} onChange={e=>{write(e.target.value);review('')}} disabled={busy}/></label>
  {options.length>0?<><label>{t('Writing model','लेखन मॉडल','Writing model')}<select value={chosenModel(options,provider)?.provider} disabled={busy} onChange={e=>{select(e.target.value);review('')}}>
   {options.map(o=><option key={o.provider} value={o.provider}>{labels[o.provider]}</option>)}</select></label>
   <button disabled={busy||text.trim().length<2} onClick={ask}>{busy?t('Writing…','लिख रहा है…','Likh rahe hain…'):t('Draft with AI · 1 credit','AI ड्राफ़्ट · 1 क्रेडिट','AI draft · 1 credit')}</button></>:
   <p>{t('AI is unavailable. You can write a proposal below.','AI उपलब्ध नहीं है। नीचे अपना सुझाव लिखें।','AI available nahi hai. Neeche khud likhein.')}</p>}
  {error&&<p role="alert">{t('No suggestion applied. Check the topic, credits or latest audit.','सुझाव लागू नहीं हुआ। विषय और क्रेडिट जाँचें।','Suggestion apply nahi hua. Topic aur credits check karein.')}</p>}
  {result&&<div className="gs-compare"><del>{current||'—'}</del><ins>{result}</ins>
   <div className="gs-line"><button onClick={()=>review('')}>{t('Discard','हटाएँ','Discard')}</button><button className="gs-submit" onClick={()=>onApply(result)}>{t('Use suggestion','सुझाव लगाएँ','Use suggestion')}</button></div>
  </div>}
  {!result&&<button disabled={busy||!text.trim()} onClick={()=>onApply(text)}>{t('Edit in proposal','सुझाव में बदलें','Proposal mein edit karein')}</button>}
 </section>
}

export default function SearchDesk(props){
 const [open,show]=useState(false)
 const {t}=props
 return <section className="gs-search">
  <button className="gs-banner" aria-expanded={open} onClick={()=>show(!open)}><ChartNoAxesCombined size={22}/>
   <span>{t('Search & AI visibility','सर्च और AI में मौजूदगी','Search aur AI visibility')}
   <small>{t('Google clicks, competitors and verified changes','Google क्लिक, प्रतिस्पर्धी और सुधार','Google clicks, competitors aur verified changes')}</small></span><ChevronDown size={17}/></button>
  {open&&<Panel {...props}/>}
 </section>
}

function Panel({b,t,lang,check,audit,proposal,apply}){
 const [snapshot,pick]=useState(''),[session]=useState(()=>localStorage.getItem('rankai_token'))
 const [tab,change]=useState('report'),[busy,wait]=useState(false),[message,note]=useState('')
 const [days,size]=useState(7),[grant,allow]=useState(null),[topic,write]=useState('')
 const [includeTerms,setTerms]=useState(false)
 const draft=useRef(),path='/tools/search-performance/'+b._id
 const {data,error,reload}=useDesk(path+(snapshot?'?snapshot='+snapshot:''))
 useEffect(()=>{if(topic)draft.current?.scrollIntoView({block:'center'})},[topic])
 if(error)return <button onClick={()=>{pick('');reload()}}>{t('Refresh search data','डेटा फिर लोड करें','Search refresh karein')}</button>
 if(!data)return <p role="status">{t('Opening report…','रिपोर्ट खुल रही है…','Report khul rahi hai…')}</p>
 const {property,report,rivals,version,cap,google,history}=data
 const canWrite=check&&['title','description','h1'].includes(check.key)
 const pickTopic=canWrite?v=>write(v):null
 const buttons={report:t('Google Search','Google खोज','Google Search'),rivals:t('Competitors','प्रतिस्पर्धी','Competitors'),reviews:t('Results','नतीजे','Results'),add:t('Import','इम्पोर्ट','Import')}
 const problem=e=>note(e.response?.data?.message||(e.response?.status===409?t('Check the date or reload the latest report.','दिनांक जाँचें या रिपोर्ट फिर लोड करें।','Date check ya report reload karein.'):t('Check permissions, dates and data.','अनुमति, दिनांक और डेटा जाँचें।','Access, date aur data check karein.')))
 async function send(action,fields={}){
  if(busy)return
  wait(true);note('')
  try{
   const {data:result}=await api.post(path,{action,revision:version,approved:true,property:property||'',...fields},{expectedSession:session,timeout:37000})
   if(action==='prepare'){await connect();allow(result.state);return}
   change('report');pick('');allow(null);write('');setTerms(false);reload()
  }catch(e){problem(e)}finally{wait(false)}
 }
 function getGoogle(){
  const state=grant
  allow(null)
  const cancel=()=>note(t('Connection stopped. Start again to retry.','कनेक्शन रुका। फिर शुरू करें।','Connection ruk gaya. Dobara start karein.'))
  try{
   window.google.accounts.oauth2.initCodeClient({client_id:google.client,scope:'https://www.googleapis.com/auth/webmasters.readonly',
    ux_mode:'popup',include_granted_scopes:false,select_account:true,state,
    callback:r=>r.code&&(!r.state||r.state===state)?send('google',{code:r.code,state}):cancel(),error_callback:cancel}).requestCode()
  }catch{cancel()}
 }
 async function download(){
  try{
   const {data:body}=await api.get(path+'/export',{expectedSession:session,responseType:'blob'})
   const link=document.createElement('a')
   link.download='growbhaya-search.json';link.href=URL.createObjectURL(body);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000)
  }catch(e){problem(e)}
 }
 return <div className="gs-body">
  <div className="gs-pills">{Object.entries(buttons).map(([key,name])=><button key={key} disabled={busy} aria-pressed={tab===key} onClick={()=>{change(key);allow(null);note('')}}>{name}</button>)}</div>
  {message&&<p role="alert">{message}</p>}
  {busy&&<p role="status">{t('Checking data…','डेटा की जाँच…','Data check ho raha hai…')}</p>}
  {tab==='report'&&<>
   {data.snapshots.length>0&&<select aria-label="Saved search report" value={report.id} onChange={e=>{pick(e.target.value);reload();write('')}}>
    {data.snapshots.map(item=><option value={item.id} key={item.id}>{item.end} · {item.days}d · {item.source==='google'?'Google API':'CSV'}</option>)}
   </select>}
   {report?<SearchReport key={report.id} {...{report,t,pickTopic}}/>:<div className="gs-empty">
    <h3>{t('Which searches bring visitors?','कौन सी खोज से लोग आते हैं?','Kin searches se visitors aate hain?')}</h3>
    <p>{t('Add a Search Console report to see clicks, impressions and queries. Your AI answers are tracked separately.','क्लिक और खोज देखने के लिए Search Console रिपोर्ट जोड़ें। AI के जवाब अलग हैं।','Clicks, impressions aur queries ke liye Search Console data jodein. AI answers alag hain.')}</p>
    <button className="gs-submit" onClick={()=>change('add')}><Upload size={15}/>{t('Add search data','सर्च डेटा जोड़ें','Search data jodein')}</button>
   </div>}
  </>}
  {tab==='rivals'&&<RivalReport {...{rivals,t,pickTopic}} providerLink={businessLink('geo',b._id)}/>}
  {tab==='reviews'&&<>{report&&<p>{property} · {report.end} · {report.source==='google'?'Google API':'CSV'}</p>}<FollowUp {...{history,t}}/></>}
  {data.changed&&<p className="gs-alert">{t('Website changed. Export and delete previous reports before importing for this address.','वेबसाइट बदल गई है। पुरानी रिपोर्ट डाउनलोड करके हटाएँ।','Website change hui. Purani reports export karke delete karein.')}</p>}
  {tab==='add'&&!data.changed&&(property?<fieldset disabled={busy}>
   <h3>{property}</h3>
   <label>{t('Reporting period','रिपोर्ट अवधि','Report period')}<select value={days} onChange={e=>{size(Number(e.target.value));allow(null)}}>
    <option value={7}>7 {t('days','दिन','din')}</option>{cap.days===28&&<option value={28}>28 {t('days','दिन','din')}</option>}
   </select></label>
   <p>{t('Up to','अधिकतम','Max')} {cap.history} {t('saved snapshots. New imports replace matching or oldest reports. Check the site and remove private data.','रिपोर्ट। नई रिपोर्ट समान या सबसे पुरानी रिपोर्ट को बदलेगी। निजी डेटा हटाएँ।','reports. Matching ya oldest report replace hogi. Private data hatayein.')}</p>
   {google?.origin===window.location.origin&&<div className="gs-google">
    <b>Google Search Console</b>
    <p>{t('Read this URL-prefix property once, through three days ago. Google tokens are never saved.','तीन दिन पहले तक एक बार पढ़ें। टोकन सहेजा नहीं जाता।','3 din pehle tak ka one-time read. Google token save nahi hoga.')}</p>
    <label className="gs-query-choice"><input type="checkbox" checked={includeTerms} onChange={e=>{setTerms(e.target.checked);allow(null)}}/>
     {t('Also retrieve queries and save up to 20 terms. They may contain private information.','खोजें भी लें और 20 तक सहेजें। इनमें निजी जानकारी हो सकती है।','Queries bhi lein aur 20 tak save karein. Inmein private info ho sakti hai.')}</label>
    <button onClick={()=>grant?getGoogle():send('prepare',{days,includeTerms})}>{grant?t('Choose Google account','Google खाता चुनें','Google account chunein'):t('Prepare read-only import','केवल पढ़ने की अनुमति','Read-only import')}</button>
   </div>}
   <ImportFiles key={days} {...{t,days,busy}} submit={data=>{if(confirm(t('Save this report for','रिपोर्ट सहेजें','Report save karein')+' '+property+'?'))send('import',{data})}}/>
  </fieldset>:<p>{t('Set a website URL without a query or fragment.','बिना क्वेरी का वेब पता जोड़ें।','Clean website URL jodein.')}</p>)}
  {topic&&canWrite&&['report','rivals'].includes(tab)&&<div ref={draft}><Draft key={topic+check.key} {...{check,topic,path,t,session,lang}} auditId={audit.id} options={data.options} current={proposal} onApply={v=>{write('');apply(v)}}/></div>}
  {report&&tab!=='add'&&<button className="gs-export" onClick={()=>downloadSummary({property,report,rivals,history,t})}><Download size={15}/>
   {t('Print-ready summary','प्रिंट रिपोर्ट','Print-ready report')}</button>}
  {data.hasData&&<div className="gs-utilities"><button onClick={download}><Download size={14}/>{t('Export history with queries','खोजों सहित डाउनलोड','Queries ke saath export')}</button>
   <button disabled={busy} onClick={()=>{if(confirm(t('Delete all saved Search Console reports for this business?','इस व्यवसाय की सभी सर्च रिपोर्ट हटाएँ?','Is business ki saari search reports delete karein?')))send('clear')}}>{t('Delete reports','रिपोर्ट हटाएँ','Delete reports')}</button>
  </div>}
 </div>
}
