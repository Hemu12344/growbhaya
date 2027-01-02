// Run after the PR checks, outside those jobs. Never approve a deployment,
// change a check result, or call the production API from this probe.
import {workflowEvidence} from './release-workflows.mjs'
import {pathToFileURL} from 'node:url'
import {checkRelease} from './check-release.mjs'
import {apiTarget} from '../../client/src/apiTarget.mjs'

const repo='https://api.github.com/repos/Hemu12344/growbhaya'
const required=['checks','runtime-audit (server)','runtime-audit (client)','mobile-storefront','isolated-commerce']
const amplify='aws-amplify-gen-3'
const options=()=>({redirect:'error',credentials:'omit',signal:AbortSignal.timeout(15000)})
export function evaluateRuns(sha,runs){
  const blockers=[]
  const actions=runs.filter(r=>r.app?.slug==='github-actions')
  const previews=runs.filter(r=>r.app?.slug===amplify)
  if(runs.some(r=>r.head_sha!==sha))blockers.push('Unexpected check revision')
  for(const name of required)if(!actions.some(r=>r.name===name))blockers.push('Missing job '+name)
  if(actions.filter(r=>r.name==='checks').length!==2)blockers.push('Expected both push and pull request CI jobs')
  if(previews.length!==1)blockers.push('Expected one Amplify check, found '+previews.length)
  const checks=[...actions,...previews].map(r=>{
    const result=r.status==='completed'?r.conclusion:r.status
    if(r.status!=='completed'||r.conclusion!=='success')blockers.push(r.name+' #'+r.id+' '+result)
    return {id:r.id,app:r.app.slug,name:r.name,result}
  })
  return {checks,blockers}
}
export async function checkStage(origin,staging,sha,request){
  const health=await request(staging+'/api/health/ready',options())
  const body=health.status===200&&await health.json()
  if(body?.pilotStaging!==true||body.revision!==sha)throw Error('Staging safeguards or revision missing')
  for(const other of ['https://growbhaya.com','https://www.growbhaya.com','https://unlisted.invalid']){
    const test=await request(staging+'/api/auth/login',{...options(),method:'OPTIONS',headers:{
      Origin:other,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type',
    }})
    if(![200,204,403].includes(test.status)||test.headers.has('access-control-allow-origin'))
      throw Error('Staging origin isolation not established')
  }
  await checkRelease(origin,staging,sha,sha,request,{paired:true})
}
export async function pilotStatus(pr,sha,staging,request=fetch){
  if(!/^[1-9]\d{0,8}$/.test(String(pr))||!/^[a-f0-9]{40}$/.test(sha))throw Error('Expected a PR number and full commit SHA')
  async function github(path){
    const response=await request(repo+path,options())
    if(response.status!==200)throw Error('GitHub check unavailable ('+response.status+')')
    return response.json()
  }
  let initial
  async function verifyHead(){
    const pull=await github('/pulls/'+pr)
    if(!pull.head?.ref||pull.base?.ref!=='main'||!/^[a-f0-9]{40}$/.test(pull.base.sha)||
       pull.base.repo?.full_name!=='Hemu12344/growbhaya'||pull.state!=='open'||pull.head?.sha!==sha||pull.head.repo?.full_name!=='Hemu12344/growbhaya')
      throw Error('PR closed, foreign or head changed')
    if(initial&&(initial.base.sha!==pull.base.sha||initial.head.ref!==pull.head.ref))throw Error('PR source or base changed during probe')
    initial=pull
  }
  await verifyHead()
  const runs=[]
  let total
  for(let page=1;page<=10;page++){
    const result=await github('/commits/'+sha+'/check-runs?filter=all&per_page=100&page='+page)
    total??=result.total_count
    if(!Number.isInteger(total)||result.total_count!==total||!Array.isArray(result.check_runs))throw Error('Unstable GitHub evidence')
    runs.push(...result.check_runs)
    if(runs.length>=total||!result.check_runs.length)break
  }
  if(new Set(runs.map(r=>r.id)).size!==total||runs.length!==total)throw Error('Incomplete GitHub evidence')
  const {checks,blockers}=evaluateRuns(sha,runs)
  const workflows=await workflowEvidence(pr,initial.head,runs,github)
  blockers.push(...workflows.blockers)
  const preview=runs.find(r=>r.app?.slug===amplify&&r.conclusion==='success')?.details_url
  const expected=new RegExp('^https://pr-'+pr+'-[a-z0-9]+--growbhaya-b9nwrd[.]amplify[.]app/?$')
  const origin=expected.test(preview)?new URL(preview).origin:null
  let paired=false
  if(!origin)blockers.push('Verified preview URL unavailable')
  if(!staging)blockers.push('Isolated Render staging origin required')
  if(!blockers.length){
    const page=await request(origin+'/',options())
    const html=page.status===200?await page.text():''
    const correct=html.includes('name="growbhaya-revision" content="'+sha+'"')
    if(!correct)blockers.push('Preview has a different revision or is unavailable')
    const endpoint=staging&&apiTarget(new URL(origin).hostname,null,staging+'/api',true)
    if(!endpoint||!html.includes('name="growbhaya-preview-api" content="'+endpoint+'"'))
      blockers.push('Isolated Render API missing or not paired in this build')
    else if(correct){
      try{await checkStage(origin,staging,sha,request);paired=true}
      catch(error){blockers.push('Paired probe failed · '+error.message.slice(0,150))}
    }
  }
  await verifyHead()
  return {pr,sha,base:initial.base.sha,origin,paired,checks,workflows:workflows.evidence,blockers,passed:paired&&!blockers.length}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const [pr,sha,staging]=process.argv.slice(2)
    const result=await pilotStatus(pr,sha,staging)
    console.log(JSON.stringify(result,null,2))
    if(!result.passed)process.exitCode=1
  }catch(error){
    console.error('Unable to establish release evidence · '+error.message)
    process.exitCode=2
  }
}
