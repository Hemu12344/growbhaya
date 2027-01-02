import {completedWork} from './edition.mjs'
import './workSummary.css'

export default function WorkSummary({report,t}){
  if(!report.brand)return null
  const match=report.benchmark
  const names={
    visibility:t('Visibility','उपस्थिति','Visibility'),profile:t('Profile','प्रोफ़ाइल','Profile'),
    content:t('Content','सामग्री','Content'),evidence:t('Evidence','प्रमाण','Evidence'),
    competitor:t('Competitors','प्रतिस्पर्धी','Competitors'),reputation:t('Reputation','प्रतिष्ठा','Reputation'),
  }
  return <section className="ga-work-summary">
    <b>{t('Recommendations marked complete','पूरे किए गए सुझाव','Complete kiye suggestions')} · {completedWork(report.work)}</b>
    {report.work.length>0&&<p>{report.work.map(r=>(names[r.category]||r.category)+' · '+r.count).join(' / ')}</p>}
    {match&&<><b>{t('Mentions on the same questions','एक जैसे सवालों पर ज़िक्र','Same sawaalon par mentions')}</b>
      {[[match.beforeAt,match.beforeMentions],[match.afterAt,match.afterMentions]].map(([date,count])=>
        <div key={date}><time dateTime={date}>{date.slice(0,10)}</time><i><i style={{width:100*count/match.pairs+'%'}}/></i>
          <strong>{count} / {match.pairs}</strong></div>)}
      <p>{t('Matched prompt, provider, model and evidence type.','सवाल, प्रदाता, मॉडल और प्रमाण का प्रकार एक जैसे हैं।','Sawaal, provider, model aur evidence type same hain.')}</p></>}
  </section>
}
