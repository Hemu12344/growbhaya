import {useState} from 'react'
import {CalendarClock,Check,FileCheck2,Paintbrush,Pause,ShieldCheck} from 'lucide-react'
import {palettes,inkFor,utc} from './edition.mjs'
import './reportStudio.css'

function Trend({evidence:e,t,days}){
  return <section className="gsr-rivals">
    <b>{t('Competitor movement','प्रतिस्पर्धियों का बदलाव','Competitor changes')} · {days} {t('days','दिन','din')}</b>
    {!e?<p>{t('The two latest period scans need at least 3 matching prompt and model pairs.',
      'दोनों अवधियों के आखिरी स्कैन में कम से कम 3 एक जैसे सवाल और मॉडल ज़रूरी हैं।',
      'Dono periods ke last scans mein kam se kam 3 same sawaal aur model pairs chahiye.')}</p>:
      <><p>{e.beforeAt.slice(0,10)} → {e.afterAt.slice(0,10)} · {e.pairs} {t('matched answers','तुलनीय जवाब','matched answers')}</p>
        <div><strong>{t('This business','यह व्यवसाय','Yeh business')}</strong><b>{e.beforeMentions} → {e.afterMentions}</b></div>
        {e.rivals.map(({name,before,after})=><div key={name}><span>{name}</span><b>{before} → {after}</b></div>)}
        {!e.rivals.length&&<p>{t('No change among approved rivals.','मंज़ूर प्रतिस्पर्धियों में बदलाव नहीं।','Approved rivals mein change nahi hai.')}</p>}
        {e.limited&&<p>{t('Up to 10 changes among the first 100 approved names.','पहले 100 मंज़ूर नामों में 10 बदलाव तक।','Pehle 100 approved names mein 10 tak changes.')}</p>}
        <p>{t('AI mentions only. Rival names stay within your team.','केवल AI में ज़िक्र। नाम केवल टीम को दिखते हैं।','Sirf AI mentions. Rival names team tak hi rahenge.')}</p>
      </>}
  </section>
}

function Composer({studio:s,t,busy,submit,b,days}){
  const brand=s.draft?.snapshot.brand
  const [name,setName]=useState(brand?.name||s.name.slice(0,80))
  const [theme,select]=useState(brand?.theme||'lagoon')
  const [logo,include]=useState(Boolean(brand?.logo&&s.logo))
  const [repeat,schedule]=useState(Boolean(s.enabled&&s.scheduler))
  const [reviewer,assign]=useState(s.reviewer||'')
  const colors={lagoon:t('Lagoon','हरा','Hara'),indigo:t('Indigo','नीला','Neela'),wine:t('Wine','गहरा लाल','Gehra laal')}
  const invalid=reviewer&&!s.options.some(person=>person.id===reviewer)
  const label=repeat?t('Prepare & schedule','ड्राफ़्ट और शेड्यूल बनाएँ','Draft aur schedule banayein'):
    t('Prepare private draft','निजी ड्राफ़्ट बनाएँ','Private draft banayein')
  return <details className="gsr-compose">
    <summary><Paintbrush size={16}/>{t('Brand & schedule','ब्रांड और समय','Brand aur schedule')}</summary>
    <form onSubmit={e=>{
      e.preventDefault()
      const note=s.enabled&&!repeat?t('This stops recurring preparation.','इससे अगला ड्राफ़्ट रुक जाएगा।','Isse schedule ruk jayega.'):''
      submit('prepare',label+' · '+days+' '+t('days','दिन','din')+' · '+name+' '+note,{days,repeat,name,theme,reviewer:reviewer||null,useLogo:logo})
    }}>
      <div className="gsr-preview" style={{background:inkFor(theme)}}>
        {logo&&<img alt="" src={s.logo}/>}<div><small>{name}</small><strong>{b.name}</strong></div>
        <span>{days} {t('days','दिन','din')}</span>
      </div>
      <label>{t('Agency name','एजेंसी का नाम','Agency ka naam')}
        <input required minLength={2} maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
      <div className="gsr-themes" role="group" aria-label={t('Colour','रंग','Colour')}>
        {Object.entries(palettes).map(([id,color])=>
          <button type="button" key={id} aria-pressed={id===theme} onClick={()=>select(id)}>
            <i style={{background:color}}>{theme===id&&<Check size={13}/>}</i>{colors[id]}</button>)}
      </div>
      {s.logo&&<label className="gsr-check"><input type="checkbox" checked={logo} onChange={e=>include(e.target.checked)}/>
        {t('Include workspace logo in the report','रिपोर्ट पर वर्कस्पेस का लोगो लगाएँ','Report par workspace logo lagayein')}</label>}
      <label>{t('First reviewer','पहले जाँचने वाला सदस्य','Pehla reviewer')}
        <select value={reviewer} onChange={e=>assign(e.target.value)}>
          <option value="">{t('Owner only','केवल मालिक','Sirf owner')}</option>
          {invalid&&<option disabled value={reviewer}>{t('Reassign reviewer','दूसरा सदस्य चुनें','Reviewer badlein')}</option>}
          {s.options.map(x=><option key={x.id} value={x.id}>{x.name} · {x.id.slice(-5)}</option>)}
        </select></label>
      <label className="gsr-check"><input type="checkbox" disabled={!s.scheduler} checked={repeat} onChange={e=>schedule(e.target.checked)}/>
        {t('Repeat every','हर','Har')} {days} {t('days at 05:35 IST','दिन सुबह 5:35 बजे (भारत)','din subah 5:35 IST')}</label>
      <p>{t('Replaces the working draft. Each preparation uses one weekly report credit. You approve sharing separately.',
        'काम वाला ड्राफ़्ट बदलेगा। एक बार बनाने पर एक साप्ताहिक रिपोर्ट क्रेडिट लगेगा। साझा करने की मंज़ूरी अलग है।',
        'Working draft badlega. Har baar ek weekly report credit lagega. Share aapki alag approval se hoga.')}</p>
      <button type="submit" disabled={busy||invalid||s.used>=s.limit||name.trim().length<2}><CalendarClock size={16}/>{label}</button>
    </form>
  </details>
}

