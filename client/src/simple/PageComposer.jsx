import {useEffect,useRef,useReducer,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowUp,ArrowDown,Eye,EyeOff,Undo2,Redo2,Smartphone,Tablet,Monitor,Mic,Square,PanelsTopLeft,X,Maximize2,Minimize2} from 'lucide-react'
import {limits,isStore,homeRows,visible,arrange,replaceCopy,history} from './pageComposition.mjs'
import {VisualTools,OrderOptions} from './BusinessTools'
import {visualWords} from './businessStudio.mjs'
import {PagePicker,PageTools} from './PageTools'
import {usePreviewShop} from './usePreviewShop'
import {ShopCheck} from './PreviewShop'
import {newPage,pageWords,invalidPage,pageSet} from './storePages.mjs'
import {labels} from './copy.mjs'
import useDictation from './useDictation'
import './composer.css'

const words={
 en:{title:'Edit your preview',draft:'Private draft',headline:'Headline',tagline:'Introduction',about:'Our story',cta:'Contact button',
  show:'Show',hide:'Hide',up:'Move up',down:'Move down',close:'Close',phone:'Phone',tablet:'Tablet',wide:'Full width',original:'Before',after:'After',
  blocks:'On the homepage',Services:'Offerings',About:'About',FAQ:'Questions',Booking:'Appointments',Gallery:'Photos',Reviews:'Reviews',
  undo:'Undo',redo:'Redo',leave:'Discard these edits?',save:'Save private draft',listen:'Dictate',retry:'Please try a shorter, clearer phrase.',hint:'Tell your customers what makes you special.',shop:'Products stay first. You decide what follows.'},
 hi:{title:'वेबसाइट बदलें',draft:'निजी ड्राफ़्ट',headline:'मुख्य शीर्षक',tagline:'परिचय',about:'हमारी कहानी',cta:'संपर्क बटन',
  show:'दिखाएँ',hide:'छिपाएँ',up:'ऊपर',down:'नीचे',close:'बंद करें',phone:'फ़ोन',tablet:'टैबलेट',wide:'पूरी चौड़ाई',original:'पहले',after:'बाद में',
  blocks:'पहले पेज पर',Services:'सेवाएँ',About:'हमारे बारे में',FAQ:'सवाल',Booking:'बुकिंग',Gallery:'फ़ोटो',Reviews:'राय',
  undo:'पिछला बदलाव हटाएँ',redo:'दोबारा करें',leave:'ये बदलाव हटा दें?',save:'निजी ड्राफ़्ट सहेजें',listen:'बोलें',retry:'फिर से छोटे और साफ़ शब्दों में बोलें।',hint:'ग्राहकों को अपनी ख़ासियत बताएँ।',shop:'उत्पाद पहले रहेंगे। आगे का क्रम आप चुनें।'},
 hinglish:{title:'Website badlein',draft:'Private draft',headline:'Heading',tagline:'Pehchaan',about:'Hamari kahani',cta:'Contact button',
  show:'Dikhao',hide:'Chhupao',up:'Upar',down:'Neeche',close:'Band karein',phone:'Phone',tablet:'Tablet',wide:'Full width',original:'Pehle',after:'Baad mein',
  blocks:'Pehle page par',Services:'Services',About:'Hamare baare mein',FAQ:'Sawaal',Booking:'Booking',Gallery:'Photos',Reviews:'Reviews',
  undo:'Wapas',redo:'Dobara',leave:'Ye badlav hata dein?',save:'Private draft save karein',listen:'Bolein',retry:'Thoda chhota aur saaf boliye.',hint:'Customers ko apni khaasiyat batayein.',shop:'Products pehle rahenge. Uske baad aap chunen.'},
}

