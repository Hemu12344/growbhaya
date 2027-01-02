import {useState,useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,Check,ChevronRight,CalendarDays,LockKeyhole,Mic,PenLine,Plus,Sparkles,Square,Users,X} from 'lucide-react'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import {businessLink} from '../experienceTools.mjs'
import {labels} from '../simple/copy.mjs'
import useDictation from '../simple/useDictation'
import {ModelChoice} from './ModelChoice'
import {chosenModel,setupApproval,labels as providerNames} from './modelChoice.mjs'
import {paise,difference} from './workMoney.mjs'
import {workCopy} from './workCopy.mjs'
import './workDesk.css'

const blank=()=>({title:'',stages:['',''],fields:[]})
const kinds=['text','choice','date','count','amount']
const inr=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value)
const replace=(list,i,value)=>list.map((item,index)=>index===i?value:item)
const except=(list,i)=>list.filter((_,index)=>index!==i)
const id=()=>crypto.randomUUID()
const token=()=>localStorage.getItem('rankai_token')
const dateToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())

function Start({t,data,language,session,begin,ask,warn}){
 const [brief,write]=useState(''),[selected,choose]=useState('')
 const model=chosenModel(data.options,selected)
 const voice=useDictation({language,session,t:labels(language),warn,write:value=>value.length<=320?write(value):warn(t.invalid)})
 function suggest(){
  const text=brief.trim()
  const approval=setupApproval(model,language,[text])
  if(approval)ask({...approval,language,brief:text})
 }
 return <div className="wd-start">
  <div><h1>{t.start}</h1><p>{t.explain}</p></div>
  <div className="wd-card">
   {model?<><div className="wd-prompt">
    <textarea aria-label={t.explain} rows={3} maxLength={320} value={brief} onChange={e=>write(e.target.value)}/>
    <div className="wd-line"><span>{brief.length}/320</span>
     <button type="button" aria-pressed={voice.listening} aria-label={t.voice} onClick={voice.speak}>{voice.listening?<Square/>:<Mic/>}</button></div>
   </div>
   <p>{t.safe}</p>
   <div className="wd-providers">
    {data.options.length>1?<ModelChoice options={data.options} selected={selected} choose={choose} disabled={voice.listening}/>:<b>{providerNames[model.provider]}</b>}
    <small>{t.credit} · {data.credits.remaining}/{data.credits.limit}</small>
   </div>
   <button className="wd-main wd-ask" disabled={!brief.trim()||voice.listening||!data.credits.remaining} onClick={suggest}><Sparkles/>{t.generate}</button></>:<p>{t.off}</p>}
   <button className={model?'wd-manual':'wd-main wd-manual'} disabled={voice.listening} onClick={()=>begin(blank())}>{t.manual} <ArrowRight/></button>
  </div>
 </div>
}

