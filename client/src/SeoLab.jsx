import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import api from './src/services/api'
import {compare,draft,tags} from './seoHelpers.mjs'
import './seoLab.css'
import SEOIntelligencePanel from './src/SEOIntelligencePanel'
const priority=['index','https','title','description','h1','canonical','viewport','image_alt','language','internal','schema','og_title','og_image']
function download(text){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
 link.download='SEO-review.txt';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
export default function SeoLab({b}){
 const [fields,set]=useState(()=>draft(b)),[allowed,allow]=useState(null),[rows,list]=useState([]),[busy,lock]=useState(false),[notice,note]=useState(''),[index,pick]=useState(0),[filter,show]=useState('review')
 const path='/tools/website/'+b._id
 useEffect(()=>{
  let live=true
  async function load(){
   const sub=await api.get('/subscriptions/current')
   if(!live)return
   const enabled=sub.data.data.tools.includes('website_audit')
   allow(enabled)
   if(enabled){
    lock(true)
    const r=await api.get(path)
    if(live)list(r.data.data)
        
   }
  }
  load().catch(()=>{if(live)note('Cannot load plan or audit history. Refresh to retry.')}).finally(()=>{if(live)lock(false)})
  return()=>{live=false}
 },[path])
 async function audit(){
  lock(true);note('')
  try{
   const r=await api.post(path,{}, {timeout: 90000})
   list(old=>[r.data.data,...old].slice(0,10));pick(0);show('review')
  }catch(e){note(e.response?.data?.message||'Could not inspect this page. Check the website URL and try again.')}
  finally{lock(false)}
 }
 const a=rows[index],old=a&&rows.slice(index+1).find(x=>x.url===a.url),delta=compare(a,old)
 const review=a?.checks.filter(c=>c.status!=='passed').sort((x,y)=>priority.indexOf(x.key)-priority.indexOf(y.key))||[]
 const snippet=tags(fields.title,fields.description)
 const report=[b.name,a?.url,a&&new Date(a.auditedAt).toLocaleString(),a?.limitations,...review.map(c=>c.title+' — '+c.observation+'\n'+c.action),'Draft only · replace existing tags, avoid duplicates',snippet].filter(Boolean).join('\n\n')
 return <div className="gvstudio seolab">
 <div className="gvbar"><h2>Website checks</h2>{allowed&&b.website&&<button disabled={busy} className="gvsave" onClick={audit}>{busy?'Loading…':a?'Recheck website':'Audit website'}</button>}</div>
 <p>{b.website||'No website saved. Prepare your search preview below.'}</p>
 {allowed&&<Link to={'/dashboard/geo?business='+encodeURIComponent(b._id)}>Compare website checks with AI mentions and competitors →</Link>}
 {!b.website&&<Link to="/dashboard/businesses">Add website</Link>}
 {allowed===false&&<p>Live checks require active Starter or higher access. <Link to="/dashboard/subscription">View plans</Link></p>}
 {notice&&<p role="alert">{notice}</p>}
 <section><h3>Sources & methodology</h3><p>Website checks inspect public HTML using Grovaya's audit service. The following references explain SEO best practices; they are not live ranking data sources.</p><p><a href="https://developers.google.com/search/docs/fundamentals/seo-starter-guide" target="_blank" rel="noreferrer">Google SEO Starter Guide ↗</a> · <a href="https://www.bing.com/webmasters" target="_blank" rel="noreferrer">Bing Webmaster Tools ↗</a> · <a href="https://schema.org/" target="_blank" rel="noreferrer">Schema.org ↗</a></p></section>
 {a&&<>
 <SEOIntelligencePanel audit={a} />
 <div className="gvbar"><select aria-label="Audit date" value={index} onChange={e=>pick(+e.target.value)}>{rows.map((v,i)=><option key={v._id} value={i}>{new Date(v.auditedAt).toLocaleString()}</option>)}</select><span>HTTP {a.httpStatus} · {Math.round(a.htmlBytes/1024)} KB</span></div>
 <p>Inspected URL · {a.url}</p>
 <div className="seosummary"><strong>{a.checks.length-review.length}/{a.checks.length} checks passed</strong><p>{review.length?'First review · '+review[0].title:'All recorded checks passed.'}</p>
 {delta&&<p>Compared with {new Date(old.auditedAt).toLocaleDateString()} on the same URL · Fixed: {delta.fixed.join(', ')||'none'} · Newly flagged: {delta.regressed.join(', ')||'none'}</p>}</div>
 <div className="gvrow"><button aria-pressed={filter==='review'} onClick={()=>show('review')}>Review ({review.length})</button><button aria-pressed={filter==='all'} onClick={()=>show('all')}>All checks</button></div>
 {(filter==='review'?review:a.checks).map(c=><article key={c.key}><strong>{c.title}</strong> · {c.status==='passed'?'Passed':'Review'}<p>{c.observation}</p>{c.status!=='passed'&&<div>{c.action}</div>}</article>)}
 <p>{a.limitations} Optional checks may not apply. These are not ranking scores.</p>
 </>}
 <h2>Search preview</h2><p>Editable draft from the business profile. Search engines may display different text.</p>
 <div className="seopair"><div>
 <label>Page title · {fields.title.length} characters<input maxLength={200} value={fields.title} onChange={e=>set({...fields,title:e.target.value})}/></label>
 <label>Meta description · {fields.description.length} characters<textarea rows={4} value={fields.description} onChange={e=>set({...fields,description:e.target.value})}/></label></div>
 <section><small>{b.website||b.name}</small><h3>{fields.title}</h3><div>{fields.description}</div></section></div>
 <details><summary>HTML for your developer</summary><pre>{snippet}</pre></details>
 <p>Drafts are temporary. Download before leaving. Review and replace existing tags in your website editor.</p>
 <button disabled={!fields.title.trim()||!fields.description.trim()} className="gvsave" onClick={()=>download(report)}>{a?'Download fixes & draft':'Download HTML draft'}</button>
 </div>
}
