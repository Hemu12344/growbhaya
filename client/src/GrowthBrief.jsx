import {approveModel} from './v2/modelChoice.mjs'
import {ModelChoice} from './v2/ModelChoice'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, CheckCircle2, Clock3, RefreshCw, Sparkles, Target } from 'lucide-react'
import api from './src/services/api'
import './growthBrief.css'

const goals = [
  ['priorities', 'What should I do first?'], ['visibility', 'Improve AI visibility'],
  ['website', 'Improve website quality'], ['leads', 'Convert more enquiries'], ['content', 'Find useful content topics'],
]
const labels = { scan: 'AI scans', website: 'Website audit', profile: 'Profile audit', leads: 'Lead CRM',
  recommendations: 'Recommendations', competitors: 'Competitor data', actionHistory: 'Action history' }
const time = date => date ? new Date(date).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Not measured'
const date = value => value ? new Date(value + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) : ''
const errorText = e => e.response?.data?.message || 'Could not connect. Please retry.'

export default function GrowthBrief({ b, compact = false }) {
  const [model,chooseModel]=useState('')
  const [brief, setBrief] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [seq, setSeq] = useState(0)
  const [busy, setBusy] = useState('')
  const [goal, setGoal] = useState('priorities')
  const [tab, setTab] = useState('actions')
  const path = '/growth/' + b._id
  const url = page => '/dashboard/' + page + '?business=' + b._id + (page === 'leads' ? '&filter=Due' : '')
  useEffect(() => {
    const controller = new AbortController()
    api.get(path + '/brief', { signal: controller.signal }).then(r => {
      if (!controller.signal.aborted) setBrief(r.data.data)
    }).catch(e => { if (!controller.signal.aborted) setErr(errorText(e)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [path, seq])
  const refresh = () => { setLoading(true); setErr(''); setSeq(n => n + 1) }
  async function update(item, status) {
    setBusy(item.key); setNotice('')
    try {
      await api.patch(path + '/actions', { key: item.key, status })
      setNotice(status === 'completed' ? 'Action marked complete. Its measurable impact has not been verified.' : 'Action updated.')
      refresh()
    } catch (e) { setNotice(errorText(e)) }
    finally { setBusy('') }
  }
  async function advise() {
    const approval=approveModel(brief.advisor?.choices,model,'Share the business category, city, offerings, goal and task metrics.')
    if(!approval)return
    setBusy('advisor'); setNotice('')
    try {
      const r = await api.post(path + '/advisor', { goal, ...approval }, { timeout: 35000 })
      setBrief(old => ({ ...old, advisor: { ...old.advisor, latest: r.data.data } }))
      setNotice('Your advisor priorities are ready.')
    } catch (e) { setNotice(errorText(e)) }
    finally { setBusy(''); refresh() }
  }
  if (!brief) return <section className="gh-panel gvb-wrap"><h2>Daily Growth Brief</h2>
    <p role={err ? 'alert' : 'status'}>{err || 'Reviewing your saved business observations…'}</p>
    {err && <button onClick={refresh}>Retry</button>}</section>
  const unavailable = Object.entries(brief.sources).filter(([, status]) => status === 'unavailable').map(([key]) => labels[key] || key)
  const m = brief.metrics, next = brief.actions[0], advisor = brief.advisor, usage = advisor?.usage
  const list = compact ? brief.actions.slice(0, 3) : brief[tab] || []
  return <section className="gvb-wrap" aria-label="Daily Growth Brief">
    <div className="gh-hero gvb-hero">
      <div><span><Sparkles size={15}/> Daily Growth Brief · {date(brief.day)}</span>
        <h2>{next ? next.title : 'Review your growth progress'}</h2>
        <p>{next ? next.observation : 'No open tasks from the current evidence. Run additional checks to discover new opportunities.'}</p>
        <Link to={url(next?.page || 'growth')}>{next ? 'Review next action' : 'Open Growth Centre'} <ArrowUpRight size={16}/></Link>
      </div>
      <div className="gvb-total"><strong>{brief.actionCoverage.pending}</strong><span>Open tasks in this brief</span></div>
    </div>
    <div className="gvb-line"><span>Latest saved observations · {b.name}</span><button disabled={loading || Boolean(busy)} onClick={refresh}><RefreshCw size={15}/>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    {err && <p role="alert" className="gvb-note">Refresh failed. Displaying previous observations. {err}</p>}
    {!!unavailable.length && <p role="status" className="gvb-note">Unavailable sources: {unavailable.join(', ')}. Missing measurements are not treated as zero.</p>}
    <div className="gvb-metrics">
      <Link to={url('geo')}><small>AI mentions</small><strong>{m.visibility?.answers ? m.visibility.mentions + '/' + m.visibility.answers : 'Not measured'}</strong><span>{time(m.visibility?.observedAt)}</span></Link>
      <Link to={url('seo')}><small>Website checks needing attention</small><strong>{m.websiteIssues ?? 'Not measured'}</strong><span>{time(m.websiteObservedAt)}</span></Link>
      <Link to={url('leads')}><small>Follow-ups due</small><strong>{m.dueLeads ?? 'Unavailable'}</strong><span>Open CRM enquiries</span></Link>
      <Link to={url('geo')}><small>Missed unbranded answers</small><strong>{m.missedQuestions ?? 'Not measured'}</strong><span>Latest eligible AI scan</span></Link>
    </div>
    {!compact && <div className="gh-panel gvb-advisor">
      <div className="gh-between"><h2><Sparkles size={19}/> AI Growth Advisor</h2>{usage && <span>{usage.remaining}/{usage.limit} requests left today</span>}</div>
      <p>Choose a business goal. The configured AI model prioritises existing evidence-based tasks using your business category, offerings, aggregate metrics and task categories. Lead contact details, notes and raw AI responses are not sent.</p>
      <ModelChoice options={advisor?.choices} selected={model} choose={chooseModel} disabled={Boolean(busy)}/>
      <div className="gvb-controls"><label htmlFor="growth-goal">Growth goal</label><select id="growth-goal" value={goal} onChange={e => setGoal(e.target.value)}>{goals.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
        <button className="gvb-primary" disabled={!brief.active || !advisor?.configured || !usage?.remaining || !brief.actions.length || loading || Boolean(busy)} onClick={advise}><Sparkles size={16}/>{busy === 'advisor' ? 'Preparing advice…' : 'Ask advisor'}</button>
      </div>
      {!brief.active ? <p>Renew your workspace to generate advice or update tasks.</p> : !advisor?.configured ? <p>AI advisor model unavailable. Your evidence-based tasks remain usable.</p> : !usage ? <p>Advisor usage is unavailable. Refresh to try again.</p> : <p>Workspace quota resets {time(usage.resetsAt)}. A failed provider attempt also uses a request.</p>}
      {advisor?.latest && <div className="gvb-result"><small>AI suggestions · {advisor.latest.provider} · {time(advisor.latest.createdAt)} · {goals.find(g => g[0] === advisor.latest.goal)?.[1]}</small>
        {advisor.latest.priorities.map(p => {
          const item = brief.actions.find(a => a.key === p.key)
          return item && <div className="gvb-result-row" key={p.key}><strong>{item.title}</strong><p>{p.reason}</p><Link to={url(item.page)}>Review action <ArrowUpRight size={14}/></Link></div>
        })}
        <small>AI suggestions may be imperfect. Verify the underlying evidence before acting.</small>
      </div>}
    </div>}
    <div className="gh-panel">
      <div className="gh-between"><h2><Target size={18}/> {compact ? "Today's priorities" : 'Growth Action Centre'}</h2>
        {compact && <Link to={url('growth')}>All actions <ArrowUpRight size={14}/></Link>}</div>
      {!compact && <div className="gvb-tabs" aria-label="Filter growth actions">
        {[['actions', 'Open'], ['completed', 'Completed'], ['dismissed', 'Dismissed']].map(([value, label]) => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)}>{label} ({brief[value].length})</button>)}
      </div>}
      {list.length ? list.map(item => <article key={item.key} className="gvb-task">
        <div className="gvb-task-top"><span className={'gvb-priority gvb-' + item.priority}>{item.priority}</span><small>{item.source.label}{item.source.at ? ' · ' + time(item.source.at) : ''}</small></div>
        <strong>{item.title}</strong><p>{item.observation}</p>
        {!compact && !!item.steps.length && <details><summary>Implementation steps</summary><ol>{item.steps.map((step, index) => <li key={index}>{step}</li>)}</ol></details>}
        <div className="gvb-task-actions"><Link to={url(item.page)}>Review source <ArrowUpRight size={14}/></Link>
          {!compact && item.trackable && <div>
            {item.status === 'pending' ? <><button disabled={!brief.active || loading || Boolean(busy)} onClick={() => update(item, 'completed')}><CheckCircle2 size={15}/> Complete</button><button disabled={!brief.active || loading || Boolean(busy)} onClick={() => update(item, 'dismissed')}>Dismiss</button></> :
              <button disabled={!brief.active || loading || Boolean(busy)} onClick={() => update(item, 'pending')}>Reopen</button>}
          </div>}
        </div>
      </article>) : <p>No {tab === 'actions' ? 'open' : tab} actions in this view.</p>}
      {!compact && brief.actionCoverage.pending > brief.actionCoverage.shown && tab === 'actions' && <p>Showing {brief.actionCoverage.shown} prioritised tasks. Review the underlying modules for additional actions.</p>}
      {notice && <p role="status" className="gvb-note">{notice}</p>}
    </div>
    {!compact && <div className="gh-panel"><div className="gh-between"><h2><Clock3 size={17}/> Opportunity Finder</h2><Link to={url('geo')}>View GEO evidence <ArrowUpRight size={14}/></Link></div>
      <p>Unbranded customer questions where the latest eligible AI answer did not detect your business. This is not keyword volume or market share.</p>
      {brief.opportunities.length ? brief.opportunities.map(o => <div className="gvb-task" key={o.key}><strong>{o.prompt}</strong><small>{o.provider} · {o.evidenceType} · {time(o.source.at)}</small>
        {!!o.rivals.length && <p>Approved rivals in this answer: {o.rivals.join(', ')}</p>}<p>{o.action}</p><Link to={url('content')}>Prepare content <ArrowUpRight size={14}/></Link></div>) : <p>No eligible missed questions in the current sample, or evidence is unavailable.</p>}
      {!brief.extended && <p>Growth and higher active plans include an expanded opportunity view and matched approved rivals.</p>}
    </div>}
    <p className="gvb-limit">{brief.limitations}</p>
  </section>
}
