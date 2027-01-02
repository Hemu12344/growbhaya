import LayoutBuild from '../v2/LayoutBuild'
import {useEffect,useRef,useState} from 'react'
import {Check,ChevronRight,Sparkles,X} from 'lucide-react'
import {Link} from 'react-router-dom'
import api,{previewOnly} from '../src/services/api'
import {useAuth} from '../src/context/authState'
import {sameSession} from '../sessionPolicy.mjs'
import {token} from './useAccess'
import {words} from './planner.mjs'
import {taskLabels,checkedProposal,publicFacts,displayValue,quickCopy,safeFacts,labels} from './coauthor.mjs'
import './compose.css'

const brands={gemini:'Gemini',openai:'OpenAI',claude:'Claude',perplexity:'Perplexity'}
const signature=site=>JSON.stringify([site.source,site.version,site.name,site.items,site.lang,...Object.keys(labels).map(k=>site[k])])

function Review({site,proposal,t,apply,close}){
 const [skipped,skip]=useState([])
 const root=useRef(null)
 useEffect(()=>{root.current?.scrollIntoView({block:'start'})},[])
 const diff=Object.entries(proposal.patch).filter(([key,value])=>displayValue(value)!==displayValue(site[key]))
 const selected=diff.filter(([key])=>!skipped.includes(key))
 const stale=proposal.base!==signature(site)
 return <div className="gc-review" ref={root}>
  <strong>{proposal.provider} · {t(['Review changes','बदलाव जाँचें','Badlav dekhein'])}</strong>
  {stale?<p role="alert">{t(['This draft has changed. Start again.','ड्राफ़्ट बदल गया है। फिर शुरू करें।','Draft badal gaya. Phir shuru karein.'])}</p>:
   !diff.length?<p>{t(['No changes suggested','कोई बदलाव नहीं','Koi badlav nahi'])}</p>:
   diff.map(([key,value])=><label key={key} className="gc-review-row">
    <span><input type="checkbox" checked={!skipped.includes(key)} onChange={e=>skip(e.target.checked?skipped.filter(k=>k!==key):[...skipped,key])}/>{t(labels[key])}</span>
    {displayValue(site[key])&&<del>{displayValue(site[key])}</del>}<ins>{displayValue(value)}</ins>
   </label>)}
  <small>{t(['Check facts before use. Applying changes only edits this preview.','तथ्य जाँचें। बदलाव अभी सिर्फ़ इस ड्राफ़्ट में होंगे।','Facts check karein. Changes sirf draft mein lagenge.'])}</small>
  <button type="button" disabled={stale||!selected.length} onClick={()=>{apply(Object.fromEntries(selected),proposal.provider);close()}} className="gc-use">
   <Check size={16}/>{t(['Apply selected','चुने बदलाव लगाएँ','Selected changes lagayein'])} ({selected.length})</button>
  <button type="button" onClick={close}><X size={15}/>{t(['Discard','रद्द करें','Cancel'])}</button>
 </div>
}

