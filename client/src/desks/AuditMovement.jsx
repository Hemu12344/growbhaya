import {useState} from 'react'
import {ArrowUpRight,ChevronsDown,CheckCircle2,TriangleAlert} from 'lucide-react'
import './insights.css'

export default function AuditMovement({audit,t,choose,busy}){
 const [filter,set]=useState('all')
 const {previousAt,matched,rows}=audit.movement
 const state={
  all:t('All checks','सभी जाँच','Sabhi checks'),
  regressed:t('New problems','नई समस्याएँ','Nayi problems'),
  remaining:t('Still open','अब भी बाकी','Abhi baaki'),
  fixed:t('Fixed','सुधर गईं','Theek hua'),
  open:t('Open, no baseline','पहली माप बाकी','Pehli reading nahi hai'),
  passing:t('Passing','सफल','Pass'),
  unmeasured:t('Unavailable','अधूरी जाँच','Adhoora check')
 }
 const priority={high:t('High','उच्च','High'),medium:t('Medium','मध्यम','Medium'),low:t('Low','कम','Low')}
 const totals=Object.fromEntries(Object.keys(state).map(k=>[k,k==='all'?rows.length:rows.filter(r=>r.state===k).length]))
 const format=at=>new Date(at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})
 const subset=filter==='all'?rows:rows.filter(r=>r.state===filter)
 const issues=new Map(audit.checks.map(c=>[c.key,c]))
 return <details className="gi-panel gi-audit">
  <summary><span><ChevronsDown size={18}/>{t('Website changes','वेबसाइट में बदलाव','Website ke badlav')}</span>
   <span>{issues.size} {t('to fix','सुधार बाकी','fix baaki')}</span></summary>
  <p>{previousAt&&<>{format(previousAt)} → </>}{format(audit.at)}</p>
  <p>{matched?t(matched+' comparable checks on the same page.',matched+' जाँच एक ही पेज पर दोहराई गईं।',matched+' checks same page par repeat hue.'):
   t('Run the same page check again to measure changes.','बदलाव देखने के लिए उसी पेज की जाँच दोहराएँ।','Badlav dekhne ke liye wahi page dobara check karein.')}</p>
  <div className="gi-chips">{Object.keys(state).filter(k=>totals[k]).map(k=>
   <button key={k} type="button" aria-pressed={k===filter} onClick={()=>set(k)}>{state[k]} · {totals[k]}</button>)}</div>
  <div className="gi-list">{subset.map(r=>{
   const issue=issues.get(r.key)
   return <article key={r.key}>
    <strong>{r.title}</strong>
    <span className="gi-status" data-issue={!!issue}>{issue?<TriangleAlert size={15}/>:r.state!=='unmeasured'&&<CheckCircle2 size={15}/>}
     {state[r.state]}{issue&&' · '+priority[issue.priority]}</span>
    {r.before&&<p>{t('Before','पहले','Pehle')} · {r.before}</p>}
    {r.after&&<p>{t('Now','अब','Ab')} · {r.after}</p>}
    {issue&&<p>{issue.action}</p>}
    {issue&&choose&&<button type="button" disabled={busy} onClick={()=>choose(r.key)}>
     {t('Review fix','सुधार देखें','Fix dekhein')} <ArrowUpRight size={15}/></button>}
   </article>
  })}</div>
 </details>
}
