export function routes(profile){
 const c=profile.website
 const ids=['home','services','about','contact']
 if(c.gallery&&profile.photos?.length)ids.push('gallery')
 if(c.faq?.length)ids.push('faq')
 if(c.booking)ids.push('book')
 if(['manual','online'].includes(c.commerce?.mode))ids.push('shop')
 return [...ids,...(c.pages||[]).map(p=>p.slug)]
}
export function move(items,id,target){
 const from=items.findIndex(i=>i.id===id)
 const to=items.findIndex(i=>i.id===target)
 if(from===to||from<0||to<0||items[from].page!==items[to].page||items[from].position!==items[to].position)return items
 const copy=[...items]
 copy.splice(to,0,...copy.splice(from,1))
 return copy
}
export function issues(items,profile,access){
 const ids=routes(profile)
 return items.filter(s=>!ids.includes(s.page)||s.design.layers.length>access.limit||
  s.design.layers.some(l=>l.kind==='photo'&&!profile.photos?.[l.photo])||
  s.design.layers.some(l=>l.kind==='action')!==!!s.destination||
  (s.destination&&(!ids.includes(s.destination)||s.page===s.destination)))
}
export const swapBrand=(target,source)=>{
 const {paper,accent,font,symbol}=source
 const shades=Object.fromEntries(source.layers.map(n=>[n.kind,n.color]))
 return {...target,paper,accent,font,symbol,layers:target.layers.map(l=>({...l,color:shades[l.kind]||l.color}))}
}
export function contrast(a,b){
 function lum(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12:((n+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
 }
 const x=lum(a),y=lum(b)
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}
export function changes(current,proposal){
 const summary=[]
 for(const key of ['paper','accent','font','symbol']){
  if(current[key]!==proposal[key])summary.push([key,current[key],proposal[key]])
 }
 for(let i=0;i<Math.max(current.layers.length,proposal.layers.length);i++){
  const before=current.layers[i],after=proposal.layers[i]
  const name=(i+1)+'. '+(after||before).kind
  if(before?.kind!==after?.kind){
   summary.push([name,before?.text||'—',after?.text||'—'])
   continue
  }
  for(const k of ['text','color','size','align','phone','tablet','desktop']){
   if(String(before[k])!==String(after[k]))summary.push([name+' · '+k,String(before[k]),String(after[k])])
  }
 }
 return summary
}
