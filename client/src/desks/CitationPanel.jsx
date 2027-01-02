import {useState} from 'react'
import {ChevronsDown,Globe2} from 'lucide-react'
import './insights.css'

const names={openai:'OpenAI',gemini:'Gemini',claude:'Claude',perplexity:'Perplexity'}

export default function CitationPanel({report,t}){
 const {rows,eligible,grounded,tracked,capped,compare}=report
 const [provider,pick]=useState(''),[domain,select]=useState(''),[filter,set]=useState('all'),[limit,show]=useState(4)
 const samples=rows.filter(r=>!provider||r.provider===provider)
 const counts=new Map()
 for(const row of samples)for(const site of row.domains)counts.set(site,(counts.get(site)||0)+1)
 const ranked=[...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
 const selected=samples.filter(r=>!domain||r.domains.includes(domain))
 const filters={
  all:[t('All answers','सभी जवाब','Sabhi jawab'),()=>true],
  cited:[t('Site cited','साइट का संदर्भ','Site ka link'),r=>r.cited===true],
  missed:[t('Site missing','साइट नहीं मिली','Site nahi mili'),r=>r.cited===false],
  rival:[t('Competitor mentioned','प्रतिस्पर्धी का ज़िक्र','Competitor ka zikr'),r=>r.names.length],
  gained:[t('Gained','नया संदर्भ','Naya link'),r=>r.change==='gained'],
  lost:[t('Lost','संदर्भ हटा','Link hata'),r=>r.change==='lost']
 }
 const visible=selected.filter(filters[filter][1])
 function update(key='all'){set(key);show(4)}
 const paired=selected.filter(r=>r.change).length
 return <details className="gi-panel gi-sources">
  <summary><span><ChevronsDown size={18}/>{t('AI answer sources','AI जवाबों के स्रोत','AI jawab ke sources')}</span>
   <span>{t('With sources','स्रोत सहित','Sources ke saath')} · {grounded}/{eligible}</span></summary>
  <p>{t('Last 7 days · unbranded answers with identifiable provider sources. Repeated links count once per domain per answer.',
    'पिछले 7 दिन · बिना ब्रांड के सवाल जिनके स्रोत मिले। हर जवाब में एक डोमेन एक बार गिना है।',
    'Pichhle 7 din · bina brand ke sawaal jinke sources mile. Har jawab mein ek domain ek baar gina hai.')}</p>
  {capped&&<p>{t('Limited to 20 scans. Comparisons paused.','केवल 20 स्कैन। तुलना रुकी है।','Sirf 20 scans. Comparison ruka hai.')}</p>}
  {!grounded?<p>{t('No usable sources yet. A brand mention alone does not count as a citation.',
    'अभी स्रोत नहीं मिले। सिर्फ़ नाम आना संदर्भ नहीं है।','Abhi sources nahi mile. Sirf naam aana citation nahi hai.')}</p>:<>
   {grounded>rows.length&&<p>{t('Filters cover the latest 100 sourced answers.','फ़िल्टर ताज़ा 100 जवाबों पर हैं।','Filters latest 100 answers par hain.')}</p>}
   <div className="gi-row">
    <select aria-label={t('AI provider','AI प्रदाता','AI provider')} value={provider} onChange={e=>{pick(e.target.value);select('');update()}}>
     <option value="">{t('All providers','सभी प्रदाता','Sabhi providers')}</option>
     {[...new Set(rows.map(r=>r.provider))].map(p=><option key={p} value={p}>{names[p]}</option>)}
    </select>
    <select aria-label={t('Source domain','स्रोत डोमेन','Source domain')} value={domain} onChange={e=>{select(e.target.value);update()}}>
     <option value="">{t('All sources','सभी स्रोत','Sabhi sources')}</option>
     {ranked.map(([host,n])=><option key={host} value={host}>{host} · {n}</option>)}
    </select>
   </div>
   <div className="gi-bars">{ranked.slice(0,4).map(([host,n])=>
    <button type="button" key={host} aria-pressed={domain===host} onClick={()=>{select(domain===host?'':host);update()}}>
     <span>{host}</span><progress value={n} max={samples.length}/><b>{n}</b>
    </button>)}</div>
   {!tracked?<p>{t('Connect a website to measure citations.','संदर्भ मापने के लिए वेबसाइट जोड़ें।','Citation check ke liye website jodein.')}</p>:
    compare&&!capped&&<p>{t('Same question, model and provider as the previous 7 days','पिछले 7 दिन से एक जैसे सवाल, मॉडल और प्रदाता','Pichhle 7 din jaisa sawaal, model aur provider')} · {paired}/{selected.length}</p>}
   <div className="gi-chips">{Object.entries(filters).map(([k,[label,test]])=>{
    const n=selected.filter(test).length
    return n>0&&<button type="button" key={k} aria-pressed={k===filter} onClick={()=>update(k)}>{label} · {n}</button>
   })}</div>
   <div className="gi-list">{visible.slice(0,limit).map((r,i)=>
    <article key={i}>
     <small>{names[r.provider]} · {r.model} · {new Date(r.at).toLocaleDateString('en-IN')}</small>
     <strong>{r.prompt}</strong>
     <span className="gi-status"><Globe2 size={15}/>{r.cited===null?t('Unconfirmed','पुष्टि बाकी','Confirm nahi hua'):
       filters[r.cited?'cited':'missed'][0]}{['gained','lost'].includes(r.change)&&' · '+filters[r.change][0]}</span>
     <p>{r.mentioned?t('Brand mentioned','नाम आया','Naam aaya'):t('Brand absent','नाम नहीं आया','Naam nahi aaya')}
      {!!r.names.length&&' · '+filters.rival[0]+' · '+r.names.join(', ')}</p>
     <p>{r.domains.join(' · ')}{r.more>0&&' +'+r.more}</p>
    </article>)}</div>
   {limit<visible.length&&<button type="button" onClick={()=>show(limit+4)}>{t('More answers','और जवाब','Aur jawab')}</button>}
  </>}
 </details>
}
