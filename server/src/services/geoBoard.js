import {analyzeCompetitors} from './ai/analyzers/competitor.analyzer.js'
const norm = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
function host(url) {
  try {
    const u = new URL(url)
    if (/^https?:$/.test(u.protocol) && !u.username && !u.password)
      return u.hostname.replace(/^www\./,'')
  } catch { return null }
}
function shopPath(url) {
  if (host(url)!=='growbhaya.com') return null
  const path=new URL(url).pathname
  return path.match(/^\/p\/([a-z0-9-]+)(?:\/|$)/)?.[1] || null
}
export function geoBoard(scans,business,approved,deep,collector,rematch=false) {
  const own = new Set([business.name,...(business.aliases || [])].map(norm).filter(Boolean))
  const rivals = new Map(approved.map(c=>[norm(c.name),c.name]).filter(([key])=>key && !own.has(key)))
  const candidates=rematch?[...rivals.values()].map(name=>({name})):[]
  const site = host(business.website)
  const shop = shopPath(business.website)
  const rows = [], providers = new Map()
  const excluded = {invalid:0,branded:0,uncertain:0}
  for (const scan of scans) for (const r of scan.results || []) {
    const prompt = norm(r.prompt)
    if (!['openai','gemini', 'claude', 'perplexity'].includes(r.provider) || r.status!=='completed' || !r.rawResponse?.trim() || !prompt) {
      excluded.invalid++; continue
    }
    if ([...own].some(name=>(' '+prompt+' ').includes(' '+name+' '))) {
      excluded.branded++; continue
    }
    const status = r.geoAnalysis?.mentionStatus
    if (!['mentioned','not_mentioned'].includes(status)) { excluded.uncertain++; continue }
    const hit = status==='mentioned'
    const bucket = providers.get(r.provider) || {provider:r.provider,total:0,hits:0}
    bucket.total++
    if (hit) bucket.hits++
    providers.set(r.provider,bucket)
    if (!deep) continue
    // Use today's approved list on *both* samples. Approval alone must never create a trend.
    if(rematch&&!['search_grounded','ai_generated'].includes(r.evidenceType))continue
    const matches=rematch?analyzeCompetitors(business,r.rawResponse,candidates).competitorDetails:r.competitorDetails
    const names = (matches || []).filter(c=>c.verified===true)
      .map(c=>rivals.get(norm(c.name))).filter(Boolean)
    const sources=r.evidenceType==='search_grounded'&&Array.isArray(r.sources)?r.sources:[]
    const domains = [...new Set(sources
      .map(s=>host(s?.url)).filter(Boolean))]
    rows.push({scan:scan._id,date:scan.completedAt || scan.createdAt,provider:r.provider,
      evidence:r.evidenceType==='search_grounded'?'grounded':'other',
      citationChecked:Boolean((site==='growbhaya.com'?shop:site)&&domains.length),
      model:r.model,prompt:r.prompt,hit,names:[...new Set(names)],domains,
      cited:site==='growbhaya.com'
        ? Boolean(shop && sources.some(s=>shopPath(s?.url)===shop))
        : !!site && domains.some(d=>d===site || d.endsWith('.'+site))})
    collector?.collect(scan,r,rows.at(-1))
  }
  return {...(rematch?{candidates}:{}),scans:scans.length,excluded,providers:[...providers.values()],deep,rows,approved:rivals.size}
}
