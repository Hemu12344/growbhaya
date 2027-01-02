// Read only the caller's injected server config. Never load credentials into the browser.
import {modelSetup} from '../src/services/modelRouting.js'
for(const scope of ['setup','canvas','workflow','store','site','website','growth'])
 for(const {provider,missing,plans} of modelSetup(scope))
  console.log(scope,provider,'·',missing.length?'missing '+missing.join(', '):'configured for review','· budgeted plans',plans.join(', ')||'none')
console.log('Configuration only. No account, model access, funding or response quality was verified.')
