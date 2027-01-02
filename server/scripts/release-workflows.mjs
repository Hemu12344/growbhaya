// A push and a pull request have identically named "checks" jobs.
// Link each job to its own workflow run before crediting either event.
const required=[
  ['grovaya.yml','push',['checks']],
  ['grovaya.yml','pull_request',['checks']],
  ['launch-readiness.yml','pull_request',['isolated-commerce','mobile-storefront']],
  ['release-dependency-audit.yml','pull_request',['runtime-audit (server)','runtime-audit (client)']],
]
const jobs=new Set(required.flatMap(([, ,names])=>names))
const repository='Hemu12344/growbhaya'

export async function workflowEvidence(pr,head,runs,github){
  const blockers=[],groups=new Map(),evidence=[]
  for(const job of runs){
    if(job.app?.slug!=='github-actions'||!jobs.has(job.name))continue
    const match=/^https:\/\/github\.com\/Hemu12344\/growbhaya\/actions\/runs\/([1-9]\d*)\/job\/([1-9]\d*)$/.exec(job.details_url)
    if(!match||match[2]!==String(job.id)||!Number.isSafeInteger(job.check_suite?.id)){
      blockers.push('Missing trusted workflow reference for job '+job.id)
      continue
    }
    if(!groups.has(match[1]))groups.set(match[1],[])
    groups.get(match[1]).push(job)
  }
  // Bound unauthenticated API reads. Ambiguous reruns still require review.
  if(groups.size>12)return {evidence,blockers:['Too many workflow runs to verify']}
  for(const [id,checks] of groups){
    const run=await github('/actions/runs/'+id)
    const spec=required.find(([file,event])=>run.path==='.github/workflows/'+file&&run.event===event)
    const reviewed=run.event==='push'||run.pull_requests?.some(p=>p.number===Number(pr))
    if(String(run.id)!==id||run.head_sha!==head.sha||run.head_branch!==head.ref||
       run.repository?.full_name!==repository||run.head_repository?.full_name!==repository||
       !reviewed||!spec||run.status!=='completed'||run.conclusion!=='success'||
       checks.some(c=>c.check_suite.id!==run.check_suite_id||c.head_sha!==head.sha||!spec[2].includes(c.name))||
       spec[2].some(name=>checks.filter(c=>c.name===name).length!==1)){
      blockers.push('Unverified or incomplete workflow run '+id)
      continue
    }
    evidence.push({id:run.id,workflow:spec[0],event:run.event,suite:run.check_suite_id})
  }
  for(const [file,event] of required){
    if(evidence.filter(r=>r.workflow===file&&r.event===event).length!==1)
      blockers.push('Expected one successful '+file+' '+event+' run')
  }
  if(new Set(evidence.map(w=>w.suite)).size!==evidence.length)blockers.push('Duplicate check suite')
  return {evidence,blockers}
}
