export function validHandle(s){
 return !s||(s.length>=3&&s.length<=48&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)&&!/^[a-f0-9]{24}$/.test(s))
}
export function pricedList(p,text){
 const catalogue=text.split('\n').map(x=>x.trim()).filter(Boolean)
 // Preserve prices by item name, including repeated names. Never transfer a price on rename.
 const old=new Map()
 p.catalogue.forEach((name,i)=>{
  if(!old.has(name))old.set(name,[])
  old.get(name).push(p.prices?.[i]||'')
 })
 return {catalogue,prices:catalogue.map(name=>old.get(name)?.shift()||'')}
}
export function visitId(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
}
export async function prepareImage(file,logo){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>6*1024*1024)
  throw Error('Choose a JPG, PNG or WebP file up to 6 MB.')
 const img=await createImageBitmap(file)
 try{
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  for(const size of (logo?[340,240]:[1280,960,720,480])){
   const ratio=Math.min(1,size/Math.max(img.width,img.height))
   c.width=Math.max(1,Math.round(img.width*ratio))
   c.height=Math.max(1,Math.round(img.height*ratio))
   ctx.fillStyle='#fff'
   ctx.fillRect(0,0,c.width,c.height)
   ctx.drawImage(img,0,0,c.width,c.height)
   const data=c.toDataURL('image/jpeg',0.8)
   if(data.startsWith('data:image/jpeg;base64,')&&data.length<=215000)return data
  }
  throw Error('Try a smaller image.')
 }finally{img.close()}
}
export function maps(q){return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q.trim())}

export function trafficSource(referrer,hostname){
 if(!referrer)return 'Direct'
 try{
  const host=new URL(referrer).hostname.toLowerCase()
  if(host===hostname.toLowerCase())return 'Direct'
  if(/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|ask\.com)$/.test(host))return 'Search'
  if(/(^|\.)(instagram\.com|facebook\.com|fb\.com|linkedin\.com|x\.com|twitter\.com|tiktok\.com|youtube\.com|whatsapp\.com)$/.test(host))return 'Social'
  return 'Referral'
 }catch{return 'Other'}
}
export function trackedSection(section){
 if(/^page-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(section))return 'custom'
 return ['home','services','about','gallery','faq','contact','shop','book','cart','track'].includes(section)?section:'home'
}
