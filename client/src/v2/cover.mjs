export const screens=['phone','tablet','desktop']
const clamp=(x,a,b)=>Math.min(Math.max(a,Math.round(x)),b)
export function adjust([x,y,w,h],dx,dy,resize){
 return resize?[x,y,clamp(w+dx,8,100-x),clamp(h+dy,6,100-y)]:[clamp(x+dx,0,100-w),clamp(y+dy,0,100-h),w,h]
}
export function newLayer(kind,layers){
 const mark=kind==='mark',photo=kind==='photo'
 const h=photo?38:kind==='title'?20:14
 const y=Math.min(100-h,5+layers.length*18)
 const box=[7,y,mark?18:photo?50:kind==='action'?48:86,h]
 return {kind,text:'',size:kind==='title'?7:3,align:'left',color:mark||kind==='action'?'#ffffff':'#203932',
  ...Object.fromEntries(screens.map(d=>[d,box])),...(photo?{photo:0}:{})}
}
export const validCover=(design,photos=[])=>design.layers.some(x=>x.kind==='title')&&design.layers.every(n=>
 n.text.trim()&&!/[<>\p{Cc}\p{Cf}]/u.test(n.text)&&(n.kind!=='photo'||photos[n.photo]?.src))
