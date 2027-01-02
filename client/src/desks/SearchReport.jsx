import {useState} from 'react'
import {ArrowRight,ArrowUpRight,Check,Search} from 'lucide-react'
import './search.css'
const count=n=>n==null?'—':n.toLocaleString('en-IN',{maximumFractionDigits:2})
const change=n=>n==null?'—':(n>0?'+':'')+count(n)
const day=s=>new Date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
const period=s=>day(s.start)+' – '+day(s.end)
const formatMetric=(k,v)=>count(v)+(k==='ctr'&&v!=null?'%':'')
function Graph({value,metric,t}){
 const [hover,pick]=useState(null)
 const all=[value.previous.points,value.current.points]
 const max=Math.max(1,...all.flat().map(p=>p?.[metric]||0))
 const x=i=>8+584*i/(value.days-1)
 const y=p=>137-127*p[metric]/max
 const index=hover??value.days-1
 return <div className="gs-graph">
  <svg viewBox="0 0 600 148" role="img" aria-label={t('Daily values with gaps for missing days','हर दिन के आँकड़े, बिना डेटा वाले दिन खाली','Daily numbers, missing days par gap')}>
   {[10,52,94,137].map(v=><path key={v} d={'M8 '+v+'H592'} stroke="currentColor" opacity=".12"/>)}
   {all.map((rows,j)=><g key={j} stroke={j?'#12826d':'#9484ca'} fill={j?'#12826d':'#9484ca'}>
    <path d={rows.map((p,i)=>p?(rows[i-1]?'L':'M')+x(i)+' '+y(p):'').join(' ')} fill="none" strokeWidth={j?3:2.5} strokeDasharray={j?'':'5 5'} strokeLinecap="round"/>
    {rows.map((p,i)=>p&&<circle key={i} r={index===i?5:2} cx={x(i)} cy={y(p)}/>)}
   </g>)}
  </svg>
  <input type="range" aria-label={t('Inspect day','दिन देखें','Din dekhein')} min="0" max={value.days-1} value={index} onChange={e=>pick(+e.target.value)}/>
  <div aria-live="polite">{all.map((rows,i)=><span key={i}>{i?t('Current','अभी','Abhi'):t('Previous','पहले','Pehle')} · {rows[index]?day(rows[index].date):'—'} <b>{count(rows[index]?.[metric])}</b></span>)}</div>
 </div>
}
export function SearchReport({report,t,pickTopic}){
 const [metric,select]=useState('clicks'),[filter,find]=useState('')
 const {previous,current,keywords}=report
 const labels={clicks:t('Clicks','क्लिक','Clicks'),impressions:t('Impressions','इंप्रेशन','Impressions'),ctr:'CTR',position:t('Avg. position','औसत स्थान','Avg. position')}
 const terms=keywords.filter(q=>q.term.toLowerCase().includes(filter.trim().toLowerCase()))
 return <section className="gs-observed">
  <div className="gs-line"><b>{period(current)} · {current.end.slice(0,4)}</b><span>{report.source==='google'?'Google API':t('Owner import','मालिक का इम्पोर्ट','Owner import')} · PT</span></div>
  <p>{t('Compared with','तुलना','Compare')} {period(previous)} · {previous.end.slice(0,4)}</p>
  {(!previous.complete||!current.complete)&&<p className="gs-alert">{t('Missing days. Totals and changes need full periods.','कुछ दिन खाली हैं। पूरी अवधि के बाद ही कुल और अंतर दिखेंगे।','Kuch din missing hain. Puri duration par hi total aur change dikhega.')} {current.observed}/{report.days} · {previous.observed}/{report.days}</p>}
  <div className="gs-values">{Object.entries(labels).map(([k,name])=><div key={k}>
   <small>{name}</small><strong>{formatMetric(k,current.totals?.[k])}</strong>
   <small>{change(report.change[k])}{k==='ctr'&&report.change[k]!=null?' pp':''}</small>
  </div>)}</div>
  <div className="gs-pills">{['clicks','impressions'].map(k=><button key={k} aria-pressed={k===metric} onClick={()=>select(k)}>{labels[k]}</button>)}</div>
  <Graph key={report.id} value={report} metric={metric} t={t}/>
  <p>{t('CTR is clicks divided by impressions. Position is weighted by impressions. A lower number is better.','CTR क्लिक और इंप्रेशन का अनुपात है। औसत स्थान में कम अंक बेहतर हैं।','CTR clicks / impressions hai. Avg. position mein chhota number behtar hai.')}</p>
  <details className="gs-table"><summary>{t('Daily numbers','रोज़ के आँकड़े','Daily data')}</summary>
   <table><thead><tr><th>{t('Date','दिन','Din')}</th><th>{labels.clicks}</th><th>{labels.impressions}</th><th>{labels.position}</th></tr></thead>
    <tbody>{[...previous.points,...current.points].filter(Boolean).map(p=><tr key={p.date}><td>{p.date}</td><td>{count(p.clicks)}</td><td>{count(p.impressions)}</td><td>{count(p.position)}</td></tr>)}</tbody></table>
  </details>
  {!!keywords.length&&<div className="gs-terms">
   <h3>{t('Search opportunities','खोज के अवसर','Search opportunities')}</h3>
   <p>{t('Selected queries by impressions. Check what the visitor needs before rewriting.','इंप्रेशन के अनुसार चुनी गई खोजें। पहले ग्राहक की ज़रूरत समझें।','Impressions ke hisaab se queries. Edit se pehle customer ki need samjhein.')}</p>
   <label className="gs-filter"><Search size={16}/><input type="search" aria-label="Filter search queries" value={filter} onChange={e=>find(e.target.value)} placeholder={t('Find a query','खोजें','Query khojein')}/></label>
   {terms.map(q=><div className="gs-term" key={q.term}>
    <div><b>{q.term}</b><p>{count(q.impressions)} {labels.impressions} · {count(q.clicks)} {labels.clicks} · {count(q.ctr)}% CTR · {labels.position} {count(q.position)}</p></div>
    {pickTopic&&<button onClick={()=>pickTopic(q.term)}>{t('Use topic','विषय चुनें','Topic chunein')} <ArrowRight size={14}/></button>}
   </div>)}
   {!terms.length&&<p>{t('No matches.','कोई मिलान नहीं।','Koi match nahi.')}</p>}
  </div>}
 </section>
}

