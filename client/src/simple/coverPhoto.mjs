import {photoSize} from './catalogue.mjs'
import {sameSession,usableToken} from '../sessionPolicy.mjs'

// Only still images with a bounded decoded surface enter the canvas.
export function inspectCover(type,bytes){
 if(!bytes.length||bytes.length>6*1024*1024)throw Error('File size')
 if(type!=='image/webp')return photoSize(type,bytes)
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const tag=i=>v.getUint32(i)
 if(bytes.length<30||tag(0)!==0x52494646||tag(8)!==0x57454250||v.getUint32(4,true)+8!==bytes.length)throw Error('WebP')
 // Inspect the actual compressed frame, including in an extended WebP container.
 let frame,canvas
 const u24=i=>v.getUint16(i,true)+65536*v.getUint8(i+2)
 for(let i=12;i<bytes.length;){
  if(i+8>bytes.length)throw Error('Chunk')
  const length=v.getUint32(i+4,true),data=i+8,kind=tag(i)
  if(data+length+(length%2)>bytes.length)throw Error('Truncated')
  if(kind===0x56503858){
   if(i!==12||length!==10||(v.getUint8(data)&2))throw Error('Animated')
   canvas=[u24(data+4)+1,u24(data+7)+1]
  }else if(kind===0x56503820||kind===0x5650384c){
   if(frame)throw Error('Multiple frames')
   if(kind===0x56503820){
    if(length<10||u24(data+3)!==0x2a019d)throw Error('Frame')
    frame=[v.getUint16(data+6,true)&16383,v.getUint16(data+8,true)&16383]
   }else{
    if(length<5||v.getUint8(data)!==47)throw Error('Lossless')
    const size=v.getUint32(data+1,true)
    frame=[(size&16383)+1,((size>>>14)&16383)+1]
   }
  }else if(kind===0x414e494d||kind===0x414e4d46)throw Error('Animated')
  i=data+length+(length%2)
 }
 if(!frame||canvas&&canvas.some((n,i)=>n!==frame[i]))throw Error('Dimensions')
 const [width,height]=frame
 if(!width||!height||Math.max(width,height)>6000||width*height>13500000)throw Error('Too large')
 return {width,height}
}

export const center=Object.freeze({x:.5,y:.5,zoom:1})
const clamp=(n,low,high)=>Math.min(high,Math.max(low,n))
export function cropRect(width,height,{x,y,zoom}){
 if(![width,height,x,y,zoom].every(Number.isFinite)||width<1||height<1)throw Error('Invalid crop')
 const size=Math.max(1,Math.floor(Math.min(width,height)/clamp(zoom,1,3)))
 return {left:clamp(Math.round(width*x-size/2),0,width-size),
  top:clamp(Math.round(height*y-size/2),0,height-size),size}
}

// The output is a new JPEG of only the selected square. Do not forward EXIF,
// the file name or the pixels outside the chosen boundary to the draft API.
export function cropJPEG(image,rect){
 const canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 try{
  for(const target of [960,720,480,320]){
   const size=Math.min(target,rect.size)
   canvas.width=canvas.height=size
   ctx.fillStyle='#fff'
   ctx.fillRect(0,0,size,size)
   ctx.drawImage(image,rect.left,rect.top,rect.size,rect.size,0,0,size,size)
   const src=canvas.toDataURL('image/jpeg',.86)
   if(src.startsWith('data:image/jpeg;base64,')&&src.length<=215000)return src
  }
  throw Error('Cannot encode photo')
 }finally{canvas.width=canvas.height=0}
}

// Short bridge between onboarding and the builder. Only the cropped image crosses
// routes. The destination clears the entry after mount (also safe in StrictMode).
export function coverTransfer(){
 let pending,timer
 function clear(){
  clearTimeout(timer)
  pending=null
 }
 const validId=id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id)
 function offer(key,session,business,src,now=Date.now()){
  clear()
  if(!key||!usableToken(session)||!(business==='choice'||validId(business))||
     typeof src!=='string'||!src.startsWith('data:image/jpeg;base64,')||src.length>215000)return false
  pending={key,session,business,src,until:now+90000}
  timer=setTimeout(clear,90000)
  return true
 }
 function read(key,session,business,now=Date.now()){
  return pending?.key===key&&pending?.business===business&&sameSession(session,pending?.session)&&
   pending.until>now&&pending.until<=now+90000?pending.src:''
 }
 return {offer,read,clear}
}
export const pendingCover=coverTransfer()