// Use the customer renderer in a real viewport. No submitted forms, outbound links or injected HTML.
function Viewport({Site,page,device,label,field,editor,measure}){
 const [root,mount]=useState(null)
 useEffect(()=>{
  if(!root)return
  const element=root.ownerDocument.defaultView.frameElement
  if(!element)return
  const read=()=>measure(element.clientWidth)
  read()
  const observer=new ResizeObserver(read)
  observer.observe(element)
  return ()=>observer.disconnect()
 },[root,measure])
 const section=editor?.section,index=editor?.index
 useEffect(()=>{
  if(!root)return
  const frame=root.ownerDocument.defaultView
  const focus=()=>{
   if(section&&section!=='home'&&!section.startsWith('page-')){
    frame.scrollTo(0,0)
    return
   }
   if(section?.startsWith('page-')){
    const block=index>=0?root.querySelector('[data-part="'+index+'"]'):null
    const target=block||root.querySelector('.sp-hero')
    if(target){
     const top=target.getBoundingClientRect().top
     frame.scrollBy(0,top-(frame.innerHeight>470&&!block?110:6))
    }
    return
   }
   if(frame.innerHeight>470&&page.website?.visual&&field==='headline')frame.scrollTo(0,0)
   const target=root.querySelector(({headline:'.ds-intro h1',tagline:'.ds-intro p',cta:'.ds-cta',about:'.pw-home-about'})[field])||root.querySelector('.ds-intro')
   if(!target||frame.innerHeight>470)return
   const top=target.getBoundingClientRect().top
   frame.scrollBy(0,top-(field==='headline'?52:28))
  }
  const timer=setTimeout(focus,80)
  frame.addEventListener('resize',focus)
  return ()=>{clearTimeout(timer);frame.removeEventListener('resize',focus)}
 },[root,page,field,index,section])
 function ready(e){
  const doc=e.currentTarget.contentDocument
  for(const sheet of document.querySelectorAll('link[rel=stylesheet],style'))doc.head.append(sheet.cloneNode(true))
  doc.documentElement.lang=page.studioLanguage==='hi'?'hi':'en'
  doc.body.className='pb-public'
  doc.body.style.minWidth='0'
  doc.addEventListener('click',event=>{if(event.target.closest('a'))event.preventDefault()},true)
  mount(doc.body.appendChild(doc.createElement('div')))
 }
 return <><iframe className="pc-frame" title={label} data-phone={device==='phone'} data-device={device} sandbox="allow-same-origin" srcDoc="<!doctype html><html><head></head><body></body></html>" onLoad={ready}/>
 {root&&createPortal(<Site key={section||field} editor={editor} p={page}/>,root)}</>
}

