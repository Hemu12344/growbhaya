import LayoutBuild from '../v2/LayoutBuild'
import LayoutChoices from '../v2/LayoutChoices'
import {labels as modelLabels} from '../v2/modelChoice.mjs'
import {useRef,useState} from 'react'
import {Mic,PenLine,Sparkles,Undo2} from 'lucide-react'
import api from '../src/services/api'
import {sameSession} from '../sessionPolicy.mjs'
import {labels} from './copy.mjs'
import {disclosedFacts,safeInstruction,suggestions} from './copyReview.mjs'
import useDictation from './useDictation'
import './copyReview.css'

const words={
 create:['Design with AI','AI से डिज़ाइन बनवाएँ','AI se design banwayein'],
 explore:['Describe your idea (optional)','अपनी पसंद बताएँ (ज़रूरी नहीं)','Apni pasand batayein (optional)'],
 layout:['Choose a layout and tick only the words you want to use.','एक लेआउट चुनें। सिर्फ़ पसंद आए शब्दों पर निशान लगाएँ।','Layout chunein. Sirf pasand ka text tick karein.'],
 discard:['Discard suggestions','सुझाव हटाएँ','Sujhaav hatayein'],
 title:['Write with AI','AI से लिखवाएँ','AI se likhwayein'],
 instruction:['How should it sound? (optional)','कैसा लिखें? (ज़रूरी नहीं)','Kaisa likhein? (optional)'],
 example:['Friendly, short sentences','आसान भाषा, छोटे वाक्य','Simple aur friendly'],
 disclose:['Share only these details, your note, language and style with','सिर्फ़ ये जानकारी, आपका सुझाव, भाषा और डिज़ाइन भेजें','Sirf ye details, aapka note, language aur design bhejein'],
 cost:['1 credit for a draft, even if you skip the changes.','एक ड्राफ़्ट का 1 क्रेडिट, बदलाव न चुनें तब भी।','Draft ka 1 credit lagega, chahe badlaav na chunein.'],
 review:['Choose what to keep','जो पसंद हो, चुनें','Jo pasand hai chunein'],
 check:['Check every detail. Only ticked changes go into your preview.','हर बात जाँचें। जो चुनेंगे वही झलक में दिखेगा।','Har baat check karein. Sirf tick kiya hua preview mein aayega.'],
 before:['Now','अभी','Abhi'],after:['Suggested','सुझाव','AI ka sujhaav'],
 headline:['Heading','शीर्षक','Heading'],tagline:['Introduction','परिचय','Pehchaan'],
 cta:['Contact button','संपर्क का बटन','Contact button'],aboutTitle:['About heading','हमारे बारे में शीर्षक','About heading'],
 about:['Our story','हमारी कहानी','Hamari kahani'],services:['Service','सेवा','Service'],faq:['Question','सवाल','Sawaal'],
 apply:['Show in preview','झलक में देखें','Preview dekhein'],skip:['Keep original','पहले जैसा रखें','Pehle jaisa rakhein'],
 none:['No new text to review.','कोई नया सुझाव नहीं मिला।','Koi naya sujhaav nahi mila.'],
 applied:['In preview only. Review before saving.','सिर्फ़ झलक बदली है। सेव करने से पहले जाँचें।','Sirf preview badla hai. Save se pehle check karein.'],
 retry:['Check the details and try again later.','जानकारी जाँचकर फिर कोशिश करें।','Details check karke phir try karein.'],
}
export default function CopyReview({b,p,language,advanced,session,provider,choice,locked,lock,credits,refresh,apply,undo,undoable=false,fresh=false}){
 const common=labels(language)
 const t=key=>words[key][language==='hi'?1:language==='hinglish'?2:0]
 const [note,write]=useState('')
 const [warning,warn]=useState('')
 const [proposals,show]=useState([])
 const [designs,offer]=useState(null),[layout,pick]=useState(null)
 const [selected,choose]=useState([])
 const [loading,wait]=useState(false)
 const panel=useRef(null)
 const {listening,speak}=useDictation({language,session,t:common,write,warn})
 const facts=disclosedFacts(b)
 const instruction=note.trim()
 const valid=safeInstruction(instruction)
 const current=()=>panel.current&&sameSession(session,localStorage.getItem('rankai_token'))
 const model=modelLabels[provider]
 const sharing=t('disclose')+' '+model
 const summary=facts&&Object.values(facts).join(' · ')
 function close(){show([]);offer(null);pick(null);choose([]);warn('')}
 async function request(){
  if(!current()||locked||loading||listening||!credits?.remaining||!valid||!facts)return
  const style=fresh?'Explore':p.website.design
  const lang=({hi:'Hindi',hinglish:'Hinglish'})[language]||'English'
  if(!confirm([sharing+'?',summary,instruction,lang+' · '+style,t('cost')].filter(Boolean).join('\n')))return
  lock(true);wait(true);warn('')
  try{
   const response=await api.post('/growth/'+b._id+'/website-draft',{
    ...(choice?{approval:{...choice,consent:true}}:{}),
    language:lang,style,requirements:instruction,review:{provider,consent:true,facts}
   },{expectedSession:session,timeout:35000})
   const draft=response.data.data
   if(!current())return
   if(draft.provider!==provider||(fresh&&!draft.layouts?.length))throw Error('Writer changed')
   const rows=suggestions(p,draft,advanced)
   offer(draft.layouts);pick(null);show(rows)
   if(!rows.length&&!draft.layouts?.length)warn(t('none'))
  }catch(error){
   if(current())warn(error.response?.status===409?t('retry'):common.unavailableCopy)
  }finally{
   try{await refresh()}finally{wait(false);lock(false)}
  }
 }
 if(undo)return <div className="gb-writer"><p role="status">{t('applied')}</p>
   <button type="button" disabled={locked} onClick={undo}><Undo2 size={16}/>{common.skipCopy}</button></div>
 if(!provider)return null
 return <details className="gb-writer" ref={panel} open={fresh||undefined}>
  <summary><PenLine size={18}/>{t(fresh?'create':'title')}<span>{model}</span></summary>
  <div className="gb-writing">
   {loading&&<LayoutBuild {...{language}} name={b.name} work={b.localOffer} items={p.catalogue} store={['manual','online'].includes(p.website?.commerce?.mode)}/>}
   {proposals.length||designs?.length?<><h3 tabIndex={-1} role="status">{t('review')}</h3><p>{t(fresh?'layout':'check')}</p>
    {proposals.map(({field,before,after,name},index)=><label key={index} className="gb-suggestion">
      <input type="checkbox" checked={selected.includes(index)} disabled={locked}
        onChange={e=>choose(e.target.checked?[...selected,index]:selected.filter(i=>i!==index))}/>
      <span><b>{t(field)}{name&&' · '+name}</b>
        {before&&<span><small>{t('before')}</small>{before}</span>}
        <strong><small>{t('after')}</small>{after}</strong>
      </span></label>)}
    <LayoutChoices fresh={fresh} layouts={designs} selected={layout} pick={pick} language={language} headline={p.website.headline||p.name} disabled={locked}/>
    <div className="gb-decide">
      <button className="gb-apply" type="button" disabled={locked||(!layout&&(fresh||!selected.length))} onClick={()=>{
       if(!current())return warn(common.expired)
       apply(proposals.filter((_,i)=>selected.includes(i)),layout)
       if(!undoable)close()
      }}>{t('apply')}{selected.length?' · '+selected.length:''}</button>
      <button type="button" disabled={locked} onClick={close}>{t(fresh?'discard':'skip')}</button>
    </div>
   </>:!facts?<p>{common.sensitive}</p>:<>
    <label>{t(fresh?'explore':'instruction')}<input type="text" placeholder={fresh?'':t('example')} maxLength={180} value={note} disabled={locked||listening}
      onChange={e=>{warn('');write(e.target.value)}}/></label>
    <button type="button" onClick={speak} disabled={locked} aria-pressed={listening}><Mic size={16}/>{listening?common.listening:common.speak}</button>
    <div className="gb-share"><p>{sharing}</p><b>{summary}</b><p>{t('cost')}</p></div>
    {!valid&&<p role="alert">{common.sensitive}</p>}
    <button className="gb-apply" type="button" onClick={request} disabled={locked||loading||listening||!credits?.remaining||!valid}>
     <Sparkles size={16}/>{loading?common.loading:fresh?t('create'):common.makeCopy}</button>
    {!credits?.remaining&&<p>{common.unavailableCopy}</p>}
   </>}
   {warning&&<p role="alert">{warning}</p>}
  </div>
 </details>
}
