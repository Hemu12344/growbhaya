import test from 'node:test'
import assert from 'node:assert/strict'
import {pilotStatus} from '../scripts/pilot-status.mjs'
const sha='a'.repeat(40)
const preview='https://pr-33-sample--growbhaya-b9nwrd.amplify.app'
const stage='https://pilot-staging.onrender.com'
const repo={full_name:'Hemu12344/growbhaya'}
const ref='feature/fixture'
const runsById=[
  ['grovaya.yml','pull_request'],['release-dependency-audit.yml','pull_request'],
  ['launch-readiness.yml','pull_request'],['grovaya.yml','push'],
].map(([file,event],i)=>({id:i+1,path:'.github/workflows/'+file,event,head_sha:sha,head_branch:ref,repository:repo,
  head_repository:repo,check_suite_id:101+i,status:'completed',conclusion:'success',pull_requests:[{number:33}]}))
const jobs=['checks','runtime-audit (server)','runtime-audit (client)','isolated-commerce','mobile-storefront','preview','checks']
const green=jobs.map((name,i)=>{
  const id=i+10,run=[1,2,2,3,3,0,4][i]
  return {name,id,head_sha:sha,check_suite:{id:100+run},status:'completed',conclusion:'success',
    details_url:run?'https://github.com/Hemu12344/growbhaya/actions/runs/'+run+'/job/'+id:preview,
    app:{slug:run?'github-actions':'aws-amplify-gen-3'}}
})
function fixture({runs=green,url=stage,change=false,baseChange=false,pilotStaging=true,permissive=false,
    workflow={},wrongPage,seen=[]}={}){
  let reads=0
  return async(path,opts)=>{
    seen.push(path)
    assert.equal(opts.redirect,'error')
    assert.equal(opts.credentials,'omit')
    if(path.endsWith('/pulls/33')){
      reads++
      return Response.json({state:'open',head:{ref,sha:change&&reads>1?'b'.repeat(40):sha,repo},
        base:{ref:'main',sha:baseChange&&reads>1?'c'.repeat(40):'d'.repeat(40),repo}})
    }
    if(path.includes('/actions/runs/')){
      const id=Number(path.split('/').at(-1))
      return Response.json({...runsById[id-1],...workflow[id]})
    }
    if(path.includes('/check-runs?filter=all')){
      const page=Number(new URL(path).searchParams.get('page'))
      return Response.json({total_count:runs.length,check_runs:runs.slice((page-1)*6,page*6)})
    }
    if(path.startsWith(preview+'/'))return new Response('<meta name="growbhaya-revision" content="'+sha+'"><meta name="growbhaya-preview-api" content="'+(path===preview+wrongPage?stage+'-other':url)+'/api">')
    assert.ok(path.startsWith(stage+'/api/'))
    const headers={'access-control-allow-origin':preview}
    if(opts.method==='OPTIONS'&&opts.headers.Origin!==preview&&!permissive)return new Response(null,{status:204})
    if(opts.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,
      'access-control-allow-methods':'GET,POST','access-control-allow-headers':'content-type,authorization,pragma,cache-control'}})
    return Response.json(path.endsWith('/site')?{content:{},plans:{trial:{}}}:
      {revision:sha,pilotStaging,status:path.endsWith('/live')?'alive':'ready'},{headers})
  }
}
test('paired preview, all six jobs and one successful Amplify run pass',async()=>{
  assert.equal((await pilotStatus(33,sha,stage,fixture())).passed,true)
})
test('another Amplify run on a later page cannot be masked by a successful preview',async()=>{
  for(const status of ['completed','in_progress']){
    const runs=[...green,{...green[5],id:99,status}]
    const result=await pilotStatus(33,sha,stage,fixture({runs}))
    assert.equal(result.passed,false)
    assert.ok(result.blockers.some(b=>b.includes('found 2')))
  }
})
test('reject a missing job, wrong revision, stale head or a foreign preview',async()=>{
  for(const runs of [green.slice(1),[...green,{...green[0],id:77,head_sha:'incorrect'}],
    [...green.slice(0,5),{...green[5],details_url:preview+'.example.com'},green[6]]])
    assert.equal((await pilotStatus(33,sha,stage,fixture({runs}))).passed,false)
  await assert.rejects(pilotStatus(33,sha,stage,fixture({change:true})),/head changed/)
})
test('unpaired and production targets cannot pass or receive a request',async()=>{
  for(const url of ['https://ranker-ai-backend.onrender.com',undefined,'https://unrelated.example.org',stage+'/']){
    const result=await pilotStatus(33,sha,url,fixture({url}))
    assert.equal(result.paired,false)
    assert.equal(result.passed,false)
  }
  assert.equal((await pilotStatus(33,sha,stage,fixture({url:'https://wrong.onrender.com'}))).paired,false)
})

test('refuse services without staging safeguards or with production origin access',async()=>{
  for(const config of [{pilotStaging:false},{permissive:true}]){
    const result=await pilotStatus(33,sha,stage,fixture(config))
    assert.equal(result.passed,false)
    assert.equal(result.paired,false)
  }
})
test('push cannot replace pull request CI and workflow evidence must match the job and repository',async()=>{
  for(const config of [
    {runs:green.slice(0,6)},
    {workflow:{1:{event:'push'}}},
    {workflow:{1:{pull_requests:[{number:77}]}}},
    {workflow:{2:{head_sha:'b'.repeat(40)}}},
    {workflow:{2:{path:'.github/workflows/renamed.yml'}}},
    {workflow:{3:{head_repository:{full_name:'another/owner'}}}},
    {workflow:{3:{check_suite_id:999}}},
    {workflow:{3:{conclusion:'failure'}}},
    {workflow:{4:{head_branch:'main'}}},
    {runs:[{...green[0],details_url:'https://invalid.example/run/7'},...green.slice(1)]},
  ]){
    const seen=[]
    const result=await pilotStatus(33,sha,stage,fixture({...config,seen}))
    assert.equal(result.passed,false)
    assert.ok(seen.every(u=>u.startsWith('https://api.github.com/')))
  }
})
test('refuse a changing PR base or a partial frontend rollout with a stale API tag',async()=>{
  await assert.rejects(pilotStatus(33,sha,stage,fixture({baseChange:true})),/base changed/)
  for(const wrongPage of ['/login','/owner','/dashboard']){
    const result=await pilotStatus(33,sha,stage,fixture({wrongPage}))
    assert.equal(result.passed,false)
    assert.match(result.blockers.join(' '),/Preview API.*mismatched/)
  }
})
