// A sample is one saved answer. Multiple providers answering the same
// question are separate observations. The report groups wording, not intent.
const key=text=>text.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase()
const stamp=text=>Date.parse(text)||0
const day=text=>stamp(text)?new Date(text).toISOString().slice(0,10):'Date unavailable'
const address=value=>{
 try{
  const url=new URL(value)
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null
  url.hash=''
  return url.href
 }catch{return null}
}
export function auditFor(b,history){
 const url=address(b.website)
 if(!url)return null
 const match=history.filter(a=>address(a.requestedUrl||a.url)===url&&Array.isArray(a.checks))
  .sort((a,b)=>stamp(b.auditedAt)-stamp(a.auditedAt))[0]
 if(!match)return null
 const priority=['index','https','canonical','title','h1','description','viewport','internal','schema','image_alt']
 const rank=v=>priority.includes(v)?priority.indexOf(v):100
 const issues=match.checks.filter(c=>c.status!=='passed').sort((a,b)=>rank(a.key)-rank(b.key))
 return {date:day(match.auditedAt),issues,count:match.checks.length}
}
export function evidenceFor(data,provider='',competitor=''){
 if(!data?.deep)return null
 const rows=data.rows.filter(r=>!provider||r.provider===provider)
 const book=new Map()
 for(const item of rows){
  const name=key(item.prompt)
  const group=book.get(name)||{prompt:item.prompt,answers:[],missed:[],sources:new Map(),rivals:new Set(),providers:new Set()}
  group.answers.push(item)
  for(const domain of new Set(item.domains))group.sources.set(domain,(group.sources.get(domain)||0)+1)
  group.providers.add(item.provider)
  if(!item.hit){
   group.missed.push(item)
   for(const rival of item.names)group.rivals.add(rival)
  }
  book.set(name,group)
 }
 const groups=[...book.values()]
 const opportunities=groups.filter(g=>g.missed.some(r=>competitor?r.names.includes(competitor):r.names.length>0)).map(g=>{
  const matches=g.missed.filter(r=>competitor?r.names.includes(competitor):r.names.length)
  const diversity=new Set(matches.map(r=>r.provider)).size
  return {...g,matches,diversity,last:Math.max(...matches.map(r=>stamp(r.date)))}
 }).sort((a,b)=>b.diversity-a.diversity||b.matches.length-a.matches.length||b.last-a.last)
 const baseline=competitor?rows.filter(r=>r.names.includes(competitor)):rows
 const newest=baseline.reduce((max,r)=>stamp(max)>stamp(r.date)?max:r.date,null)
 return {groups,opportunities,rows,latest:day(newest),baseline,mentions:baseline.filter(r=>r.hit).length,
  pairs:repeatedQuestions(baseline),checked:baseline.filter(r=>r.citationChecked??r.domains.length>0).length,
  citations:baseline.filter(r=>r.cited).length,provider,competitor}
}
export function sourcesFor(row){
 const domains=[...new Set(row.domains)]
 return domains.length?'Sources · '+domains.join(', '):'No source domains recorded'
}
export function auditNotice(audit,report){
 if(audit===false)return 'Audit history could not be loaded.'
 if(!audit)return 'No matching saved audit available.'
 return stamp(audit.date)&&stamp(report.latest)>stamp(audit.date)
  ?'This check is older than the latest answer. Recheck the page before making changes.':''
}
export function pageAction(prompt){
 const q=key(prompt)
 if(/\b(?:prices?|pricing|costs?|afford(?:able|ability)?|budget|fees?|quotes?|rates?|charges?|daam|paisa|paise|keemat|kimat|kharcha|kitn[aei] (?:ka|ki|ke)|how much)\b|कीमत|खर्च|शुल्क|दाम/.test(q))return 'Explain what the price includes, what changes the quote and how to request one. Add a dated price range only if you can verify it.'
 if(/\b(?:compare|comparison|versus|differences?|vs|alternatives?|better|best|top|behtar|sabse ach+\w*)\b|बेहतर|तुलना|सबसे अच्छ/.test(q))return 'List the decision criteria your customers use. Show who your offer fits, its limitations and an example customers can check. Avoid unsupported claims about rivals.'
 if(/\b(?:when|how long|hours?|times?|timings?|available|opening|kab|samay|kitn[aei] (?:der|din|baje))\b|समय|कब|कितनी देर/.test(q))return 'State verified hours and timing limits near the booking or enquiry link. Explain how to confirm a slot and describe holiday exceptions.'
 if(/\b(?:near(?:by)?|where|local|locations?|delivery|kah(?:aa?|ã)n?)\b|पास|कहाँ|कहां/.test(q))return 'List the service area, local restrictions and the right contact for this location. Match the details on your public business profile.'
 return 'Include the actual offer, who it suits and a way to enquire. Add supporting evidence and the date of the last review.'
}
export function retestSteps(group){
 const domains=[...group.sources.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5)
 return [
  'Answer “'+group.prompt+'” on the most relevant page. '+pageAction(group.prompt),
  domains.length?'Review these source domains from the saved answers for information customers expect. '+domains.map(([d,n])=>d+' ('+n+')').join(', ')+'.':'No source domains were recorded for this question. Verify details against your own business records.',
  'Run the same question again after the update. Keep the model and search settings fixed and compare mentions and links separately.'
 ]
}
export function reportText(b,report,audit){
 const {opportunities,provider,competitor,rows,baseline,mentions,citations}=report
 return [
  b.name+'  /  Search and AI visibility',provider||'All providers',competitor?'Answers mentioning '+competitor:'All eligible answers',
  'Latest saved answer · '+report.latest,
  'Eligible answers · '+rows.length+'   /   Selected · '+baseline.length+'   /   Brand mentions · '+mentions+'   /   Own-site citations · '+citations+' of '+report.checked+' checkable answers',
  'Saved AI samples only. Google rankings, traffic and revenue require separate evidence.',
  'Repeated questions in the selected answers · '+report.pairs.length,...report.pairs.map(pairLabel),
  'Repeat runs count separately. Only approved, verified competitors are included. A mention does not imply a recommendation. Source domains come from recorded answers with search evidence.',
  '', 'Website checks',audit?audit.date+' · '+audit.issues.length+' to review across '+audit.count+' checks':'',
  ...[auditNotice(audit,report)].filter(Boolean),
  ...(audit?.issues||[]).map(x=>[x.title,x.observation,x.action].filter(Boolean).join(' — ')),
  '','Distinct missed questions with competitor matches · '+opportunities.length,
  ...opportunities.flatMap((g,i)=>['',(i+1)+'. '+g.prompt,'Missed answers · '+g.matches.length+'   /   Providers · '+g.diversity,
   ...g.matches.map(r=>[day(r.date),r.provider,r.model||'Model unavailable',r.names.join(', '),r.cited?'Own site cited':'No own citation recorded',sourcesFor(r)].join(' · ')),
   ...retestSteps(g)])
 ].join('\n')
}

