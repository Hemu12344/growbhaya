// Never average percentages across differently sized locations, or turn missing
// observations into a 0% score. The report itself remains one property only.
export function portfolioRows(items,city='',filter='all'){
  const cities=[...new Set(items.map(({snapshot})=>snapshot.city))].sort((a,b)=>a.localeCompare(b))
  const delta=row=>row.snapshot.leads.current-row.snapshot.leads.previous
  const rows=items.filter(row=>(!city||row.snapshot.city===city)&&(
    filter==='all'||(filter==='assigned'&&row.assigned)||(filter==='falling'&&delta(row)<0)||(filter==='pending'&&!row.ready)||
    (filter==='missing'&&!row.snapshot.visibility)
  )).sort((a,b)=>delta(a)-delta(b)||b.snapshot.openActions-a.snapshot.openActions||
    a.snapshot.name.localeCompare(b.snapshot.name))
  const totals={current:0,previous:0,won:0,answers:0,hits:0,covered:0,pending:0}
  for(const {snapshot:{leads,visibility},ready} of rows){
    for(const key of ['current','previous','won'])totals[key]+=leads[key]
    if(!ready)totals.pending++
    if(!visibility)continue
    totals.covered++
    totals.answers+=visibility.answers
    totals.hits+=visibility.hits
  }
  return {cities,rows,totals}
}
export const deltaText=n=>n>0?'+'+n:String(n)

export const providerLabel=id=>({gemini:'Gemini',openai:'OpenAI',claude:'Claude',perplexity:'Perplexity'})[id]
