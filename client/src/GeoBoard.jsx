import VisibilityReport from './VisibilityReport'
import CitationPanel from './desks/CitationPanel'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {RefreshCw,ArrowUpRight} from 'lucide-react'
import api from './src/services/api'
import {compare,brief} from './geoView.mjs'
import './geoBoard.css'

function download(b,rows){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([rows.map(r=>brief(b,r)).join('\n\n')],{type:'text/plain;charset=utf-8'}))
  a.download='GEO-actions.txt'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}

export default function GeoBoard({b,t}){
  const [version,refresh]=useState(0)
  const [data,set]=useState(null)
  const [error,fail]=useState('')
  useEffect(()=>{
    const ctrl=new AbortController()
    api.get('/tools/geo-board/'+b._id,{signal:ctrl.signal})
      .then(r=>{if(!ctrl.signal.aborted)set(r.data.data)})
      .catch(e=>{if(!ctrl.signal.aborted)fail(e.response?.data?.message||'Unable to load saved scans.')})
    return ()=>ctrl.abort()
  },[b._id,version])
  function reload(){fail('');set(null);refresh(n=>n+1)}
  if(error)return <section className="gh-panel gh-between"><p role="alert">{error}</p><button onClick={reload}>Retry</button></section>
  return data?<Results t={t} b={b} data={data} reload={reload}/>:<p role="status">Checking saved answers…</p>
}

function Results({b,data,reload,t}){
  const [provider,pick]=useState('')
  const [rival,choose]=useState('')
  const [mode,filter]=useState('all')
  const [limit,show]=useState(8)
  const selected=data.providers.filter(p=>!provider||provider===p.provider)
  const total=selected.reduce((n,p)=>n+p.total,0)
  const hits=selected.reduce((n,p)=>n+p.hits,0)
  const rows=data.rows.filter(r=>!provider||r.provider===provider)
  const rivals=compare(rows)
  const visible=rows.filter(r=>(!rival||r.names.includes(rival)) &&
    (mode==='all'||(mode==='gap'&&!r.hit)||(mode==='hit'&&r.hit)||(mode==='site'&&r.cited)))
  const rate=total?Math.round(100*hits/total):0
  const ex=data.excluded
  return <div className="gv">
    <section className="gv-hero">
      <div><small>AI VISIBILITY  /  {provider.toUpperCase()||'ALL PROVIDERS'}</small>
        <h2>{b.name}</h2>
        <p>{total?hits+' of '+total+' eligible answers mentioned your business.':'No eligible answers yet. Run a scan with a general customer question.'}</p>
        <div className="gv-row"><Link to="/dashboard/scans">AI scans <ArrowUpRight size={16}/></Link>
          <button onClick={reload}><RefreshCw size={14}/> Refresh</button></div>
      </div>
      <strong style={{'--angle':rate*3.6+'deg'}}><span>{total>=3?rate+'%':total?hits+'/'+total:'—'}</span></strong>
    </section>
    <section className="gh-panel">
      <div className="gh-between"><h2>Provider breakdown</h2>
        <select aria-label="Provider" value={provider} onChange={e=>{pick(e.target.value);choose('');filter('all');show(8)}}>
          <option value="">All providers</option>{data.providers.map(p=><option key={p.provider}>{p.provider}</option>)}
        </select>
      </div>
      {selected.map(p=><div className="gv-bar" key={p.provider}><b>{p.provider}</b><progress max={p.total} value={p.hits}/><span>{p.hits} / {p.total}</span></div>)}
      <p>Latest {data.scans} completed scans · one count per eligible answer, including repeat runs. This measures mentions, not market share.</p>
      <p>Excluded across all providers · {ex.branded} branded · {ex.uncertain} uncertain · {ex.invalid} mock, failed or incomplete.</p>
    </section>
    {data.citations&&<div className="gd-desk gd-growth"><CitationPanel report={data.citations} t={t}/></div>}
    {!data.deep?<section className="gh-panel"><h2>Explore missed questions</h2><p>Starter and above include competitor matches, source domains and downloadable action briefs.</p><Link to="/dashboard/subscription">Compare plans →</Link></section>:<>
      <section className="gh-panel">
        <div className="gh-between"><h2>Competitor mentions</h2><Link to="/dashboard/intelligence">Research workspace →</Link></div>
        <p>Verified matches for approved names only. Select a competitor to inspect missed questions.</p>
        {!rivals.length&&<p>{data.approved?'No verified matches in this selection.':'Open Competitor review in Research workspace to approve names, then run a new scan.'}</p>}
        {rivals.map(x=><button key={x.name} className="gv-rival" aria-pressed={x.name===rival} onClick={()=>{choose(x.name===rival?'':x.name);filter(x.name===rival||!x.gaps?'all':'gap');show(8)}}>
          <b>{x.name}</b><span>{x.total} / {total} answers</span><em>{x.gaps} missed</em>
        </button>)}
      </section>
      <VisibilityReport key={b._id} {...{b,data,provider,rival}}/>
      <section className="gh-panel">
        <div className="gh-between"><h2>Answer explorer · {visible.length}</h2>
          <button disabled={!visible.length} onClick={()=>download(b,visible)}>Download action brief</button></div>
        <div className="gv-row">
          <select aria-label="Answer type" value={mode} onChange={e=>{filter(e.target.value);show(8)}}>
            <option value="all">All answers</option><option value="gap">Missed questions</option>
            <option value="hit">Brand mentioned</option><option value="site">Own site cited</option>
          </select>
          {rival&&<button onClick={()=>{choose('');filter('all')}}>{rival} ×</button>}
        </div>
        {!visible.length&&<p>No answers match these filters.</p>}
        {visible.slice(0,limit).map((r,i)=><details key={r.scan+r.provider+r.prompt+i}>
          <summary>{r.prompt}<span>{r.provider} · {r.hit?'Mentioned':'Missed'} · {new Date(r.date).toLocaleDateString('en-IN')}</span></summary>
          <p>{brief(b,r).split('\n').slice(2).join('\n')}</p>
          <Link to={'/dashboard/scans/'+r.scan}>Inspect original scan →</Link>
        </details>)}
        {visible.length>limit&&<button onClick={()=>show(limit+8)}>Show more</button>}
        <p>Domains come from provider search metadata. A citation does not imply endorsement.</p>
      </section>
    </>}
  </div>
}
