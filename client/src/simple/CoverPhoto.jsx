import {useEffect,useRef,useState} from 'react'
import {Camera,Check,ImagePlus,RotateCcw,Trash2,ZoomIn} from 'lucide-react'
import {sameSession} from '../sessionPolicy.mjs'
import {center,cropJPEG,cropRect,inspectCover} from './coverPhoto.mjs'
import {coverWords} from './coverWords.mjs'
import './coverPhoto.css'

function Frame({image,w,done,cancel}){
 const [point,aim]=useState(center)
 const [error,warn]=useState(false)
 const dialog=useRef(null),picture=useRef(null),sample=useRef(null)
 const {width,height}=image
 const {left,top,size}=cropRect(width,height,point)
 useEffect(()=>{
  const modal=dialog.current
  modal.showModal()
  const canvas=picture.current
  const scale=Math.min(1,960/Math.max(width,height))
  canvas.width=Math.max(1,Math.round(width*scale))
  canvas.height=Math.max(1,Math.round(height*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  return ()=>modal.close()
 },[image,height,width])
 useEffect(()=>{
  const canvas=sample.current,ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,180,180)
  ctx.drawImage(image,left,top,size,size,0,0,180,180)
 },[image,left,top,size])
 function move(e){
  const d={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
  if(!d)return
  e.preventDefault()
  aim({...point,x:Math.min(1,Math.max(0,(left+size/2+d[0]*size*.1)/width)),
   y:Math.min(1,Math.max(0,(top+size/2+d[1]*size*.1)/height))})
 }
 function focus(e){
  if(e.detail===0)return
  const r=picture.current.getBoundingClientRect()
  aim({...point,x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height})
 }
 function apply(){
  try{done(cropJPEG(image,{left,top,size}))}catch{warn(true)}
 }
 return <dialog className="cp-dialog" ref={dialog} onCancel={e=>{e.preventDefault();cancel()}} aria-label={w.preview}>
   <h2>{w.pick}</h2>
   <button type="button" className="cp-area" onKeyDown={move} onClick={focus} aria-label={w.move}
     style={{width:'min(100%, '+(width/height*39)+'dvh)'}}>
    <canvas ref={picture}/>
    <span style={{left:100*left/width+'%',top:100*top/height+'%',width:100*size/width+'%',height:100*size/height+'%'}}/>
   </button>
   <div className="cp-adjust">
    <canvas ref={sample} width="180" height="180" aria-label={w.preview}/>
    <label><span><ZoomIn size={17}/>{w.zoom} · {point.zoom.toFixed(1)}×</span>
     <input type="range" min="1" max="3" step=".1" value={point.zoom}
       onChange={e=>aim({...point,zoom:e.target.valueAsNumber})}/></label>
    <button type="button" onClick={()=>aim(center)} aria-label={w.reset}><RotateCcw size={18}/></button>
   </div>
   {error&&<p role="alert">{w.error}</p>}
   <div className="cp-buttons">
    <button type="button" onClick={cancel}>{w.cancel}</button>
    <button type="button" className="cp-apply" onClick={apply}><Check size={19}/>{w.apply}</button>
   </div>
 </dialog>
}

export default function CoverPhoto({language,session,photo,change,disabled,lock}){
 const file=useRef(null),trigger=useRef(null),active=useRef(null)
 const [image,show]=useState(null)
 const [loading,read]=useState(false)
 const [error,warn]=useState(false)
 const w=coverWords(language)
 const current=()=>sameSession(session,localStorage.getItem('rankai_token'))
 useEffect(()=>()=>{
  active.current?.image?.close()
  active.current=null
 },[])
 function finish(src){
  active.current?.image?.close()
  active.current=null
  show(null);read(false);lock(false)
  if(current()&&typeof src==='string')change(src)
  trigger.current?.focus({preventScroll:true})
 }
 async function load(e){
  const raw=e.target.files?.[0]
  e.target.value=''
  if(!raw||disabled||active.current||!current())return
  const job={}
  active.current=job
  lock(true);read(true);warn(false)
  try{
   if(!raw.size||raw.size>6*1024*1024)throw Error()
   const dimensions=inspectCover(raw.type,new Uint8Array(await raw.arrayBuffer()))
   if(active.current!==job||!current())throw Error()
   const bitmap=await createImageBitmap(raw)
   job.image=bitmap
   if(active.current!==job||!current()||bitmap.width*bitmap.height!==dimensions.width*dimensions.height)throw Error()
   show(bitmap);read(false)
  }catch{
   if(active.current===job){warn(true);finish()}
   else job.image?.close()
  }
 }
 return <div className="cp-photo">
  <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={file} onChange={load}/>
  <div className="cp-actions">
   {photo&&<img src={photo} alt={w.preview}/>}
   <button type="button" className="cp-add" ref={trigger} disabled={disabled||loading||!!image}
    onClick={()=>file.current.click()}>
    {photo?<ImagePlus size={18}/>:<Camera size={18}/>}{loading?w.loading:photo?w.replace:w.add}
   </button>
   {photo&&<button className="cp-remove" type="button" disabled={disabled||loading||!!image}
     onClick={()=>{if(current()){warn(false);change('')}}}><Trash2 size={16}/>{w.remove}</button>}
  </div>
  {error&&<p role="alert">{w.error}</p>}
  <small aria-live="polite">{photo?w.ready:w.intro}</small>
  {image&&<Frame {...{image,w}} done={finish} cancel={()=>finish()}/>}
 </div>
}
