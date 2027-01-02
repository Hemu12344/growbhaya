import {labels,chosenModel} from './modelChoice.mjs'
export function ModelChoice({options,selected,choose,disabled}){
 if(!options?.length)return null
 return <label>AI provider
  <select disabled={disabled} value={chosenModel(options,selected).provider} onChange={e=>choose(e.target.value)}>
   {options.map(x=><option value={x.provider} key={x.version}>{labels[x.provider]}</option>)}
  </select>
 </label>
}
