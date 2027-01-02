import {useEffect,useRef,useState} from 'react'
import {ArrowUp,ArrowDown,Copy,Eye,EyeOff,GripVertical,PanelsTopLeft,Undo2,Redo2,X} from 'lucide-react'
import {words} from './paths.mjs'
import {routes,issues,move,swapBrand} from './composition.mjs'
import {CoverStage} from './CoverStage'
import './sections.css'

const names={
 home:['Home','होम','Home'],about:['About','हमारे बारे में','Hamare baare mein'],services:['Services','सेवाएँ','Services'],
 gallery:['Gallery','तस्वीरें','Photos'],faq:['Questions','सवाल','Sawaal'],shop:['Shop','दुकान','Dukaan'],
 book:['Bookings','बुकिंग','Booking'],contact:['Contact','संपर्क','Contact']
}
export default function SectionBook(props){
 const [open,show]=useState(false)
 return <><button type="button" className="gb-add-section" disabled={props.disabled} onClick={()=>show(true)}>
 <PanelsTopLeft size={17}/>{words(props.language,['Design page sections','पेज के हिस्से बनाएँ','Page sections banayein'])}</button>
 {open&&<Book {...props} close={()=>show(false)}/>}</>
}
function Book({LayerEditor,profile,access,language,apply,session,business,close}){
 const t=(...v)=>words(language,v)
 const modal=useRef()
 useEffect(()=>{const d=modal.current;d.showModal();return ()=>d.close()},[])
 const [page,visit]=useState('home')
 const [draft,set]=useState(profile.website)
 const [past,remember]=useState([]),[future,forward]=useState([])
 const [editing,open]=useState(null)
 const [preview,show]=useState(false)
 const list=draft.compositions||[]
 const destinations=routes(profile)
 const label=id=>names[id]?words(language,names[id]):draft.pages?.find(p=>p.slug===id)?.title||id
 const all=[...new Set([...destinations,...list.map(s=>s.page)])]
 const broken=issues(list,profile,access)
 const title=s=>s.design.layers.find(l=>l.kind==='title')?.text
 const name=page=>label(page)+(destinations.includes(page)?'':' • '+t('Unavailable','उपलब्ध नहीं','Unavailable'))
 function commit(items,canvas=draft.canvas){
  remember([...past.slice(-24),draft]);forward([])
  const next={...draft,compositions:items}
  if(!items.length)delete next.compositions
  if(canvas)next.canvas=canvas
  set(next)
 }
 function update(s,values){
  const next={...s,...values}
  if(next.page===next.destination)delete next.destination
  commit(list.map(v=>v===s?next:v))
 }
 const choices=destinations.map(id=><option key={id} value={id}>{label(id)}</option>)
 const active=editing?.design
 function done(p){
  const design=p.website.canvas
  const entry={...editing,design}
  if(!design.layers.some(n=>n.kind==='action'))delete entry.destination
  if(active)commit(list.map(s=>s===editing?entry:s))
  else commit([...list,entry])
  open(null)
 }
 function cancel(){
  if(draft===profile.website||confirm(t('Discard these section changes?','बदलाव रद्द करें?','Changes hata dein?')))close()
 }
 function render(position){
  const rows=list.filter(s=>s.page===page&&s.position===position)
  const available=list.length<access.sections&&destinations.includes(page)
  return <div className="gb-zone">
   {rows.map((s,i)=>preview?s.hidden?null:<CoverStage key={s.id} secondary design={s.design} photos={profile.photos}/>:
   <article key={s.id} data-issue={broken.includes(s)} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',s.id)}
    onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const items=move(list,e.dataTransfer.getData('text/plain'),s.id);if(items!==list)commit(items)}}>
    <div className="gb-section-picture"><CoverStage secondary design={s.design} photos={profile.photos}/></div>
    <div className="gb-section-options">
     <div className="gc-row"><GripVertical size={17}/><b>{title(s)}</b></div>
     <div className="gc-row">
      <button type="button" className="gc-main" onClick={()=>open(s)}>{t('Edit design','डिज़ाइन बदलें','Edit design')}</button>
      <button type="button" aria-label="Move earlier" disabled={!i} onClick={()=>commit(move(list,s.id,rows[i-1].id))}><ArrowUp size={16}/></button>
      <button type="button" aria-label="Move later" disabled={!rows[i+1]} onClick={()=>commit(move(list,s.id,rows[i+1].id))}><ArrowDown size={16}/></button>
      <button type="button" aria-label={s.hidden?'Show section':'Hide section'} onClick={()=>update(s,{hidden:!s.hidden})}>{s.hidden?<EyeOff size={16}/>:<Eye size={16}/>}</button>
      <button type="button" aria-label="Duplicate section" disabled={!available} onClick={()=>commit([...list,{...s,id:crypto.randomUUID()}])}><Copy size={16}/></button>
     </div>
     {s.hidden&&<small>{t('Hidden from visitors','विज़िटर को नहीं दिखेगा','Visitors se hidden')}</small>}
     <div className="gc-row">
      <label>{t('Move to','पेज','Page')}<select value={s.page} onChange={e=>{update(s,{page:e.target.value});visit(e.target.value)}}>
       {!destinations.includes(page)&&<option disabled value={page}>{name(page)}</option>}{choices}</select></label>
      <label>{t('Show','जगह','Position')}<select value={s.position} onChange={e=>update(s,{position:e.target.value})}>
       <option value="before">{t('Before content','सामग्री से पहले','Content se pehle')}</option>
       <option value="after">{t('After content','सामग्री के बाद','Content ke baad')}</option>
      </select></label>
     </div>
     {s.design.layers.some(n=>n.kind==='action')&&<label>{t('Button opens','बटन कहाँ खुले','Button kahaan khule')}
      <select value={s.destination||''} onChange={e=>update(s,{destination:e.target.value})}><option value="">{t('Choose a page','पेज चुनें','Page chunein')}</option>
       {choices.filter(v=>v.props.value!==page)}</select></label>}
     <div className="gc-row">
      <button type="button" onClick={()=>{
       if(confirm(t('Use these colours, symbol and font on the cover and every section?','हर हिस्से पर ये रंग, चिह्न और फ़ॉन्ट लगाएँ?','Sab sections par ye colours, logo aur font lagayein?')))
        commit(list.map(x=>({...x,design:swapBrand(x.design,s.design)})),draft.canvas&&swapBrand(draft.canvas,s.design))
      }}>{t('Match brand across pages','सब पेज पर यही शैली','Sab pages par ye style')}</button>
      <button type="button" onClick={()=>commit(list.filter(x=>x!==s))}>{t('Remove','हटाएँ','Hatayein')}</button>
     </div>
    </div>
   </article>)}
   {!preview&&<button type="button" disabled={!available} className="gb-insert" onClick={()=>open({page,position,id:crypto.randomUUID()})}>
    + {position==='before'?t('Add above content','ऊपर जोड़ें','Upar add karein'):t('Add below content','नीचे जोड़ें','Neeche add karein')}
   </button>}
  </div>
 }
 return <dialog className="gc-modal gb-book" ref={modal} aria-label="Page sections" onCancel={e=>{e.preventDefault();cancel()}}>
  <div className="gc-bar"><strong>Growbhaya <em>Studio</em></strong>
   <button type="button" aria-label="Undo section change" disabled={!past.length} onClick={()=>{forward([...future,draft]);set(past.at(-1));remember(past.slice(0,-1))}}><Undo2/></button>
   <button type="button" aria-label="Redo section change" disabled={!future.length} onClick={()=>{remember([...past,draft]);set(future.at(-1));forward(future.slice(0,-1))}}><Redo2/></button>
   <button type="button" aria-label="Close sections" onClick={cancel}><X/></button>
  </div>
  <div className="gb-book-inner">
   <div className="gb-page-heading">
    <label>{t('Page','पेज','Page')}<select aria-label="Choose page" value={page} onChange={e=>visit(e.target.value)}>{all.map(id=><option key={id} value={id}>{name(id)}</option>)}</select></label>
    <small>{list.length} / {access.sections} {t('sections','हिस्से','sections')}</small>
    <button type="button" onClick={()=>show(!preview)}>{preview?t('Edit','बदलें','Edit'):t('Preview sections','झलक देखें','Preview')}</button>
   </div>
   {page==='home'&&draft.canvas&&<div className="gb-cover-thumb"><CoverStage design={draft.canvas} photos={profile.photos}/></div>}
   {render('before')}
   <div className="gb-existing">{label(page)} · {t('Existing content stays here','मौजूदा सामग्री यहाँ रहेगी','Current content yahaan rahega')}</div>
   {render('after')}
  </div>
  <footer>
   {broken.length>0&&<button type="button" onClick={()=>visit(broken[0].page)}>{t('Review links or photos','लिंक या फोटो जाँचें','Links ya photos check karein')} · {name(broken[0].page)}</button>}
   <button type="button" className="gc-main" disabled={draft===profile.website||!!broken.length||list.length>access.sections}
    onClick={()=>{apply({...profile,website:draft});close()}}>{t('Use sections in draft','ड्राफ़्ट में जोड़ें','Draft mein lagayein')}</button>
  </footer>
  {editing&&<LayerEditor {...{access,language,session,business}} section profile={{...profile,website:{...draft,canvas:active}}} apply={done} close={()=>open(null)}/>}
 </dialog>
}