function Designer({t,design,edit,existing,save}){
 const [preview,review]=useState(false)
 const {title,stages,fields}=design
 const locked=!!existing?.rows.length
 const update=patch=>edit({...design,...patch})
 const field=(i,patch)=>update({fields:replace(fields,i,{...fields[i],...patch})})
 return <div className="wd-card">
  <h2>{preview?t.review:t.design}</h2>
  {preview?<div className="wd-review">
   <h3>{title}</h3>
   <ol>{stages.map((s,i)=><li key={i}>{s}</li>)}</ol>
   <p>{t.final}</p><p>{t.basics}</p>
   {fields.map((f,i)=><div className="wd-line" key={i}><b>{f.label}</b><span>{t[f.kind]}</span></div>)}
   <button className="wd-main wd-approve" onClick={save}><Check/>{t.confirm}</button>
   <button onClick={()=>review(false)}>{t.back}</button>
  </div>:<form onSubmit={e=>{e.preventDefault();review(true)}} autoComplete="off">
   <label>{t.name}<input required maxLength={56} value={title} onChange={e=>update({title:e.target.value})}/></label>
   <h3>{t.stages}</h3><p>{t.final}</p>
   {locked&&<p>{t.lock}</p>}
   <div className="wd-steps">{stages.map((s,i)=><div className="wd-line" key={i}>
    <span>{i+1}</span>
    <input aria-label={t.step+' '+(i+1)} maxLength={28} disabled={locked} required value={s} onChange={e=>update({stages:replace(stages,i,e.target.value)})}/>
    {!locked&&stages.length>2&&<button type="button" aria-label={t.remove+' '+(i+1)} onClick={()=>update({stages:except(stages,i)})}><X/></button>}
   </div>)}</div>
   {!locked&&stages.length<7&&<button type="button" onClick={()=>update({stages:[...stages,'']})}><Plus/>{t.addStep}</button>}
   <h3>{t.fields}</h3><p>{t.basics}</p>
   {fields.map((f,i)=>{
    const fixed=locked&&i<existing.design.fields.length
    return <div key={i} className="wd-line wd-field">
     <input aria-label={t.field+' '+(i+1)} placeholder={t.field} maxLength={36} required disabled={fixed} value={f.label} onChange={e=>field(i,{label:e.target.value})}/>
     <select aria-label={t.type+' '+(i+1)} disabled={fixed} value={f.kind} onChange={e=>field(i,{kind:e.target.value})}>
      {kinds.map(k=><option key={k} value={k}>{t[k]}</option>)}
     </select>
     {!fixed&&<button type="button" aria-label={t.remove+' '+t.field+' '+(i+1)} onClick={()=>update({fields:except(fields,i)})}><X/></button>}
    </div>
   })}
   {fields.length<8&&<button className="wd-more" type="button" onClick={()=>update({fields:[...fields,{label:'',kind:'text'}]})}><Plus/>{t.addField}</button>}
   <p>{t.safe}</p>
   <button className="wd-main" type="submit">{t.preview}<ArrowRight/></button>
  </form>}
 </div>
}

function RecordForm({t,row,board,leads,save,remove,active}){
 const {fields,stages}=board.design
 const [form,set]=useState(()=>row||{id:id(),title:'',stage:'',due:'',lead:'',values:fields.map(()=>'')})
 const change=patch=>set({...form,...patch})
 const options=(items,choose=t.select)=><><option value="">{choose}</option>{items.map(([value,label])=><option key={value} value={value}>{label}</option>)}</>
 return <form className="wd-card wd-edit" autoComplete="off" onSubmit={e=>{e.preventDefault();save({...form,stage:Number(form.stage)})}}>
  <h2>{row?t.change:t.add}</h2><p>{t.safe}</p>
  <fieldset disabled={!active}>
   <label>{t.task}<input required maxLength={72} value={form.title} onChange={e=>change({title:e.target.value})}/></label>
   <label>{t.step}<select required value={form.stage} onChange={e=>change({stage:e.target.value})}>{options(stages.map((s,i)=>[i,s]))}</select></label>
   <label>{t.customer}<select value={form.lead} onChange={e=>change({lead:e.target.value})}>
    {options(leads.map(l=>[l._id,l.name]))}
    {form.lead&&!leads.some(l=>l._id===form.lead)&&<option value={form.lead} disabled>—</option>}
   </select></label>
   <label>{t.due}<input type="date" value={form.due} onChange={e=>change({due:e.target.value})}/></label>
   {fields.map(({kind,label},i)=>{
    const props={value:form.values[i],onChange:e=>change({values:replace(form.values,i,e.target.value)})}
    return <label key={i}>{label}{kind==='amount'?' (₹)':''}
     {kind==='choice'?<select {...props}>{options([['yes',t.yes],['no',t.no]])}</select>:
      kind==='count'||kind==='amount'?<input type="number" min="0" max={kind==='count'?999999:999999.99} step={kind==='count'?1:0.01} {...props}/>:
      <input type={kind} maxLength={96} {...props}/>}</label>
   })}
  </fieldset>
  {active&&<button type="submit" className="wd-main"><Check/>{t.save}</button>}
  {active&&row&&<button type="button" className="wd-delete" onClick={()=>{if(window.confirm(t.delete))remove(row.id)}}>{t.remove}</button>}
 </form>
}