function Composer({access,business,candidate,language,session,Site,locked,commit,note,close,w,limit}){
 const modal=useRef(null)
 useEffect(()=>{
  const node=modal.current
  node.showModal()
  return ()=>node.close()
 },[])
 const [{past,now,future},change]=useReducer(history,{past:[],now:candidate,future:[]})
 const [width,measure]=useState(0)
 const [device,resize]=useState('wide'),[before,compare]=useState(false)
 const [field,pick]=useState('headline'),[warning,warn]=useState('')
 const [selection,select]=useState({slug:'home'}),[recording,setRecording]=useState(false)
 const editorRef=useRef(null)
 const [expanded,expand]=useState(false)
 const commerce=!!limit&&isStore(now)
 const preview=usePreviewShop(commerce?business:null,session,!!now.website.collection)
 const t=labels(language),pt=pageWords(language)
 const pages=now.website.pages||[],current=pages.find(p=>p.slug===selection.slug)
 const error=pages.find(invalidPage)
 const suggestions=pageSet(now,pt,limit||0)
 const section=current?.slug||(selection.slug.startsWith('page-')?'home':selection.slug)
 function navigate(slug){select({slug});editorRef.current.scrollTop=0}
 function update(items,typing){
  change({page:{...now,website:{...now.website,pages:items}},typing})
 }
 function create(kind){
  if(pages.length>=limit)return
  const items=kind==='auto'?suggestions:[newPage(kind,now,pt)]
  if(items.length){update([...pages,...items]);navigate(items[0].slug)}
 }
 function edit(tab,index){
  expand(false)
  select({slug:section,tab,index})
  requestAnimationFrame(()=>{
   const text=editorRef.current?.querySelector('textarea')
   text?.focus({preventScroll:true})
   if(text)editorRef.current.scrollTop=Math.max(0,text.offsetTop-100)
  })
 }
 function rewrite(value,uncertain,typing){
  if(uncertain||value.length>limits[field])return warn(w.retry)
  warn('');change({page:replaceCopy(now,field,value),typing})
 }
 const {listening,speak}=useDictation({language,session,t,warn,write:rewrite})
 const value=(field==='about'?now.about:now.website[field])||''
 const rows=homeRows(now)
 const disabled=locked||listening||recording
 const editor=limit?{section:before&&current&&!candidate.website.pages?.some(p=>p.slug===section)?'home':section,
  navigate,preview:commerce?preview:null,edit:!disabled&&!before?edit:null,index:selection.index}:undefined
 function cancel(){
  if(!disabled&&(now===candidate||confirm(w.leave)))close()
 }
 return <dialog className="pc" data-wide={expanded} ref={modal} aria-label={w.title} onCancel={e=>{e.preventDefault();cancel()}}>
  <header><strong>{w.draft}</strong>
   <button type="button" disabled={disabled||before||!past.length} aria-label={w.undo} onClick={()=>change('undo')}><Undo2/></button>
   <button type="button" disabled={disabled||before||!future.length} aria-label={w.redo} onClick={()=>change('redo')}><Redo2/></button>
   <button type="button" disabled={disabled} aria-label={w.close} onClick={cancel}><X/></button>
  </header>
  <div className="pc-body">
   <div className="pc-stage">
    <div className="pc-tools">
     {[[Monitor,'wide'],[Tablet,'tablet'],[Smartphone,'phone']].map(([Icon,key])=>
      <button type="button" key={key} className="pc-device" aria-pressed={device===key}
       aria-label={w[key]} title={w[key]} onClick={()=>resize(key)}><Icon/></button>)}
     <small className="pc-width">{width>0&&width+' px'}</small>
     <button type="button" disabled={disabled} aria-label={expanded?pt.shrink:pt.wide} onClick={()=>expand(!expanded)}>{expanded?<Minimize2/>:<Maximize2/>}</button>
     <button type="button" disabled={disabled} aria-pressed={before} onClick={()=>compare(true)}>{w.original}</button>
     <button type="button" disabled={disabled} aria-pressed={!before} onClick={()=>compare(false)}>{w.after}</button>
    </div>
    <div className="pc-preview" inert={before||disabled}><Viewport editor={editor} field={field} Site={Site} page={before?candidate:now} device={device} measure={measure} label={w.title}/></div>
   </div>
   <div className="pc-edit" ref={editorRef} inert={before||locked}>
    {!!limit&&<PagePicker {...{pages,current,limit,language,navigate,create,disabled,suggestions}}/>}
    {access&&section==='home'&&<VisualTools p={now} {...{access,language,change,disabled}}/>}
    {commerce&&access&&<details className="vt-style"><summary>{visualWords(language).methods} · {visualWords(language)[now.website.fulfillment||'original']}</summary>
     <OrderOptions disabled={disabled} language={language} legacy={!candidate.website.fulfillment}
      value={now.website.fulfillment} choose={fulfillment=>change({page:{...now,website:{...now.website,fulfillment}}})}/>
    </details>}
    {commerce&&<ShopCheck session={preview} fulfillment={now.website.fulfillment} {...{language,navigate}}/>}
    {limit&&current?<PageTools key={current.slug} products={commerce?preview.snapshot?.products:null} {...{current,now,limit,selection,select,update,language,session,setRecording}} disabled={locked||before}/>:
     limit&&section!=='home'?<button type="button" onClick={()=>navigate('home')}>{pt.home}</button>:<>
    <div className="pc-fields">{Object.keys(limits).filter(k=>k!=='cta'||(!isStore(now)&&!now.website.booking)).map(key=>
     <button type="button" disabled={listening} aria-pressed={field===key} key={key} onClick={()=>{warn('');pick(key)}}>{w[key]}</button>)}</div>
    <textarea disabled={listening} aria-label={w[field]} rows={3} maxLength={limits[field]} placeholder={field==='headline'?now.name:w.hint}
     value={value} onChange={e=>rewrite(e.target.value,false,field)}/>
    <div className="pc-record"><button type="button" aria-pressed={listening} onClick={speak}>{listening?<Square/>:<Mic/>}{listening?t.stopMic:w.listen}</button>
     <small>{value.length} / {limits[field]}</small></div>
    {warning&&<p role="status">{warning}</p>}
    {rows.length>0&&<><h3>{w.blocks}</h3>{isStore(now)&&<p>{w.shop}</p>}
     {rows.map((k,i)=>{
       const show=visible(now,k)
       return <div className="pc-row" key={k}>
        <button type="button" aria-label={(show?w.hide:w.show)+' '+w[k]} aria-pressed={show}
         onClick={()=>change({page:arrange(now,k)})}>{show?<Eye/>:<EyeOff/>}{w[k]}</button>
        {[-1,1].map(step=><button type="button" key={step} aria-label={(step===1?w.down:w.up)+' '+w[k]} disabled={!rows[i+step]}
         onClick={()=>change({page:arrange(now,k,rows[i+step])})}>{step===1?<ArrowDown/>:<ArrowUp/>}</button>)}
       </div>
     })}</>}
    </>}
   </div>
  </div>
  <footer>{error&&<span role="alert">{error.title} · {pt.invalid}</span>}{note&&<small role="status">{note}</small>}
   <button type="button" disabled={disabled||before||now===candidate||!!error} onClick={async()=>{if(await commit(now))close()}}>{locked?t.loading:w.save}</button>
  </footer>
 </dialog>
}

export default function PageComposer(props){
 const [open,set]=useState(false)
 const w=words[props.language]||words.en
 return <><button className="pc-start" type="button" disabled={props.locked} onClick={()=>set(true)}><PanelsTopLeft size={18}/>{w.title}</button>
  {open&&<Composer {...props} close={()=>set(false)} w={w}/>}</>
}
