import {useEffect,useState} from 'react'
import {Building2,CheckCircle2,ClipboardCheck,Globe2,ShieldCheck,Store} from 'lucide-react'
import {scheduleEffect} from '../scheduleEffect'
import api from '../src/services/api'
import './pilotReview.css'

const icons={local:Store,growth:Globe2,agency:Building2}
const names={own:'Own shop',shop1:'Shop 1',shop2:'Shop 2',shop3:'Shop 3',site1:'Site 1',site2:'Site 2',agency1:'Agency 1'}
const guidance={
  local:'Time the first setup through the five-item preview. Aim for 10 minutes or less and half as many inputs as the original flow.',
  growth:'Time the first evidence-backed baseline only. Aim for 5 minutes or less. Check the fix and lead status separately.',
  agency:'Time the client review. Use only authorised test businesses. Check that each report opens for the correct client.',
}
function Observation({record,report,track,refresh,mark}){
  const {slot,version,result,gaps}=record
  const [busy,lock]=useState(false)
  const [error,warn]=useState('')
  const [editing,edit]=useState(!result)
  const [session]=useState(()=>localStorage.getItem('rankai_token'))
  const local=track.id==='local'
  async function save(e){
    e.preventDefault()
    if(busy)return
    const fields=new FormData(e.currentTarget)
    if(!window.confirm(version?'Correct this first attempt? Previous values remain in Activity.':'Record this observation in the pilot log?'))return
    const {workspace,mode,revision}=report
    const input={workspace,mode,revision,slot,version,consent:fields.has('consent'),result:{
      device:fields.get('device'),language:fields.get('language'),minutes:Number(fields.get('minutes')),
      ...(local?{baseline:Number(fields.get('baseline')),guided:Number(fields.get('guided'))}:{}),
      assisted:fields.get('assisted')==='yes',incident:fields.get('incident')==='yes',
      tasks:track.tasks.map((_,i)=>fields.has('task'+i)),
    }}
    mark(2)
    lock(true)
    warn('')
    try{
      await api.put('/platform/pilot',input,{expectedSession:session,timeout:9000})
      refresh()
    }catch(err){
      warn(err.response?.status===409?'The build or observation changed. Refresh to see the latest record.':
        'Could not confirm this save. Check your inputs or refresh before retrying.')
      mark(1)
      lock(false)
    }
  }
  const number=(key,label,max=999)=><label>{label}<input name={key} type="number" inputMode="numeric" required
    min="1" max={max} step="1" defaultValue={result?.[key]}/></label>
  const choice=(key,label,options)=><label>{label}
    <select name={key} required defaultValue={result?String(result[key]):''}>
      <option value="" disabled>Choose…</option>
      {options.map(v=><option key={v} value={v}>{v}</option>)}
    </select></label>
  const yesNo=(key,label)=><fieldset className="pr-pair"><legend>{label}</legend>
    {['yes','no'].map(value=><label key={value}><input required type="radio" name={key} value={value}
      defaultChecked={result?.[key]===(value==='yes')}/>{value==='yes'?'Yes':'No'}</label>)}</fieldset>
  return <article className="pr-session">
    <small>First attempt · {track.label}</small>
    <h3>{names[slot]}</h3>
    {!editing?<div className="pr-view">
      <p>{result.device} · {result.language} · {result.minutes} min</p>
      {local&&<p>{result.baseline} original inputs → {result.guided} guided inputs</p>}
      <h4>{gaps.length?'Needs review':'All session targets met'}</h4>
      <ul>{gaps.map(g=><li key={g}>{g}</li>)}</ul>
      <button type="button" onClick={()=>edit(true)}>Correct recording error</button>
    </div>:<form onSubmit={save} onChange={()=>mark(1)}>
      <p>{guidance[track.id]}</p>
      <fieldset disabled={busy}>
        <div className="pr-inputs">
          {choice('device','Device',['Android','iPhone','Desktop'])}
          {choice('language','Language',['Hindi','Hinglish','English'])}
          {number('minutes',local?'Setup minutes':track.id==='growth'?'Baseline minutes':'Review minutes',240)}
          {local&&number('baseline','Original inputs')}
          {local&&number('guided','Guided inputs')}
        </div>
        <h4>What did they complete?</h4>
        {track.tasks.map((text,i)=><label className="pr-task" key={text}><input type="checkbox" name={'task'+i}
          defaultChecked={result?.tasks[i]}/>{text}</label>)}
        {yesNo('assisted','Did they need help?')}
        {yesNo('incident','Any access, payment or publishing incident?')}
        <label className="pr-task pr-consent"><input type="checkbox" required name="consent"/>
          {report.mode==='field'?'Participant agreed to this anonymous observation.':'I used synthetic test data only.'}</label>
        {error&&<p role="alert">{error}</p>}
        <button className="pr-save" type="submit"><ClipboardCheck size={17}/>{busy?'Saving…':'Save observation'}</button>
        {result&&<button type="button" onClick={()=>{edit(false);mark(0)}}>Cancel</button>}
      </fieldset>
    </form>}
  </article>
}

