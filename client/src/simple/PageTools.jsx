import {useEffect,useRef,useState} from 'react'
import {ArrowUp,ArrowDown,ChevronDown,Copy,FilePlus2,GripVertical,Layers,Sparkles,Mic,Palette,Plus,Square,Trash2,Type,Check} from 'lucide-react'
import {pageWords,duplicatePage,move,makeBlock,copyLimits,looks,palettes,kinds,invalidPage} from './storePages.mjs'
import {productCategories} from '../experienceTools.mjs'
import {labels} from './copy.mjs'
import useDictation from './useDictation'
import './pageTools.css'

export function PagePicker({pages,current,limit,language,navigate,create,suggestions,disabled}){
 const t=pageWords(language)
 const [open,toggle]=useState(false)
 return <div className="pt-picker">
  <div>
   <label><Layers size={17}/><select aria-label={t.pages} disabled={disabled} value={current?.slug||'home'}
    onChange={e=>{toggle(false);navigate(e.target.value)}}>
    <option value="home">{t.home}</option>
    {pages.map(item=><option value={item.slug} key={item.slug}>{item.title||t.title}{invalidPage(item)?' ⚠':''}</option>)}
   </select><ChevronDown size={16}/></label>
   <button type="button" aria-expanded={open} aria-label={t.newPage} disabled={disabled} onClick={()=>toggle(!open)}><FilePlus2/></button>
  </div>
  {!open&&!pages.length&&suggestions.length>0&&<section className="pt-new">
    <button type="button" className="pt-auto" disabled={disabled} onClick={()=>create('auto')}>
     <Sparkles/>{t.set} · {suggestions.length}</button>
    <small>{suggestions.map(p=>p.title).join(' · ')}</small>
  </section>}
  {open&&<section className="pt-new">
   <strong>{t.newPage} · {pages.length}/{limit}</strong>
   {pages.length>=limit?<p>{t.cap}</p>:<>
    <p>{t.prompt}</p>
    {suggestions.length>1&&<button type="button" disabled={disabled} className="pt-auto" onClick={()=>{toggle(false);create('auto')}}>
     <Sparkles/>{t.set} · {suggestions.length}</button>}
    {suggestions.length>1&&<small>{suggestions.map(p=>p.title).join(' · ')}</small>}
    {['catalogue','story','visit'].map(key=><button type="button" disabled={disabled} key={key} onClick={()=>{toggle(false);create(key)}}>
     <Plus/>{t[key]}</button>)}
   </>}
  </section>}
 </div>
}

