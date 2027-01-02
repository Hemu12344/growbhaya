import SectionBook from './SectionBook'
import {contrast,changes} from './composition.mjs'
import {useState,useRef,useEffect} from 'react'
import {Undo2,Redo2,X,Monitor,Smartphone,Tablet,Move,Scaling,ArrowUp,ArrowDown} from 'lucide-react'
import api from '../src/services/api'
import {CoverStage,Brand} from './CoverStage'
import {ModelChoice} from './ModelChoice'
import {chosenModel,setupApproval} from './modelChoice.mjs'
import {words} from './paths.mjs'
import {screens,newLayer,adjust,validCover} from './cover.mjs'
import './coverStudio.css'

export default function CoverStudio(props){
 const [open,set]=useState(false)
 const site=props.profile.website
 if(!props.access||!site?.enabled||site.collection)return null
 return <>
  <button type="button" className="gc-open" disabled={props.disabled} onClick={()=>set(true)}>{words(props.language,['Design cover & logo','कवर और लोगो बनाएँ','Cover aur logo banayein'])}</button>
  {!props.catalogue&&props.access.sections>0&&<SectionBook {...props} LayerEditor={Editor}/>}
  {open&&<Editor {...props} close={()=>set(false)}/>}
 </>
}

const devices=[Smartphone,Tablet,Monitor]
const choices=['title','copy','action','mark','photo']
const labels=[['Heading','शीर्षक','Heading'],['Text','विवरण','Text'],['Button','बटन','Button'],['Logo','लोगो','Logo'],['Photo','फोटो','Photo']]
function Editor({section,profile,access,session,business,language,apply,close}){
 const t=(...row)=>words(language,row)
 const site=profile.website
 const dialog=useRef(),drag=useRef(),logo=useRef()
 const [device,view]=useState('phone')
 const [design,set]=useState(()=>site.canvas||{paper:'#fcfaf4',accent:'#1f493d',symbol:'orbit',font:'serif',layers:[]})
 const [past,back]=useState([]),[future,next]=useState([])
 const [selected,select]=useState(0),[review,preview]=useState(false)
 const [provider,choose]=useState(''),[instruction,write]=useState(''),[busy,wait]=useState(false),[notice,say]=useState('')
 const [proposal,propose]=useState(null),[original,compare]=useState(false)
 const [purpose,choosePurpose]=useState('intro')
 const [snap,toggle]=useState(false)
 const [clips,flag]=useState([])
 const {layers}=design
 const node=layers[selected]
 useEffect(()=>{const d=dialog.current;d.showModal();return ()=>d.close()},[])
 useEffect(()=>{
  if(!review)return
  const sheets=dialog.current.querySelectorAll('.gc-probe')
  const check=()=>flag([...sheets].flatMap((sheet,i)=>[...sheet.querySelectorAll('.gc-node')].flatMap((node,k)=>{
   const text=node.firstElementChild
   if(!text||node.classList.contains('gc-photo')||node.classList.contains('gc-mark'))return []
   return text.scrollHeight>node.clientHeight+1||text.scrollWidth>node.clientWidth+1?[screens[i]+' · '+(k+1)]:[]
  })))
  const frame=requestAnimationFrame(check)
  const observer=new ResizeObserver(check)
  sheets.forEach(s=>observer.observe(s))
  return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
 },[review])
 function commit(patch,original=design){
  back(v=>[...v.slice(-29),original]);next([]);set({...design,...patch});say('')
 }
 const change=(patch)=>commit({layers:layers.map((x,i)=>i===selected?{...x,...patch}:x)})
 function shift(delta){
  const copy=[...layers]
  copy.splice(selected,1)
  if(delta)copy.splice(selected+delta,0,node)
  commit({layers:copy});select(delta?selected+delta:0)
 }
 function stage(index){
  return {'data-active':index===selected,onPointerDown:e=>{
   if(!e.isPrimary||e.button!==0)return
   const el=e.currentTarget
   const rect=el.getBoundingClientRect()
   const {width,height}=el.parentNode.getBoundingClientRect()
   drag.current={index,width,height,design,x:e.clientX,y:e.clientY,resize:index===selected&&e.clientX>rect.right-26&&e.clientY>rect.bottom-26}
   select(index);el.setPointerCapture(e.pointerId)
  },onPointerMove:e=>{
   const a=drag.current
   if(!a||a.index!==index||!e.isPrimary)return
   const start=a.design.layers[index][device]
   const delta=(px,w,origin)=>snap?Math.round((origin+px*100/w)/5)*5-origin:px*100/w
   const position=adjust(start,delta(e.clientX-a.x,a.width,start[a.resize?2:0]),delta(e.clientY-a.y,a.height,start[a.resize?3:1]),a.resize)
   set({...a.design,layers:a.design.layers.map((l,i)=>index===i?{...l,[device]:position}:l)})
  },onLostPointerCapture:()=>{
   if(drag.current?.index===index&&drag.current.design!==design)commit({},drag.current.design)
   drag.current=null
  }}
 }
 function download(){
  const link=document.createElement('a')
  const svg=new XMLSerializer().serializeToString(logo.current.firstChild)
  link.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
  link.download='brand.svg';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 }
 async function generate(revise=false){
  const target=['manual','online'].includes(site.commerce?.mode)?'store':'site'
  const consent=setupApproval(chosenModel(access.options,provider),language,[instruction,target,language,...(section?[purpose]:[]),
   ...(revise?[t('Current layout, colours and these words','मौजूदा डिज़ाइन, रंग और ये शब्द','Current layout, colours aur ye words'),...layers.map(n=>n.text)]:[])])
  if(!consent?.approval)return
  wait(true);say('')
  try{
   const r=await api.post('/presence/manage/'+business+'/cover-design',{instruction,target,language,...(section?{purpose}:{}),...(revise?{previous:design}:{}),...consent},{expectedSession:session})
   propose(r.data.design);compare(false);dialog.current.scrollTop=0
  }catch{say(t('No design was applied. Check your brief, plan and credits.','डिज़ाइन नहीं बदला। विवरण और क्रेडिट जाँचें।','Design nahi badla. Brief aur credits check karein.'))}
  finally{wait(false)}
 }
 function finish(clear=false){
  const website={...site,canvas:design}
  if(clear)delete website.canvas
  apply({...profile,website});close()
 }
 const ready=validCover(design,profile.photos)&&layers.length<=access.limit
 const faint=layers.some(n=>n.kind!=='photo'&&contrast(n.color,['action','mark'].includes(n.kind)?design.accent:design.paper)<(n.size>=6?3:4.5))
 const exit=()=>{if(proposal){propose(null);return}if(!past.length||window.confirm(t('Discard your edits?','बदलाव हटाएँ?','Changes hata dein?')))close()}
 const label=k=>words(language,labels[choices.indexOf(k)])
 return <dialog className="gc-modal" ref={dialog} aria-label="Cover studio" onCancel={e=>{e.preventDefault();if(!busy)exit()}}>
  <div className="gc-bar">
   <strong>Growbhaya <em>Studio</em></strong>
   <button type="button" disabled={!past.length||busy||!!proposal} aria-label="Undo" onClick={()=>{set(past.at(-1));back(past.slice(0,-1));next([...future,design]);select(0)}}><Undo2/></button>
   <button type="button" disabled={!future.length||busy||!!proposal} aria-label="Redo" onClick={()=>{set(future.at(-1));next(future.slice(0,-1));back([...past,design]);select(0)}}><Redo2/></button>
   <button type="button" disabled={busy} onClick={exit} aria-label="Close"><X/></button>
  </div>
  <div className="gc-body">
   <div className="gc-preview">
    <div className="gc-row">{screens.map((d,i)=>{const Icon=devices[i];return <button type="button" key={d} aria-label={d} aria-pressed={device===d} onClick={()=>view(d)}><Icon/></button>})}</div>
    <div className="gc-board" data-width={device} data-grid={snap&&!review&&!proposal}>
     <CoverStage design={proposal&&!original?proposal:design} device={device} photos={profile.photos} controls={review||busy||proposal?null:stage}/>
     {busy&&<div className="gc-wait" role="status">{t('Designing three layouts…','तीन लेआउट बन रहे हैं…','Teen layouts ban rahe hain…')}</div>}
    </div>
    {proposal&&<div className="gc-row">
     <button type="button" aria-pressed={original} onClick={()=>compare(true)}>{t('Before','पहले','Pehle')}</button>
     <button type="button" aria-pressed={!original} onClick={()=>compare(false)}>{t('Proposed','सुझाव','Suggestion')}</button>
    </div>}
    {!proposal&&!review&&<small><Move/> {t('Drag to move','खींचकर रखें','Drag karein')} · <Scaling/> {t('Resize from corner','कोने से आकार बदलें','Corner se size badlein')}</small>}
   </div>
   {review&&<div aria-hidden="true" className="gc-probes">{screens.map((d,i)=><div key={d} className="gc-probe" style={{width:[360,768,1280][i]}}><CoverStage design={design} device={d} photos={profile.photos}/></div>)}</div>}
   <fieldset disabled={busy} className="gc-settings">
   {proposal?<div className="gc-proposal">
    <h2>{t('Review AI changes','AI के बदलाव देखें','AI ke changes dekhein')}</h2>
    <p>{t('Check every fact and screen. Your current design is unchanged.','हर तथ्य और स्क्रीन जाँचें। मौजूदा डिज़ाइन अभी नहीं बदला है।','Facts aur screens check karein. Abhi design nahi badla.')}</p>
    <div className="gc-pair">{[design,proposal].map((d,i)=><div key={i}>
     <small>{i?t('Proposed','सुझाव','Suggestion'):t('Before','पहले','Pehle')}</small><CoverStage design={d} photos={profile.photos} device={device}/>
    </div>)}</div>
    <ul>{changes(design,proposal).map(([key,a,b])=><li key={key}><small>{key}</small><del>{a}</del><ins>{b}</ins></li>)}</ul>
    <footer className="gc-row">
     <button type="button" onClick={()=>propose(null)}>{t('Discard','हटाएँ','Hata dein')}</button>
     <button type="button" className="gc-main" onClick={()=>{commit(proposal);select(0);propose(null);preview(true)}}>{t('Accept and check','अपनाएँ और जाँचें','Apply aur check karein')}</button>
    </footer>
   </div>:review?<><h2>{t('Check each screen','हर स्क्रीन जाँचें','Har screen check karein')}</h2>
    <p>{t('Check text fit, contrast and the main button. Save and publish separately.','टेक्स्ट, रंग और मुख्य बटन जाँचें। सेव और प्रकाशित अलग से करें।','Text, colour aur main button dekhein. Save aur publish alag se karein.')}</p>
    {!!clips.length&&<p role="alert" className="gc-warn">{t('Text may be clipped. Resize layer','टेक्स्ट कट सकता है। आकार बढ़ाएँ','Text cut ho sakta hai. Size badaliye')} · {clips.join(', ')}</p>}
    {faint&&<p role="alert" className="gc-warn">{t('Low text contrast. Review your colours.','रंग बदलकर टेक्स्ट साफ़ करें।','Text halka hai. Colours check karein.')}</p>}
    <button type="button" onClick={()=>preview(false)}>{t('Edit','बदलें','Edit')}</button>
    <button type="button" className="gc-main" onClick={()=>finish()}>{t('Use in draft','ड्राफ़्ट में लगाएँ','Draft mein lagayein')}</button>
   </>:<>
    {access.options?.length>0&&<details open={!layers.length}>
     <summary>{t('Design with AI','AI से बनाएँ','AI se banayein')}</summary>
     {section&&<label>{t('Section purpose','उद्देश्य','Section ka kaam')}<select value={purpose} onChange={e=>choosePurpose(e.target.value)}>
      {['intro','story','offer','visit','faq','services'].map(p=><option key={p}>{p}</option>)}
     </select></label>}
     <label>{t('Name, purpose and style. No personal details.','नाम, काम और शैली। निजी जानकारी न दें।','Naam, kaam aur style. Private details na likhein.')}<textarea value={instruction} maxLength="128" onChange={e=>write(e.target.value)}/></label>
     <ModelChoice options={access.options} selected={provider} choose={choose}/>
     {layers.length>0&&<p>{layers.length<=6&&!layers.some(n=>n.kind==='photo')?
      <button type="button" className="gc-main" disabled={!ready||!instruction.trim()} onClick={()=>generate(true)}>{t('Revise this design','यह डिज़ाइन बदलें','Ye design badlein')}</button>:
      t('AI revisions support up to six text or logo layers without photos.','AI संपादन के लिए अधिकतम छह टेक्स्ट या लोगो परतें रखें, बिना फोटो के।','AI edit ke liye six text ya logo layers tak rakhein, photos ke bina.')}</p>}
     <button type="button" disabled={!instruction.trim()} onClick={()=>generate()}>{section?t('Generate section','हिस्सा बनाएँ','Section banayein'):t('Generate a new cover','नया कवर बनाएँ','Naya cover banayein')}</button>
    </details>}
    {notice&&<span role="status">{notice}</span>}
    <div className="gc-row">
     <button type="button" aria-pressed={snap} onClick={()=>toggle(!snap)}>{t('Snap to grid','ग्रिड','Grid')}</button>
     <small>{layers.length} / {access.limit} {t('layers','परतें','layers')}</small>
    </div>
    <div className="gc-row">
     {choices.map(k=><button key={k} type="button" disabled={layers.length>=access.limit||k==='photo'&&!profile.photos?.length||!['copy','photo'].includes(k)&&layers.some(n=>n.kind===k)}
      onClick={()=>{commit({layers:[...layers,newLayer(k,layers)]});select(layers.length)}}>+ {label(k)}</button>)}
    </div>
    <div className="gc-row">
     {['paper','accent'].map((key,i)=><label key={key}>{i?t('Brand','ब्रांड','Brand'):t('Page','पेज','Page')}<input type="color" value={design[key]} onChange={e=>commit({[key]:e.target.value})}/></label>)}
     <select aria-label="Font" value={design.font} onChange={e=>commit({font:e.target.value})}><option>serif</option><option>sans</option><option>mono</option></select>
    </div>
    {node&&<>
     <select aria-label="Layer" value={selected} onChange={e=>select(Number(e.target.value))}>{layers.map((n,i)=><option key={i} value={i}>{i+1}. {label(n.kind)} · {n.text}</option>)}</select>
     <label>{node.kind==='photo'?'Alt text':label(node.kind)}
      <input value={node.text} maxLength={node.kind==='mark'?4:node.kind==='action'?36:128} onChange={e=>change({text:e.target.value})}/>
     </label>
     {section&&node.kind==='action'&&<small>{t('Choose the button destination after applying this design.','अगले चरण में बटन का पेज चुनें।','Agli screen par button ka page chunein.')}</small>}
     {!section&&node.kind==='action'&&<small>{t('Opens the existing primary action.','मौजूदा मुख्य लिंक खुलेगा।','Main link hi khulega.')}</small>}
     {node.kind==='photo'?<select value={node.photo} aria-label="Gallery" onChange={e=>change({photo:Number(e.target.value)})}>{profile.photos?.slice(0,5).map((p,i)=><option value={i} key={i}>{p.alt||i+1}</option>)}</select>:<div className="gc-row">
      <input type="color" aria-label="Text colour" value={node.color} onChange={e=>change({color:e.target.value})}/>
      {node.kind==='mark'?<>
       <select aria-label="Symbol" value={design.symbol} onChange={e=>commit({symbol:e.target.value})}>{['orbit','spark','tile','leaf'].map(k=><option key={k}>{k}</option>)}</select>
       <span hidden ref={logo}><Brand design={design} node={node}/></span>
       <button type="button" disabled={!node.text.trim()} onClick={download}>↓ SVG</button>
      </>:<>
       <input type="range" aria-label="Font size" min="1" max="10" value={node.size} onChange={e=>change({size:Number(e.target.value)})}/>
       {node.kind!=='action'&&<select aria-label="Align" value={node.align} onChange={e=>change({align:e.target.value})}><option>left</option><option>center</option><option>right</option></select>}
      </>}
     </div>}
     <div className="gc-row">
      <button type="button" onClick={()=>change({[device]:[Math.round((100-node[device][2])/2),...node[device].slice(1)]})}>{t('Centre layer','बीच में','Centre layer')}</button>
      <button type="button" onClick={()=>change(Object.fromEntries(screens.map(d=>[d,node[device]])))}>{t('Copy position to all','सभी स्क्रीन पर रखें','Sab screens par rakhein')}</button>
     </div>
     <div className="gc-row">{node[device].map((v,i)=><label key={i}>{['X','Y','W','H'][i]} %
      <input type="number" value={v} onChange={e=>{const delta=Number(e.target.value)-v;change({[device]:adjust(node[device],i%2?0:delta,i%2?delta:0,i>=2)})}}/>
     </label>)}</div>
     <div className="gc-row">
      <button type="button" aria-label="Move forward" disabled={selected===layers.length-1} onClick={()=>shift(1)}><ArrowUp/></button>
      <button type="button" aria-label="Move back" disabled={!selected} onClick={()=>shift(-1)}><ArrowDown/></button>
      <button type="button" onClick={()=>shift(0)}>{t('Remove','हटाएँ','Hatayein')}</button>
     </div>
    </>}
    {!ready&&<small>{t('Add one heading and fill every layer. Add photos in the gallery first.','एक शीर्षक दें और हर परत भरें। फ़ोटो पहले गैलरी में जोड़ें।','Ek heading dein aur har layer bharein. Photos pehle gallery mein jodein.')}</small>}
    <button type="button" className="gc-main" disabled={!ready} onClick={()=>preview(true)}>{section?t('Review section','झलक देखें','Section dekhein'):t('Review cover','कवर जाँचें','Cover dekhein')}</button>
    {!section&&site.canvas&&<button type="button" onClick={()=>finish(true)}>{t('Restore original cover','पुराना कवर वापस लाएँ','Purana cover lagayein')}</button>}
   </>}
   </fieldset>
  </div>
 </dialog>
}