export default function PilotReview(){
  const [report,set]=useState(null)
  const [slot,select]=useState('own')
  const [tick,update]=useState(0)
  const [error,fail]=useState(false)
  const [pending,mark]=useState(0)
  function changeSlot(id){
    if(id===slot||pending===2)return
    if(pending===1&&!window.confirm('Discard unsaved observations for this session?'))return
    mark(0)
    select(id)
  }
  function refresh(){mark(0);set(null);fail(false);update(n=>n+1)}
  useEffect(()=>scheduleEffect(()=>{
    const c=new AbortController()
    api.get('/platform/pilot',{signal:c.signal,timeout:9000,expectedSession:localStorage.getItem('rankai_token')})
      .then(({data})=>{if(!c.signal.aborted)set(data)})
      .catch(()=>{if(!c.signal.aborted)fail(true)})
    return ()=>c.abort()
  }),[tick])
  if(error)return <p role="alert">Pilot data unavailable. <button onClick={refresh}>Retry</button></p>
  if(!report)return <p role="status">Loading pilot results…</p>
  const {tracks,records,observed,passed,incidents,revision,mode}=report
  if(document.querySelector('meta[name="growbhaya-revision"]')?.content!==revision)
    return <p role="alert">Website and API versions differ. Reload the paired build before recording observations.</p>
  const track=tracks.find(t=>t.slots.includes(slot))
  const find=id=>records.find(r=>r.slot===id)
  return <section className="pr-board" aria-label="Pilot results">
    <div className="pr-strip">
      <div><span><ShieldCheck size={16}/>{mode==='field'?'Field pilot':'Rehearsal only'} · {revision.slice(0,7)}</span>
        <h2>Pilot results</h2>
        <p>{mode==='field'?'First attempts on this build.':'Practice records stay separate from field results.'} Release needs a separate review.</p>
      </div>
      <div className="pr-counts">
        <div><strong>{observed}/{records.length}</strong>Observed</div>
        <div><strong>{passed}</strong>Met targets</div>
        <div><strong>{observed-passed}</strong>Review</div>
      </div>
    </div>
    {incidents>0&&<p role="alert">Hold rollout. A safety incident was recorded for this build. Investigate before continuing.</p>}
    <div className="pr-grid">
      <label className="pr-picker">Select session
        <select value={slot} onChange={e=>changeSlot(e.target.value)} disabled={pending===2}>
          {tracks.map(t=><optgroup key={t.id} label={t.label}>
            {t.slots.map(id=><option key={id} value={id}>{names[id]} · {!find(id).version?'Pending':find(id).gaps.length?'Review':'Met'}</option>)}
          </optgroup>)}
        </select>
      </label>
      <aside>
        {tracks.map(t=>{
          const Icon=icons[t.id]
          return <div key={t.id}>
            <h4><Icon size={17}/>{t.label}</h4>
            {t.slots.map(id=><button key={id} type="button" aria-pressed={slot===id} disabled={pending===2} onClick={()=>changeSlot(id)}>
              {names[id]}<span>{!find(id).version?'Pending':find(id).gaps.length?'Review':<><CheckCircle2 size={15}/>Met</>}</span>
            </button>)}
          </div>
        })}
      </aside>
      <Observation key={slot} {...{track,report,refresh,mark}} record={find(slot)}/>
    </div>
  </section>
}
