import {useId,useState} from 'react'
import {callingCodes,countries,countryOrIndia,countryFlag,digitsOnly,joinPhone,splitPhone} from './phoneNumber.mjs'
import './phoneField.css'

// Supports controlled dashboard fields and native FormData public forms.
export default function PhoneField({label,value,onChange,name,required=false,defaultCountry='IN',language}){
 const hindi=language==='hi',mixed=language==='hinglish'
 const dial=hindi?'देश का कोड':mixed?'Desh ka code':'Country calling code'
 const number=hindi?'मोबाइल नंबर':mixed?'Mobile number':null
 const id=useId(), [local,setLocal]=useState(''),[chosen,choose]=useState(()=>countryOrIndia(defaultCountry)),[error,setError]=useState('')
 const controlled=value!==undefined
 const current=controlled?value:local
 const {country,national}=splitPhone(current,chosen)||{country:chosen,national:digitsOnly(current)}
 const code=callingCodes[country]
 function update(nextCountry,nextNational){
  choose(nextCountry);setError('')
  const full=joinPhone(nextCountry,nextNational)
  if(!controlled)setLocal(full)
  onChange?.(full)
 }
 function edit(raw){
  if(/^\s*(?:\+|00)/.test(raw)){
   const parsed=splitPhone(raw,country)
   if(!parsed){setError(hindi?'देश चुनें या सही कोड डालें।':mixed?'Desh chunein ya sahi code daalein.':'Choose a country or enter a valid international calling code.');return}
   update(parsed.country,parsed.national);return
  }
  update(country,raw)
 }
 const min=Math.max(1,7-code.length),max=15-code.length
 return <div className="gb-phone-field">
  <label htmlFor={id}>{label}</label>
  <div className="gb-phone-controls">
   <select aria-label={dial} title={number?dial:"Select country calling code"} autoComplete="tel-country-code" value={country} onChange={e=>update(e.target.value,national)}>
    {countries.map(c=><option value={c.iso} key={c.iso}>{countryFlag(c.iso)} +{c.code} · {c.iso} — {c.name}</option>)}
   </select>
   <input id={id} type="tel" inputMode="tel" autoComplete="tel-national" placeholder={number||(country==='IN'?'Mobile number':'Phone number')} value={national} required={required} pattern={`[0-9]{${min},${max}}`} title={hindi?'देश के कोड के बिना फ़ोन नंबर डालें।':mixed?'Country code ke bina number daalein.':"Enter your phone number without the country code."} aria-describedby={error?id+'-error':undefined} onChange={e=>edit(e.target.value)} onPaste={e=>{const pasted=e.clipboardData.getData('text');if(/^\s*(?:\+|00)/.test(pasted)){e.preventDefault();edit(pasted)}}}/>
   {name&&<input type="hidden" name={name} value={joinPhone(country,national)}/>}
  </div>
  {error&&<small id={id+'-error'} role="alert">{error}</small>}
 </div>
}