function Cloud({site,id,product,t,task:initial,request,review}){
 const [session]=useState(token)
 const [info,show]=useState(null)
 const [provider,pick]=useState('')
 const [task,choose]=useState(product?'product':initial==='short'?'hero':initial||'website')
 const [lang,setLang]=useState(site.lang)
 const example=t(['Make this clear, warm and concise','सरल और संक्षिप्त भाषा में लिखें','Simple aur friendly bhasha mein likhein'])
 const [instruction,write]=useState(request||example)
 const [approval,agree]=useState('')
 const [failure,fail]=useState('')
 const [busy,working]=useState(false)
 const [retry,refresh]=useState(0)
 const pending=useRef(null)
 const path='/growth/'+encodeURIComponent(id)+'/studio-agent'
 useEffect(()=>{
  const controller=new AbortController()
  api.get(path,{expectedSession:session,signal:controller.signal}).then(({data})=>{
   if(controller.signal.aborted||!sameSession(session,token()))return
   if(!data.providers?.length||!data.daily||!data.monthly||!Array.isArray(data.tasks))throw Error()
   show(data);pick(data.providers[0]);choose(current=>data.tasks.includes(current)?current:product?'product':'website')
  }).catch(()=>{if(!controller.signal.aborted)fail('offline')})
  return ()=>{controller.abort();pending.current?.abort()}
 },[path,session,retry,product])
 const facts=publicFacts(site,task)
 const payload={...facts,language:lang,task,instruction:instruction.trim(),provider,consent:true}
 const key=JSON.stringify([id,payload,signature(site)])
 const safe=safeFacts(facts,payload.instruction)&&(task!=='services'||facts.items.length>0)
 const allowed=info?.daily.remaining>0&&info?.monthly.remaining>0&&info.tasks.includes(task)&&info.providers.includes(provider)
 async function send(){
  if(pending.current||!safe||!allowed||approval!==key||!sameSession(session,token()))return
  const controller=new AbortController()
  pending.current=controller
  const base=signature(site)
  working(true);agree('');fail('')
  try{
   const {data}=await api.post(path,payload,{expectedSession:session,signal:controller.signal,timeout:36000})
   if(controller.signal.aborted||!sameSession(session,token()))return
   if(data.provider!==provider||data.task!==task)throw Error()
   const patch=checkedProposal(data.data,task,facts.items)
   review({base,provider:brands[provider],patch})
  }catch(e){
   if(!controller.signal.aborted)fail(e.response?.status===429?'limit':e.response?.status===403?'plan':'error')
  }finally{
   pending.current=null
   if(!controller.signal.aborted){working(false);show(null);refresh(n=>n+1)}
  }
 }
 const messages={
  offline:['AI is unavailable. Use the free suggestions above.','AI उपलब्ध नहीं है। ऊपर के सुझाव आज़माएँ।','AI available nahi hai. Free suggestions try karein.'],
  limit:['Limit reached or duplicate request. Check your balance before retrying.','सीमा पूरी या अनुरोध दोहराया गया। बचा कोटा जाँचें।','Limit ya repeated request. Pehle balance dekhein.'],
  plan:['Check your plan or account.','खाता और प्लान जाँचें।','Plan aur account check karein.'],
  error:['No valid suggestion received. Your draft is unchanged. Check usage before retrying.','सुझाव नहीं मिला। ड्राफ़्ट सुरक्षित है। दोबारा कोशिश से पहले कोटा जाँचें।','Valid suggestion nahi mila. Draft safe hai. Pehle quota check karein.']
 }
 return <>
  {failure&&<small role="alert">{t(messages[failure])}</small>}
  {!info?failure?<button type="button" onClick={()=>{fail('');refresh(n=>n+1)}}>{t(['Check availability','उपलब्धता जाँचें','Availability dekhein'])}</button>:<span role="status">…</span>:<>
   <div className="gc-usage"><span>{t(['Today','आज','Aaj'])} <b>{info.daily.remaining}/{info.daily.limit}</b></span><span>{t(['Month','महीना','Mahina'])} <b>{info.monthly.remaining}/{info.monthly.limit}</b></span></div>
   {!product&&!info.tasks.includes('services')&&<small>{t(['Growth adds service descriptions and FAQs.','ग्रोथ में सेवा विवरण और सवाल शामिल हैं।','Growth mein service details aur FAQ milte hain.'])}</small>}
   {!product&&<label>{t(['What should change?','क्या बदलें?','Kya badlein?'])}
    <select value={task} disabled={busy} onChange={e=>{agree('');choose(e.target.value)}}>
     {info.tasks.filter(k=>k!=='product'&&taskLabels[k]).map(k=><option key={k} value={k}>{t(taskLabels[k])}</option>)}
    </select>
   </label>}
   <div className="gc-pair">
    <label>AI<select disabled={busy} value={provider} onChange={e=>{agree('');pick(e.target.value)}}>{info.providers.map(v=><option key={v} value={v}>{brands[v]}</option>)}</select></label>
    <label>{t(['Write in','भाषा','Language'])}<select disabled={busy} value={lang} onChange={e=>{agree('');setLang(e.target.value)}}>
     <option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option>
    </select></label>
   </div>
   {busy&&['look','website'].includes(task)&&<LayoutBuild language={lang} name={facts.name} work={facts.context} items={facts.items}/>}
   <label>{t(['Instructions','निर्देश','Instructions'])}<textarea autoComplete="off" disabled={busy} rows={3} maxLength={500} value={instruction} onChange={e=>{agree('');write(e.target.value)}}/></label>
   <details><summary>{t(['Review text to share','साझा होने वाला टेक्स्ट','Kya share hoga'])}</summary>
    <p>{facts.name}</p><p>{facts.context}</p><p>{facts.items.join(' · ')}</p>
   </details>
   {!safe?<small role="alert">{t(['Check the name and details. Remove links and personal information.','नाम और विवरण जाँचें। निजी जानकारी व लिंक हटाएँ।','Naam aur details check karein. Links aur personal details hataayein.'])}</small>:
    !allowed?<small>{t(['No allowance left for this task.','इस काम का कोटा शेष नहीं है।','Is kaam ka quota nahi bacha.'])}</small>:<>
     <small>{t(['One daily attempt. One monthly credit on success.','एक दैनिक प्रयास। सफल होने पर एक मासिक क्रेडिट।','Ek daily attempt. Success par ek monthly credit.'])}</small>
     <label className="gc-agree"><input type="checkbox" disabled={busy} checked={approval===key} onChange={e=>agree(e.target.checked?key:'')}/>
      {t(['Share the text above and my instructions with ','यह टेक्स्ट और निर्देश भेजें · ','Ye text aur instructions bhejein · '])}{brands[provider]}</label>
     <button type="button" className="gc-use" disabled={busy||approval!==key} onClick={send}><Sparkles size={16}/>{busy?t(['Writing…','लिख रहे हैं…','Likh rahe hain…']):t(['Generate suggestion','सुझाव बनाएँ','Suggestion banayein'])}</button>
    </>}
  </>}
 </>
}