export default function ReportStudio({studio:s,owner,t,busy,submit,b,days,prepared,choose}){
  const notices={
    paused:t('Schedule paused','शेड्यूल रुका है','Schedule paused'),
    unavailable:t('Schedule stopped. Check plan and team access.','शेड्यूल रुका। प्लान और टीम की पहुँच जाँचें।','Plan aur team access check karein. Schedule ruk gaya.'),
    limit:t('Weekly limit reached. Retrying next week.','साप्ताहिक सीमा पूरी। अगले हफ़्ते फिर कोशिश होगी।','Weekly limit poori. Agle hafte retry hoga.'),
    retry:t('Preparation failed. Retry scheduled.','ड्राफ़्ट नहीं बना। दोबारा कोशिश होगी।','Draft nahi bana. Retry scheduled.'),
  }
  return <div className="gsr">
    <Trend t={t} days={days} evidence={s.evidence}/>
    <section className="gsr-plan">
      <header><strong><FileCheck2 size={17}/>{t('Report studio','रिपोर्ट स्टूडियो','Report studio')}</strong>
        <small>{s.used} / {s.limit} {t('used this week','इस हफ़्ते इस्तेमाल','is hafte use hue')}</small></header>
      <p>{t('Drafts stay private. Nothing sends automatically.','ड्राफ़्ट निजी हैं। अपने आप कुछ नहीं भेजा जाएगा।','Draft private rahega. Kuch bhi apne aap send nahi hoga.')}</p>
      {s.draft&&<p>{t('Prepared','तैयार','Taiyaar')} · {utc(s.preparedAt)}</p>}
      {s.nextAt&&s.scheduler&&<p>{t('Next draft','अगला ड्राफ़्ट','Agla draft')} · {utc(s.nextAt)}</p>}
      {!s.scheduler&&<p role="status">{notices.paused}</p>}
      {notices[s.status]&&<p role="status">{notices[s.status]}</p>}
      {s.draft&&<div className="gsr-tabs">
        <button aria-pressed={!prepared} onClick={()=>choose(false)}>{t('Live numbers','अभी के आँकड़े','Live numbers')}</button>
        <button aria-pressed={prepared} onClick={()=>choose(true)}>{t('Draft','ड्राफ़्ट','Draft')} · {s.draft.snapshot.days} {t('days','दिन','din')}</button>
      </div>}
      {owner&&<Composer {...{studio:s,t,busy,submit,b,days}}/>}
      {owner&&s.enabled&&<button disabled={busy} onClick={()=>submit('pause',notices.paused)}><Pause size={15}/>{t('Pause schedule','शेड्यूल रोकें','Schedule rokein')}</button>}
    </section>
  </div>
}
export function ReviewStep({studio:s,t,busy,submit}){
  if(!s.checkRequired)return null
  const check=t('Mark as checked','जाँच पूरी करें','Check complete karein')
  return <div className="gsr-review" role="status"><ShieldCheck size={17}/>
    {s.checkedAt?t('Team check complete','टीम की जाँच पूरी','Team check complete')+' · '+utc(s.checkedAt):
      s.mine?t('Assigned to you','आपको सौंपा गया','Aapko assigned'):
      t('Waiting for assigned reviewer','सदस्य की जाँच बाकी है','Reviewer ka check baaki hai')}
    {!s.checkedAt&&s.mine&&<button disabled={busy} onClick={()=>submit('check',check,{digest:s.draft.digest})}>{check}</button>}
  </div>
}
