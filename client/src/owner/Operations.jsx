import SpendControls from "./SpendControls"
import {useState} from 'react'
import {Globe, Plug, Wallet, SlidersHorizontal} from 'lucide-react'
import api from '../src/services/api'
import './operations.css'

const controls = [
  ['pauseSignup', 'New accounts', 'Existing customers can still sign in.'],
  ['pauseCheckout', 'New subscription orders', 'Payment confirmations still run.'],
  ['maintenance', 'Customer changes', 'Background jobs continue during maintenance.'],
]

function Switches({site, refresh}) {
  const [pending, setPending] = useState(null)
  const [published, setPublished] = useState(null)
  const [error, setError] = useState('')
  const unavailable = site.offline || !Number.isSafeInteger(site.revision)
  const syncing = published && site.revision < published.revision
  async function change(key, label) {
    const pause = !site.content[key]
    if (!window.confirm(`${pause ? 'Pause' : 'Resume'} ${label.toLowerCase()} across all workspaces? This change will be logged.`)) return
    setPending(key)
    setPublished(null)
    setError('')
    try {
      const {data} = await api.put('/platform/site', {
        revision: site.revision,
        content: {...site.content, [key]: pause},
      })
      setPublished({revision: data.revision, message: label + (pause ? ' paused.' : ' resumed.')})
      refresh()
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to confirm this change. Refresh before trying again.')
      refresh()
    } finally {
      setPending(null)
    }
  }

  return <section className="surfaceV ops-controls">
    <h2><SlidersHorizontal aria-hidden="true"/>Platform controls</h2>
    <p>Changes affect all workspaces. Each update requires confirmation and appears in Activity.</p>
    {unavailable ? <p role="status">{site.offline ? 'Settings unavailable. Refresh to try again.' : 'Loading settings…'}</p> :
      controls.map(([key, label, note]) => {
        const paused = site.content[key]
        const action = paused ? 'Resume' : 'Pause'
        return <div className="ops-control" key={key}>
          <div><strong>{label}</strong><small>{note}</small></div>
          <span className={paused ? 'ops-paused' : ''}>{paused ? 'Paused' : 'Active'}</span>
          <button type="button" aria-label={action+' '+label.toLowerCase()} disabled={Boolean(pending || syncing)}
            onClick={() => change(key,label)}>{pending === key ? 'Saving…' : action}</button>
        </div>
      })}
    {error && <p role="alert">{error}</p>}
    {published && !unavailable && <p role="status">{syncing ? 'Saved. Refreshing settings…' : published.revision === site.revision ? published.message : 'Settings updated by another operator.'}</p>}
  </section>
}

function Summary({icon, title, rows}) {
  return <section className="surfaceV">
    <h2>{icon}{title}</h2>
    <dl>{rows.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
    )}</dl>
  </section>
}

export default function Operations({site, data, refresh, refreshSpend}) {
  const status = data.operations
  const allowed = value => value ? 'Allowed' : 'Blocked'
  const enabled = value => value ? 'On' : 'Off'
  return <div className="ops">
    <Switches site={site} refresh={refresh}/>
    {data.modelSetup&&<section className="surfaceV ops-controls">
      <h2>Growth AI configuration</h2>
      <p>Local configuration check only. Provider access and account credit require a separate test. Secrets stay on the server.</p>
      {data.modelSetup.map(row=><div key={row.provider} className="ops-control">
       <div><strong>{{openai:'OpenAI',gemini:'Google Gemini',claude:'Anthropic Claude',perplexity:'Perplexity'}[row.provider]}</strong>
        <small style={{overflowWrap:'anywhere'}}>{row.missing.length?'Missing · '+row.missing.join(', '):'Configured for review'}</small>
        <small>Budgeted plans · {row.plans.join(', ')||'None'}</small></div>
       <span>{row.missing.length?'Setup needed':'Review'}</span>
      </div>)}
    </section>}
    {data.aiSpend&&<SpendControls data={data.aiSpend} refresh={refreshSpend}/>}
    <h2>Service configuration</h2>
    <p>Settings from the API. Verify DNS, provider access and payments separately.</p>
    {!status ? <p role="status">This API version does not report service configuration.</p> :
      <div className="ops-grid">
        <Summary icon={<Globe/>} title="Domains" rows={[
          ['www.growbhaya.com', allowed(status.www)],
          ['growbhaya.com', allowed(status.apex)],
          ['Account links', {www:'www', custom:'Other host', unset:'Check settings'}[status.links]],
          ['Render revision', status.revision || 'Unknown'],
        ]}/>
        <Summary icon={<Wallet/>} title="Payments" rows={[
          ['Subscriptions', data.billing],
          ['Test checkout', enabled(status.testCheckout)],
          ['Live checkout', enabled(status.liveCheckout)],
          ['Cash pilot eligibility', status.pilotCount+' workspaces'],
        ]}/>
        <Summary icon={<Plug/>} title="Integrations" rows={[
          ['Setup assistant', {gemini:'Gemini',openai:'OpenAI'}[status.setup] || 'Manual'],
          ['Places key', status.places ? 'Set' : 'Unset'],
          ['WhatsApp sending', enabled(status.messages)],
        ]}/>
      </div>}
  </div>
}
