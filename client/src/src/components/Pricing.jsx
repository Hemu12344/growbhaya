import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'

const rows = [
  ['AI scans','scans'],['AI responses','responses'],['Live searches','searches'],
  ['Website audit','website_audit'],['Opportunity explorer','evidence_gap'],
  ['Scan comparison','scan_compare'],['Action impact','action_impact'],
  ['Local prompts','local_prompts'],['Agency portfolio','portfolio'],
]

export default function Pricing({site,link,label,signed}) {
  const {plans,offline}=site
  const ids=['starter','growth','agency']
  return <div className="gb-inner">
    <div className="gb-intro">
      <span>Pricing</span>
      <h1>Choose your plan</h1>
      <p>{site.trialDays===14?'Eligible new accounts get 14 days from verified activation. Existing access is preserved.':site.trialDays===30?'Start with a 30-day trial.':'Your trial terms are shown at registration.'} Paid plans are prepaid in Indian rupees. You decide when to renew.</p>
    </div>
    {!plans ? <p role="status">{offline?'Prices are temporarily unavailable. Please try again shortly.':'Loading current plans…'}</p> :
      <>
        <div className="gb-price-grid">
          {ids.map((id,i)=>{
            const plan=plans[id]
            return <article key={id}>
              <h2>{plan.name}</h2>
              <p><strong>₹{(plan.amount/100).toLocaleString('en-IN')}</strong> / 30 days</p>
              <p>{['Publish a premium website and audit your pages.','Add an online store, bookings and galleries.','Manage multiple clients with a portfolio view.'][i]}</p>
              <Link className={i===1?'gb-primary':'gb-secondary'} to={signed?'/dashboard/subscription':link}>{signed?'View plans':label}</Link>
            </article>
          })}
        </div>
        <h2>Compare plans</h2>
        <p>Scan, response and search allowances reset each UTC month.</p>
        <div className="gb-compare" tabIndex="0" role="region" aria-label="Plan comparison">
          <table>
            <thead><tr><th>Feature</th>{['trial',...ids].map(id=><th key={id}>{plans[id].name}</th>)}</tr></thead>
            <tbody>{rows.map(([name,key])=><tr key={key}>
              <th scope="row">{name}</th>
              {['trial',...ids].map(id=>{
                const plan=plans[id]
                return <td key={id}>{typeof plan[key]==='number'?plan[key].toLocaleString('en-IN'):
                  plan.tools?.includes(key)?<Check aria-label="Included" size={18}/>:<span aria-label="Unavailable">—</span>}</td>
              })}
            </tr>)}</tbody>
          </table>
        </div>
        <p>Need higher limits? <Link to="/contact">Contact us about Enterprise</Link></p>
      </>}
  </div>
}
