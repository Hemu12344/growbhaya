import {z} from 'zod'
import {pilotStaging} from '../config/pilotStaging.js'

// Fixed anonymous observation slots. The operator records what happened in
// the first attempt. No participant identifiers, free text, OTPs or URLs.
export const tracks=[
  {id:'local',label:'Local shop',slots:['own','shop1','shop2','shop3'],tasks:[
    'Added five items by voice, photo or taps','Reviewed and approved the store preview',
    'Found a real visibility improvement','Managed a sandbox order',
  ]},
  {id:'growth',label:'Growth',slots:['site1','site2'],tasks:[
    'Checked an authorised URL with source evidence','Approved and implemented a fix',
    'Verified the same URL again','Tracked a sample lead to its status',
  ]},
  {id:'agency',label:'Agency',slots:['agency1'],tasks:[
    'Added three authorised businesses','Scheduled scans within quota','Compared two periods',
    'Assigned a review and exported separate reports','Verified client isolation',
  ]},
]
const slots=tracks.flatMap(t=>t.slots)
export const trackFor=slot=>tracks.find(t=>t.slots.includes(slot))

export function pilotContext(workspace,env=process.env){
  const mode=env.PILOT_OBSERVATIONS_MODE
  const test=env.NODE_ENV==='test'
  if(!['rehearsal','field'].includes(mode)||!workspace)return null
  if(test?mode!=='rehearsal':env.NODE_ENV!=='staging'||!pilotStaging(env))return null
  const revision=test?env.GITHUB_SHA:env.RENDER_GIT_COMMIT
  if(!/^[a-f0-9]{40}$/.test(revision||''))return null
  return {mode,revision,workspace:String(workspace)}
}

const steps=z.number().int().min(1).max(999)
export const observation=z.object({
  mode:z.enum(['rehearsal','field']),revision:z.string().regex(/^[a-f0-9]{40}$/),
  workspace:z.string().regex(/^[a-f0-9]{24}$/),slot:z.enum(slots),
  version:z.number().int().min(0).max(999),consent:z.literal(true),
  result:z.object({
    minutes:z.number().int().min(1).max(240),
    baseline:steps.optional(),guided:steps.optional(),
    assisted:z.boolean(),incident:z.boolean(),
    device:z.enum(['Android','iPhone','Desktop']),
    language:z.enum(['Hindi','Hinglish','English']),
    tasks:z.array(z.boolean()).max(5),
  }).strict(),
}).strict().refine(({slot,result})=>{
  const track=trackFor(slot)
  return track&&result.tasks.length===track.tasks.length&&
    (track.id==='local'?Boolean(result.baseline&&result.guided):!result.baseline&&!result.guided)
})

// A timed baseline is distinct from the later recrawl and follow-up.
export function evaluateObservation(slot,result){
  const track=trackFor(slot)
  const gaps=[]
  if(result.incident)gaps.push('Safety incident')
  if(result.assisted)gaps.push('Needed help')
  if(track.id==='local'){
    if(result.minutes>10)gaps.push('Over 10 minutes')
    if(result.guided*2>result.baseline)gaps.push('Less than 50% fewer inputs')
  }
  if(track.id==='growth'&&result.minutes>5)gaps.push('Baseline over 5 minutes')
  track.tasks.forEach((task,i)=>{if(!result.tasks[i])gaps.push(task)})
  return gaps
}

export function pilotReport(context,rows){
  const records=slots.map(slot=>{
    const row=rows.find(r=>r.slot===slot)
    if(!row)return {slot,version:0}
    const {result,version}=row
    const gaps=evaluateObservation(slot,result)
    if(row.incidentRecorded&&!result.incident)gaps.push('Previous safety incident requires investigation')
    return {slot,version,result,gaps,incidentRecorded:Boolean(row.incidentRecorded||result.incident)}
  })
  const completed=records.filter(r=>r.result)
  return {...context,tracks,records,observed:completed.length,
    passed:completed.filter(r=>!r.gaps.length).length,
    incidents:completed.filter(r=>r.incidentRecorded).length}
}