function List({t,board,leads,active,open,edit}){
 const [query,search]=useState(''),[filter,pick]=useState('all')
 const {title,stages,fields}=board.design
 const [first,from]=useState(''),[second,minus]=useState('')
 const amounts=fields.flatMap((f,i)=>f.kind==='amount'?[{label:f.label,id:String(i)}]:[])
 const clients=new Map(leads.map(x=>[x._id,x.name]))
 const today=dateToday()
 const done=r=>r.stage===stages.length-1
 const follow=r=>!done(r)&&r.due&&r.due<=today
 const tests={all:()=>true,open:r=>!done(r),follow,done}
 const rows=board.rows.filter(r=>[r.title,clients.get(r.lead)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const visible=rows.filter(tests[filter]).sort((a,b)=>Number(done(a))-Number(done(b))||(a.due||'9999').localeCompare(b.due||'9999'))
 const comparison=difference(visible,first,second)
 return <>
  <div className="wd-line wd-actions"><h1>{title}</h1>{active&&<button className="wd-design" onClick={edit}><PenLine/>{t.edit}</button>}</div>
  <div className="wd-filters">{Object.entries(tests).map(([key,test])=>
   <button key={key} aria-pressed={key===filter} onClick={()=>pick(key)}><b>{rows.filter(test).length}</b>{t[key]}</button>)}</div>
  <div className="wd-line wd-actions">
   <input type="search" aria-label={t.search} placeholder={t.search} value={query} onChange={e=>search(e.target.value)}/>
   {active&&(board.rows.length>=250?<small>{t.full}</small>:<button className="wd-main wd-add" onClick={()=>open(null)}><Plus/>{t.add}</button>)}
  </div>
  {fields.map((f,i)=>f.kind==='amount'&&visible.some(r=>r.values[i])?<p key={i}>{t.total} · {f.label} <b>{inr(visible.reduce((sum,r)=>sum+(paise(r.values[i])??0),0)/100)}</b></p>:null)}
  {amounts.length>1&&<details className="wd-compare" onToggle={e=>{if(!e.currentTarget.open){from('');minus('')}}}>
   <summary>{t.compare}</summary>
   <div className="wd-line">
    <select value={first} aria-label={t.amount} onChange={e=>from(e.target.value)}><option value="">{t.select}</option>{amounts.map(a=><option value={a.id} key={a.id} disabled={second===a.id}>{a.label}</option>)}</select>
    <b>−</b>
    <select value={second} aria-label={t.minus} onChange={e=>minus(e.target.value)}><option value="">{t.select}</option>{amounts.map(a=><option value={a.id} key={a.id} disabled={first===a.id}>{a.label}</option>)}</select>
   </div>
   <p>{t.both}</p>
   {first!==''&&second!==''&&<b role="status">{t.difference} · {comparison.result.size}/{visible.length} · {comparison.result.size?inr(comparison.total/100):'—'}</b>}
  </details>}
  {!visible.length?<p>{board.rows.length?t.none:t.empty}</p>:visible.map(r=>
   <button key={r.id} className="wd-record" onClick={()=>open(r)}>
    <span><b>{r.title}</b>{comparison.result.has(r.id)&&<small>{t.difference} · {inr(comparison.result.get(r.id)/100)}</small>}{clients.get(r.lead)&&<small>{clients.get(r.lead)}</small>}</span>
    <span><strong>{stages[r.stage]}</strong>{r.due&&!done(r)&&<small data-due={!!follow(r)}><CalendarDays/>{r.due}</small>}</span><ChevronRight/>
   </button>)}
 </>
}

export default function WorkDesk({business,language='en',name}){
 const t=workCopy(language)
 const [session]=useState(token)
 const scope='/experience/work/'+business
 const config={expectedSession:session}
 const [data,set]=useState(null),[error,warn]=useState(''),[busy,wait]=useState(false)
 const [selected,select]=useState(''),[page,show]=useState('list'),[design,edit]=useState(null),[row,setRow]=useState(null)
 const root=useRef(null)
 const current=()=>sameSession(session,token())
 useEffect(()=>{
  const controller=new AbortController()
  api.get(scope,{expectedSession:session,signal:controller.signal}).then(({data})=>{
   if(!controller.signal.aborted&&sameSession(session,token()))set(data)
  }).catch(()=>{if(!controller.signal.aborted)warn('error')})
  return ()=>controller.abort()
 },[scope,session])
 const board=data?.boards.find(b=>b.boardId===selected)||data?.boards[0]
 function go(view){
  warn('');show(view)
  root.current?.scrollIntoView({behavior:'instant',block:'start'})
 }
 function begin(design,existing=false){edit(design);go(existing?'edit':'create')}
 async function send(payload){
  if(busy||!current())return
  const suggest=!!payload.brief
  wait(true);warn('')
  try{
   const {data:result}=suggest?await api.post(scope+'/propose',payload,config):
    await api.put(scope+'/'+(payload.action==='create'?id().replaceAll('-','').slice(0,24):board.boardId),
     {...payload,approved:true,revision:payload.action==='create'?0:board.revision},config)
   if(!current())return
   if(suggest){
    set({...data,credits:{...data.credits,remaining:data.credits.remaining-1}})
    begin(result.design)
   }else{
    set({...data,boards:payload.action==='create'?[...data.boards,result]:data.boards.map(b=>b.boardId===result.boardId?result:b)})
    select(result.boardId);go('list')
   }
  }catch(err){
   const status=err.response?.status
   warn(status===400?'invalid':status===409?'stale':suggest?'unavailable':'error')
  }finally{wait(false)}
 }
 const creating=page==='new'||(!board&&page==='list')
 return <section className="wd" ref={root}>
  <div className="wd-line wd-bar"><span><LockKeyhole/>{t.private} · {name}</span>
   <Link to={businessLink('leads',business)}><Users/>{t.clients}</Link></div>
  {!data&&!error&&<p role="status">{t.wait}</p>}
  {data&&<fieldset disabled={busy}>
   {!data.active&&<p>{t.view}</p>}
   {page==='list'&&board&&<div className="wd-line wd-actions">
    {data.boards.length>1&&<select aria-label={t.title} value={board.boardId} onChange={e=>select(e.target.value)}>{data.boards.map(b=><option value={b.boardId} key={b.boardId}>{b.design.title}</option>)}</select>}
    <small>{t.limit} · {data.boards.length}/{data.limit}</small>
    {data.active&&data.boards.length<data.limit&&<button onClick={()=>go('new')}><Plus/>{t.newBoard}</button>}
   </div>}
   {creating?data.active&&<Start {...{t,data,session,begin,language,warn}} ask={send}/>:
    design&&['create','edit'].includes(page)?<Designer {...{design,t,edit}} existing={page==='edit'?board:null} save={()=>send({action:page==='edit'?'update':'create',design})}/>:
    page==='row'?<RecordForm {...{t,board,row}} leads={data.leads} active={data.active} save={value=>send({action:row?'edit':'add',row:value})} remove={id=>send({action:'remove',id})}/>:
    <List key={board.boardId} {...{t,board}} leads={data.leads} active={data.active} edit={()=>begin(board.design,true)} open={r=>{setRow(r);go('row')}}/>}
   {page!=='list'&&<button className="wd-cancel" onClick={()=>go('list')}>{t.cancel}</button>}
  </fieldset>}
  {busy&&<p role="status">{t.wait}</p>}
  {error&&<div role="alert">{t[error]||error} {['stale','error'].includes(error)&&<button onClick={()=>window.location.reload()}>{t.refresh}</button>}</div>}
 </section>
}