export default function Compose({site,t,id,product=false,apply,request='',intent='',children}){
 const [proposal,review]=useState(()=>{
  if(request&&['faq','story','hero','short'].includes(intent)&&!id&&!token()){
   return {base:signature(site),provider:t(['On device','इस डिवाइस पर','Is device par']),patch:quickCopy(site,intent)}
  }
  return null
 })
 const {user,workspace}=useAuth()
 const [expanded,expand]=useState(!!request)
 const enabled=!previewOnly&&user?.workspaceRole==='owner'&&(user.emailVerified||user.mobileVerified)&&workspace?.plan&&(workspace.plan!=='trial'||(!product&&workspace.trialWriter===true))
 const free=product?['product']:['hero','story','faq','short']
 const options={...taskLabels,hero:['New intro','नया परिचय','Naya intro'],short:['Shorten','छोटा करें','Short karein']}
 function suggest(task){
  review({base:signature(site),provider:t(['On device','इस डिवाइस पर','Is device par']),patch:quickCopy(site,task)})
 }
 return <div className="gc-box">
  <strong><Sparkles size={17}/>{t(['Writing assistant','लेखन सहायक','Writing assistant'])}</strong>
  {proposal?<Review {...{proposal,site,t,apply}} close={()=>review(null)}/>:<>
   <small>{t(['Free suggestions · On this device','मुफ़्त सुझाव · इसी डिवाइस पर','Free suggestions · Isi device par'])}</small>
   <div className="gc-options">{free.map(k=><button type="button" key={k} disabled={!site.name.trim()} onClick={()=>suggest(k)}>{t(options[k])}</button>)}</div>
   {children?.(patch=>review({base:signature(site),provider:'On-device AI',patch}))}
   {enabled?<>
    <button type="button" aria-expanded={expanded} onClick={()=>expand(!expanded)}>{t(['Write with AI','AI से लिखें','AI se likhein'])}<ChevronRight size={16}/></button>
    {expanded&&(id?<Cloud key={id} {...{site,t,id,product,request,review}} task={intent}/>:<small>{t(['Choose your business in Save first.','पहले सेव में अपना व्यवसाय चुनें।','Save mein apna business chunein.'])}</small>)}
   </>:!previewOnly&&<Link to={user?'/dashboard/subscription':'/pricing'} target="_blank" rel="noopener">
    {t(['AI writing with a paid plan','पेड प्लान पर AI लेखन','Paid plan par AI writing'])} ↗</Link>}
  </>}
 </div>
}
export function ProductAgent({form,path,field}){
 const [expanded,show]=useState(false)
 const [prior,remember]=useState(null)
 const identity=[form.name,form.category,form.sku,form.variantGroup,form.variantLabel].join('|')
 const site={name:form.name,lang:'en',items:[form.category,form.variantGroup,form.variantLabel],description:form.description}
 return <div className="gc-product">
  <button type="button" aria-expanded={expanded} disabled={!form.name.trim()} onClick={()=>show(!expanded)}><Sparkles size={16}/> Help write description</button>
  {expanded&&<Compose key={identity} product site={site} id={path.split('/').at(-1)} t={row=>words(site.lang,row)}
   apply={({description})=>{remember({identity,before:form.description,description});field('description',description);show(false)}}/>}
  {prior&&prior.identity===identity&&form.description===prior.description&&<button type="button" onClick={()=>{field('description',prior.before);remember(null)}}>Undo suggestion</button>}
 </div>
}