export function PageTools({current,products,now,limit,selection,select,update,language,session,disabled,setRecording}){
 const t=pageWords(language), common=labels(language)
 const pages=now.website.pages, pos=pages.indexOf(current),blocks=current.blocks
 const {tab='title',index=-1}=selection
 const [warn,say]=useState('')
 const drag=useRef(null)
 const block=blocks[index]
 const key=block&&['heading','body'].includes(tab)?tab:['title','intro','description'].includes(tab)?tab:'title'
 const source=['body','heading'].includes(key)?block:current
 const item=source===current?-1:index
 function onTab(tab,index=-1){say('');select({slug:current.slug,tab,index})}
 function patch(values,typing){
  update(pages.map(p=>p===current?{...p,...values}:p),typing)
 }
 function write(value,uncertain,typing){
  if(uncertain||value.length>copyLimits[key])return say(t.invalid)
  say('')
  const group=typing?current.slug+'-'+item+'-'+key:null
  if(source===current)patch({[key]:value},group)
  else patch({blocks:blocks.map((b,i)=>i===index?{...b,[key]:value}:b)},group)
 }
 const {speak,listening}=useDictation({language,session,t:common,warn:say,write})
 useEffect(()=>{setRecording(listening);return ()=>setRecording(false)},[listening,setRecording])
 function reposition(from,to){
  const next=move(blocks,from,to)
  if(next!==blocks)patch({blocks:next})
 }
 function insert(kind){
  patch({blocks:[...blocks,makeBlock(kind,now,t)]})
  onTab('heading',blocks.length)
 }
 const categories=productCategories(products).filter(c=>!/[<>]/u.test(c)&&Array.from(c).every(ch=>ch.charCodeAt(0)>=32))
 const missing=current.category&&!categories.includes(current.category)
 const mode=['layout','blocks'].includes(tab)?tab:'title'
 const options=source===current?['title','intro','description']:['heading',...('body' in source?['body']:[])]
 const locked=disabled||listening
 return <section className="pt">
  <div className="pt-tabs">{[[Type,'title'],[Palette,'layout'],[Layers,'blocks']].map(([Icon,value])=>
   <button type="button" key={value} disabled={locked} aria-pressed={mode===value} onClick={()=>onTab(value)}>
    <Icon/>{value==='title'?t.body:t[value]}</button>)}</div>
  {mode==='title'&&<>
   {source!==current&&<p>{t.blocks} · {index+1} / {blocks.length}</p>}
   <div className="pt-inline">{options.map(field=>
    <button type="button" key={field} disabled={locked} aria-pressed={key===field} onClick={()=>onTab(field,item)}>{t[field]}</button>)}</div>
   <textarea key={key+item} rows={key==='title'?2:4} value={source[key]||''} maxLength={copyLimits[key]}
    disabled={locked} aria-label={t[key]} placeholder={key==='description'?t.auto:t[key]} onChange={e=>write(e.target.value,false,true)}/>
   <div className="pc-record"><button type="button" aria-pressed={listening} disabled={disabled} onClick={speak}>
    {listening?<Square/>:<Mic/>}{listening?common.stopMic:({hi:'बोलें',hinglish:'Bolein'})[language]||'Dictate'}</button>
    <small>{source[key]?.length||0} / {copyLimits[key]}</small></div>
   {key==='description'?<div className="pt-search"><small>…/{current.slug}</small>
    <strong>{current.title} · {now.name}</strong><p>{(current.description||current.intro||now.about||now.catalogue.join(', ')).slice(0,160)}</p></div>:<p>{t.selected}</p>}
   {warn&&<p role="status">{warn}</p>}
  </>}
  {mode==='layout'&&<>
   <div className="pt-looks">{looks.map(look=><button type="button" data-style={look} key={look} disabled={locked} aria-pressed={current.look===look} onClick={()=>patch({look})}>
    <span aria-hidden="true"><i/><i/></span>{t[look]}</button>)}</div>
   <div className="pt-inline">{palettes.map(palette=><button type="button" key={palette} disabled={locked} aria-pressed={current.palette===palette}
    onClick={()=>patch({palette})}><span className={'pt-tone pt-'+palette}>{current.palette===palette&&<Check/>}</span>{t[palette]}</button>)}</div>
   {now.photos?.length>0&&<><h3>{t.photo}</h3><div className="pt-inline">
    <button type="button" aria-pressed={current.photo===undefined} disabled={locked} onClick={()=>patch({photo:undefined})}>{t.art}</button>
    {now.photos.map((photo,i)=><button key={i} type="button" aria-label={t.photo+' '+(i+1)} aria-pressed={current.photo===i}
     disabled={locked} onClick={()=>patch({photo:i})}><img src={photo.src} alt=""/></button>)}
   </div></>}
  </>}
  {mode==='blocks'&&<>
   {products&&blocks.some(b=>b.kind==='catalogue')&&<label className="pt-category">{t.showFirst}
    <select disabled={locked} value={current.category||''} onChange={e=>patch({category:e.target.value||undefined})}>
     <option value="">{t.allItems}</option>
     {missing&&<option disabled>{current.category}</option>}
     {categories.map(c=><option key={c} value={c}>{c}</option>)}
    </select>
    {missing&&<small>{t.noMatch}</small>}
   </label>}
   <p>{t.drop}</p>
   {blocks.map((b,i)=><div className="pt-block" key={i} draggable={!locked}
    onDragStart={event=>{drag.current=i;event.dataTransfer.setData('text/plain',String(i));event.dataTransfer.effectAllowed='move'}}
    onDragEnd={()=>{drag.current=null}}
    onDragOver={event=>{if(!locked&&drag.current!==null)event.preventDefault()}}
    onDrop={event=>{event.preventDefault();if(!locked)reposition(drag.current,i);drag.current=null}}>
    <button type="button" disabled={locked} onClick={()=>onTab('heading',i)}><GripVertical/><span>{b.heading||t[b.kind]}</span></button>
    {[-1,1].map(step=><button type="button" key={step} disabled={locked||!blocks[i+step]} aria-label={(step===1?'↓ ':'↑ ')+b.heading}
     onClick={()=>reposition(i,i+step)}>{step===1?<ArrowDown/>:<ArrowUp/>}</button>)}
    <button type="button" disabled={locked||blocks.length<2} aria-label={t.remove+' '+b.heading}
     onClick={()=>{
      const next=blocks.filter((_,j)=>i!==j)
      patch({blocks:next,category:next.some(b=>b.kind==='catalogue')?current.category:undefined})
     }}><Trash2/></button>
   </div>)}
   <h3>{t.add} · {blocks.length}/8</h3>
   <div className="pt-inline">{kinds.map(kind=>
    <button type="button" key={kind} disabled={locked||blocks.length>=8} onClick={()=>insert(kind)}><Plus/>{t[kind]}</button>)}</div>
  </>}
  <div className="pt-manage">
   <small>/{current.slug} · {pos+1}/{pages.length}</small>
   <div className="pt-inline">
    {pages.length>1&&[-1,1].map(step=><button key={step} type="button" disabled={locked||!pages[pos+step]}
     aria-label={(step===1?'↓ ':'↑ ')+current.title} onClick={()=>update(move(pages,pos,pos+step))}>{step===1?<ArrowDown/>:<ArrowUp/>}</button>)}
    <button type="button" aria-label={t.duplicate} disabled={locked||pages.length>=limit} onClick={()=>{
     const page=duplicatePage(current,now,t)
     update([...pages,page]);select({slug:page.slug})
    }}><Copy/></button>
    <button type="button" aria-label={t.remove+' '+current.title} disabled={locked} onClick={()=>{
     if(!confirm(t.remove+' · '+current.title+'? '+t.leave))return
     update(pages.filter(p=>p!==current));select({slug:'home'})
    }}><Trash2/></button>
   </div>
  </div>

 </section>
}