// One observation per run. Ambiguous duplicate prompts never form a pair.
export function repeatedQuestions(rows){
 const groups=new Map()
 for(const r of rows){
  if(!r.scan||!stamp(r.date)||!r.provider||!r.model?.trim()||/^unknown$/i.test(r.model.trim())||typeof r.hit!=='boolean')continue
  const id=JSON.stringify([r.provider,r.model,r.prompt.trim().normalize('NFC'),r.evidence||''])
  if(!groups.has(id))groups.set(id,new Map())
  const scans=groups.get(id)
  const seen=scans.get(r.scan)
  scans.set(r.scan,{row:r,count:(seen?.count||0)+1})
 }
 const matches=[]
 for(const scans of groups.values()){
  const [a,b,c]=Array.from(scans.values()).sort((x,y)=>stamp(y.row.date)-stamp(x.row.date))
  if(!b||a.count!==1||b.count!==1||stamp(a.row.date)===stamp(b.row.date)||stamp(b.row.date)===stamp(c?.row.date))continue
  const {provider,model,prompt,date,hit}=a.row
  matches.push({provider,model,prompt,date,prior:b.row.date,change:hit===b.row.hit?'Unchanged':hit?'Mention gained':'Mention lost'})
 }
 return matches.sort((a,b)=>stamp(b.date)-stamp(a.date))
}
export const pairLabel=p=>[p.change,p.provider,p.model,day(p.prior)+' → '+day(p.date),p.prompt].join(' · ')
