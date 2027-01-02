import {homepageAddress,sensitive} from '../simple/entryDraft.mjs'
export const journeys=[
 {id:'local',path:'/local-business',name:'Local business',summary:'Start a catalogue, booking page or website for your business.'},
 {id:'web',path:'/business-growth',name:'Business growth',summary:'Check your current website, search visibility and leads.'},
 {id:'team',path:'/agencies',name:'Agencies and branches',summary:'Manage client access, reports and review.'}
]
export const words=(language,row)=>row[{en:0,hi:1,hinglish:2}[language]??0]
export const locale=search=>['en','hi','hinglish'].find(l=>l===new URLSearchParams(search).get('lang'))||'hinglish'
export function cleanBrief(id,data) {
 const fields={local:['name','city','category','offer'],web:['website','city','goal'],team:['organization','role','count','goal']}[id]
 if(!Array.isArray(fields))return null
 const clean={}
 for(const k of fields){
  const v=data[k]?.trim()
  if(!v||v.length>({city:100,name:120,website:260}[k]||160)||sensitive(v)||/[\r\n]/.test(v))return null
  if(k==='website'&&!homepageAddress(v))return null
  if(k==='count'&&!/^[1-9]\d{0,4}$/.test(v))return null
  if(k==='city'&&!/\p{L}/u.test(v))return null
  clean[k]=k==='website'?homepageAddress(v):v
 }
 if(id==='local'){
  if(!['store','website','work'].includes(data.channel))return null
  clean.channel=data.channel
 }
 return clean
}
const prefix='growbhaya:v2:'
export function saveBrief(storage,id,values,now=Date.now()){
 const data=cleanBrief(id,values)
 if(!data)return false
 try{storage.setItem(prefix+id,JSON.stringify({data,until:now+1800000}));return true}catch{return false}
}
export function readBrief(storage,id,now=Date.now()){
 try{
  const raw=JSON.parse(storage.getItem(prefix+id))
  if(raw&&raw.until>now&&raw.until<=now+1800000)return cleanBrief(id,raw.data)
  storage.removeItem(prefix+id)
 }catch{return null}
 return null
}
export function clearBrief(storage,id){try{storage.removeItem(prefix+id)}catch{return}}

// Only a new, matching account can import a previously reviewed public brief.
export function bindBrief(storage,payload,id){
 const u=payload?.user?.id,w=payload?.workspace
 if(!u||!w?.id||payload.created===false||w.guidedStart!==id)return false
 const entry=readBrief(storage,id)
 if(!entry)return false
 const key='growbhaya:shop:v1:'+u+':'+w.id
 try{
  storage.setItem(prefix+key+':'+id,storage.getItem(prefix+id))
  clearBrief(storage,id)
  return true
 }catch{return false}
}
export function boundBrief(storage,key,id,now=Date.now()){
 try{
  const target=prefix+key+':'+id
  const brief=JSON.parse(storage.getItem(target))
  if(brief?.until>now&&brief.until<=now+1800000)return cleanBrief(id,brief.data)
  storage.removeItem(target)
 }catch{return null}
 return null
}