export function RivalReport({rivals:v,t,pickTopic,providerLink}){
 if(!v)return <p>{t('Growth and higher plans include competitor comparison.','प्रतिस्पर्धा की तुलना Growth और ऊपर के प्लान में है।','Rival comparison Growth se milega.')}</p>
 return <section className="gs-rivals">
  <h3>{t('Who appears in AI answers?','AI के जवाबों में कौन है?','AI answers mein kaun hai?')}</h3>
  <p>{t('Last','पिछले','Pichhle')} {v.days} {t('days through','दिन तक','din tak')} {day(v.at)} {v.at.slice(0,4)} · PT · {t('Unbranded prompts in up to 20 scans. Each answer can name several brands. These are model samples.','20 स्कैन तक के बिना ब्रांड वाले सवाल। एक जवाब में कई नाम हो सकते हैं।','20 scans tak ke unbranded prompts. Ek AI sample mein kai brands ho sakte hain.')}</p>
  {v.own.total>0?[v.own,...v.rivals].map(row=><div key={row.name||'_own'} className="gs-mention-row">
   <div className="gs-line"><b>{row.name||t('Your business','आपका व्यवसाय','Aapka business')}</b><strong>{row.mentions} / {row.total}</strong></div>
   <div className="gs-track"><div style={{width:100*row.mentions/row.total+'%'}}/></div>
   <small>{row.name&&<>{t('Named without you','आपके बिना ज़िक्र','Aapke bina mention')} · {row.missed}{!!v.matched&&' · '}</>}{!!v.matched&&<>{t('Matched mentions','समान सवालों में ज़िक्र','Matched mentions')} {row.before} → {row.after}</>}</small>
  </div>):<p>{t('Run an eligible AI scan to start.','पहले AI स्कैन चलाएँ।','Pehle AI scan karein.')}</p>}
  {!v.approved&&<p>{t('Approve competitors to compare their mentions.','तुलना के लिए प्रतिस्पर्धी मंज़ूर करें।','Compare karne ke liye competitors approve karein.')}</p>}
  <p>{v.capped?t('Scan limit reached. Changes are hidden.','स्कैन सीमा पूरी। तुलना बंद है।','Scan limit par changes hidden hain.'):
   t('Identical question, provider, model and evidence type in both periods','समान सवाल, प्रदाता, मॉडल और प्रमाण के जोड़े','Same question, provider, model aur evidence pairs')} · {v.matched}</p>
  {v.gaps.map((g,i)=><div className="gs-term" key={i}>
   <div><b>{g.question}</b><p>{g.provider} · {g.model} · {day(g.date)} · {g.grounded?t('With search','सर्च सहित','Search ke saath'):t('Model only','सिर्फ मॉडल','Sirf model')}</p><p>{g.names.join(' · ')}</p></div>
   {pickTopic&&<button onClick={()=>pickTopic(g.question)}>{t('Use topic','विषय चुनें','Topic chunein')} <ArrowRight size={14}/></button>}
  </div>)}
  {providerLink&&<a href={providerLink}>{t('Check sources in GEO','GEO में स्रोत देखें','GEO mein sources dekhein')} <ArrowUpRight size={14}/></a>}
 </section>
}
export function FollowUp({history,t}){
 return <section className="gs-follow">
  <h3>{t('Closed SEO reviews','पूरी हुई SEO समीक्षाएँ','Closed SEO reviews')}</h3>
  <p>{t('Compare seven complete days before approval with seven after a matching recheck. Other changes may affect traffic.','मंज़ूरी से पहले के सात पूरे दिन और सफल जाँच के बाद के सात दिन। ट्रैफ़िक पर दूसरे असर भी हो सकते हैं।','Approval se pehle aur matched recheck ke baad ke 7 poore din. Traffic ke aur bhi reasons ho sakte hain.')}</p>
  {!history.length&&<p>{t('Approve a fix, run a recheck, then close the review.','सुधार मंज़ूर करें, फिर जाँच कर समीक्षा बंद करें।','Fix approve karein, recheck karke review close karein.')}</p>}
  {history.map(h=><div className="gs-receipt" key={h._id}>
   <div className="gs-line"><b>{h.title}</b><span>{h.status==='verified'?<><Check size={15}/>{t('Verified','पुष्ट','Verified')}</>:h.status}</span></div>
   <p>{t('Approved','मंज़ूर','Approved')} · {new Date(h.approvedAt).toLocaleDateString('en-IN',{timeZone:'America/Los_Angeles'})}</p>
   {h.verifiedAt&&<p>{t('Rechecked','दोबारा जाँचा','Rechecked')} · {new Date(h.verifiedAt).toLocaleDateString('en-IN',{timeZone:'America/Los_Angeles'})}</p>}
   {h.impact?.comparable?<div className="gs-impact">{[h.impact.before,h.impact.after].map(p=><div key={p.start}><small>{period(p)} · PT</small><strong>{count(p.totals.clicks)} {t('clicks','क्लिक','clicks')}</strong><small>{count(p.totals.impressions)} {t('impressions','इंप्रेशन','impressions')}</small></div>)}</div>:
    h.verifiedAt&&<p>{t('A 28-day Growth report must cover both weeks.','दोनों हफ्तों वाली 28 दिन की Growth रिपोर्ट चुनें।','Dono weeks ki 28-day Growth report chunein.')}</p>}
  </div>)}
 </section>
}
