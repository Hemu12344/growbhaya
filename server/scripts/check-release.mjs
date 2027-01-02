// Read-only release probe. No login, tokens, redirects, writes or checkout.
import {strict as assert} from 'node:assert'
import {pathToFileURL} from 'node:url'

function origin(value) {
  const url = URL.parse(value)
  assert.ok(url && url.protocol === 'https:' && url.origin === value, 'Use an exact HTTPS origin without a trailing slash')
  return url.origin
}

export async function checkRelease(frontend, backend, clientSHA, serverSHA, request = fetch, {paired=false}={}) {
  const site = origin(frontend)
  const api = origin(backend)
  for (const sha of [clientSHA, serverSHA]) assert.match(sha, /^[0-9a-f]{40}$/i, 'Expected a full commit SHA')
  const options = () => ({redirect:'error', signal:AbortSignal.timeout(15000), credentials:'omit'})
  for (const path of ['/', '/demo', '/login', '/pricing', '/onboarding', '/dashboard', '/owner']) {
    const response = await request(site + path, options())
    assert.equal(response.status, 200, 'Frontend unavailable at ' + path)
    const html = await response.text()
    if(paired){
      const targets=html.match(/<meta\s+name="growbhaya-preview-api"[^>]*>/gi)||[]
      assert.ok(targets.length===1&&targets[0].includes('content="'+api+'/api"'),'Preview API missing or mismatched at '+path)
    }
    assert.ok(html.includes('name="growbhaya-revision" content="' + clientSHA + '"'), 'Frontend revision missing or mismatched at ' + path)
  }
  for (const [path, status] of [['/health/live','alive'], ['/health/ready','ready'], ['/site',null]]) {
    const response = await request(api + '/api' + path, {...options(),headers:{Origin:site}})
    assert.equal(response.status, 200, 'Backend unavailable at ' + path)
    assert.equal(response.headers.get('access-control-allow-origin'), site, 'Origin unavailable at ' + path)
    const body = await response.json()
    if (status) {
      if(paired)assert.equal(body.pilotStaging,true,'Missing staging marker at '+path)
      assert.equal(body.status, status)
      assert.equal(body.revision, serverSHA, 'Backend revision missing or mismatched')
    } else assert.ok(body.plans?.trial && body.content, 'Public site data unavailable')
  }
  for (const [path,method,headers] of [
    ['/auth/login','POST',['content-type']],
    ['/auth/me','GET',['authorization','cache-control','pragma','content-type']],
  ]) {
    const preflight = await request(api + '/api'+path, {...options(),method:'OPTIONS',headers:{
      Origin:site, 'Access-Control-Request-Method':method, 'Access-Control-Request-Headers':headers.join(', '),
    }})
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers.get('access-control-allow-origin'),site)
    const grants = name => (preflight.headers.get('access-control-allow-'+name)||'')
      .toLowerCase().split(',').map(field=>field.trim())
    assert.ok(grants('methods').includes(method.toLowerCase()), 'Method unavailable at '+path)
    for (const name of headers) assert.ok(grants('headers').includes(name), 'Missing '+name+' at '+path)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [site, api, client, server] = process.argv.slice(2)
  await checkRelease(site, api, client, server)
  console.log('PASS: frontend routes, deployed revisions, API readiness, site data and login/session preflights')
}
