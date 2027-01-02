import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Download,FileSearch} from 'lucide-react'
import {Link} from 'react-router-dom'
import api from './src/services/api'
import {pairLabel,auditFor,auditNotice,sourcesFor,evidenceFor,reportText,retestSteps} from './visibility.mjs'
import './visibility.css'

export default function VisibilityReport({b,data,provider,rival}){
 const [audit,set]=useState(undefined)
 const url='/tools/website/'+b._id
 const report=useMemo(()=>evidenceFor(data,provider,rival),[data,provider,rival])
 useEffect(()=>{
  const controller=new AbortController()
  api.get(url,{signal:controller.signal}).then(({data})=>{
   if(!controller.signal.aborted)set(auditFor(b,data.data))
  }).catch(()=>{if(!controller.signal.aborted)set(false)})
  return ()=>controller.abort()
 },[b,url])
 return <ReportBody key={JSON.stringify([provider,rival])} {...{audit,b,data,provider,rival,report}}/>
}

function ReportBody({audit,b,data,provider,rival,report}){
 const [limit,show]=useState(3)
 const {opportunities,baseline,mentions,citations,latest}=report
 const notice=auditNotice(audit,report)
 const target=page=>'/dashboard/'+page+'?business='+encodeURIComponent(b._id)
 function save(){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([reportText(b,report,audit)],{type:'text/plain;charset=utf-8'}))
  link.download='Growbhaya-visibility.txt'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 return <section className="gh-panel gr-evidence">
  <div className="gh-between">
   <div><span className="gr-heading"><FileSearch size={17}/> SEO &amp; GEO report</span>
    <h2>Where customers find alternatives</h2></div>
   <button type="button" disabled={audit===undefined} onClick={save}><Download size={16}/>Save report</button>
  </div>
  <p>{provider||'All providers'} · {rival?'Answers mentioning '+rival:'All approved competitors'} · {baseline.length?'Latest answer '+latest:'No eligible answers'}</p>
  <div className="gr-numbers">
   <div><small>Brand mentioned</small><b>{baseline.length?mentions+' / '+baseline.length:'—'}</b></div>
   <div><small>Own site cited</small><b>{report.checked?citations+' / '+report.checked:'—'}</b></div>
   <div><small>Missed questions</small><b>{baseline.length?opportunities.length:'—'}</b></div>
  </div>
  <p>Mentions and citations count saved answers, including repeat runs. Citations require recorded search sources. Missed questions count distinct questions where an approved competitor appeared without your brand.</p>
  <p>Only answers with recorded source domains and a known business site count toward the citation total. Google rankings and website traffic require separate data.</p>
  {report.pairs.length>0&&<details><summary>Repeated questions · {report.pairs.length}</summary>
   <p>Latest two saved answers with matching question, provider, model and evidence category inside this filter. A change in mentions alone cannot prove the impact of a website edit.</p>
   {report.pairs.slice(0,10).map((p,i)=><p key={i}>{pairLabel(p)}</p>)}
   {report.pairs.length>10&&<small>Save the report for all matches.</small>}
  </details>}
  <div className="gr-audit">
   <strong>Website checks</strong>
   {audit===undefined?<span role="status">Loading saved audit…</span>:!audit?<p>{audit===false?'Audit history could not be loaded.':'No saved audit for this website.'}</p>:<>
    <p>{audit.date} · {audit.issues.length} of {audit.count} checks need review</p>
    {notice&&<p>{notice}</p>}
    {audit.issues.slice(0,2).map(c=><div key={c.key}><b>{c.title}</b><p>{c.action||c.observation}</p></div>)}
   </>}
   <Link to={target('seo')}>Review SEO <ArrowUpRight size={14}/></Link>
  </div>
  {!opportunities.length?<div>
   <strong>{!data.approved?'Approve competitor names first':!baseline.length?'Start with a customer question':'No verified competitor gaps in this selection'}</strong>
   <p>{!data.approved?'Only approved names are compared.':'Try a general question about your main service and city without including your brand name.'}</p>
   <Link to={target(data.approved?'scans':'competitors')}>{data.approved?'Open scans':'Review competitors'} →</Link>
  </div>:<>
   <strong>Questions to address first</strong>
   <p>Ordered by number of providers, then missed answers and recency. Expand a question to see the evidence.</p>
   {opportunities.slice(0,limit).map((group,i)=><details key={group.prompt}>
    <summary>{i+1}. {group.prompt}
     <span>{group.matches.length} missed {group.matches.length===1?'answer':'answers'} · {group.diversity} {group.diversity===1?'provider':'providers'} · {rival||[...group.rivals].join(', ')}</span>
    </summary>
    <div className="gr-source">
     <small>All answers to this question in the selected provider view</small>
     {group.answers.map((r,n)=><div key={n}>
      <b>{r.provider} · {r.model||'Model unavailable'}</b>
      <small>{r.date?.slice(0,10)} · {r.hit?'Mentioned':'Missed'} · {r.cited?'Site cited':'No own citation recorded'}</small>
      <span>{r.names.join(', ')||'No approved match'}</span>
      <small>{sourcesFor(r)}</small>
      {r.scan&&<Link to={'/dashboard/scans/'+encodeURIComponent(r.scan)}>Inspect saved answer <ArrowUpRight size={14}/></Link>}
     </div>)}
    </div>
    <ol>{retestSteps(group).map(line=><li key={line}>{line}</li>)}</ol>
   </details>)}
   {limit<opportunities.length&&<button type="button" onClick={()=>show(n=>n+5)}>Show more questions</button>}
   <Link to={target('scans')}>Retest in AI scans →</Link>
  </>}
 </section>
}
