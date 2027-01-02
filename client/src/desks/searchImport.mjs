// Parse locally. Send only reviewed rows, never the source file.
function csv(raw){
 if(!raw||raw.length>2_000_000)throw Error('size')
 raw=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const delim=raw.split('\n',1)[0].includes('\t')?'\t':','
 const rows=[]
 let line=[],value='',quote=false,closed=false
 for(let i=0;i<=raw.length;i++){
  const ch=raw[i]??'\n'
  if(quote){
   if(ch!=='"')value+=ch
   else if(raw[i+1]==='"'){value+='"';i++}
   else{quote=false;closed=true}
  }else if(ch===delim||ch==='\n'){
   line.push(value.trim());value='';closed=false
   if(ch==='\n'){
    if(line.some(Boolean))rows.push(line)
    line=[]
   }
  }else if(ch==='"'&&!value&&!closed)quote=true
  else if(closed||ch==='"')throw Error('quotes')
  else value+=ch
  if(line.length>32||rows.length>2500||value.length>2000)throw Error('size')
 }
 if(quote||rows.length<2)throw Error('empty')
 return rows
}
const number=s=>{
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))throw Error('metric')
 return Number(s.replaceAll(',',''))
}
function table(raw,query){
 const [columns,...rows]=csv(raw)
 const names=columns.map(n=>n.toLowerCase())
 const col=labels=>{
  const matches=names.map((n,i)=>labels.includes(n)?i:-1).filter(i=>i>=0)
  if(matches.length!==1)throw Error('columns')
  return matches[0]
 }
 const label=col(query?['top queries','query','queries']:['date'])
 const clicksAt=col(['clicks','total clicks']),seenAt=col(['impressions','total impressions']),pos=col(['position','average position'])
 return rows.map(values=>{
  if(values.length!==columns.length)throw Error('columns')
  const clicks=number(values[clicksAt]),impressions=number(values[seenAt])
  const position=impressions?number(values[pos]):null
  if(!Number.isSafeInteger(clicks)||!Number.isSafeInteger(impressions)||clicks>impressions||impressions>1e12||
    (impressions&&(position<1||position>1e5)))throw Error('metric')
  return {[query?'term':'date']:values[label],clicks,impressions,position}
 })
}
const safe=s=>s.length>=2&&s.length<=100&&!/(?:^[=+\-]|[<>@\p{Cc}\p{Cf}]|https?:|www\.|(?:\p{N}[.() -]*){6}|\b(?:otp|password|aadhaar|pan number|api key|secret)\b)/iu.test(s)
export function prepareImport(chart,terms,days){
 const rows=table(chart,false)
 const dates=new Set()
 for(const {date} of rows){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'2000-01-01'||!Number.isFinite(Date.parse(date))||
   new Date(date).toISOString().slice(0,10)!==date||dates.has(date))throw Error('date')
  dates.add(date)
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date))
 const end=rows.at(-1).date
 const first=Date.parse(end)-(2*days-1)*86400000
 const queries=[],seen=new Set()
 const candidates=terms?table(terms,true):[]
 for(const q of candidates.sort((a,b)=>b.impressions-a.impressions)){
  const key=q.term.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')
  if(queries.length===20)break
  if(!safe(q.term)||!q.impressions||seen.has(key))continue
  seen.add(key);queries.push(q)
 }
 return {data:{dates:rows.filter(r=>Date.parse(r.date)>=first),end,days,queries},skipped:candidates.length-queries.length}
}
