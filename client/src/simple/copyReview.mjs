import {privateInput} from '../landing/freeTools.mjs'

const fields={headline:120,tagline:240,cta:40,aboutTitle:100}
const plain=(v,n)=>typeof v==='string'&&Boolean(v.trim())&&v.length<=n&&!privateInput(v)&&!/(?:\p{N}[ .()+-]*){8,}/u.test(v)
export function disclosedFacts({name,category,city,localOffer}){
 if(!plain(name,200)||!plain(category,100)||!plain(city,100)||!plain(localOffer,180))return null
 return {name,category,city,localOffer}
}
export const safeInstruction=value=>value===''||plain(value,180)
const valid=(v,n)=>plain(v,n)&&!/[₹$€£]|\b(?:rs\.?|inr)\s*\d/iu.test(v)

// Proposals are individual text edits. Keep the existing order, prices,
// commerce settings and items that the provider did not mention.
export function suggestions(p,draft,advanced){
 const w=p.website
 const rows=[]
 function add(field,before,after,limit,name){
  if(valid(after,limit)&&before!==after)rows.push({field,before,after,name})
 }
 for(const [field,n] of Object.entries(fields)){
  const fallback=field==='headline'?p.name:field==='tagline'?p.about:''
  add(field,w[field]||fallback,draft[field],n)
 }
 if(!advanced)return rows
 add('about',p.about,draft.about,700)
 const services=new Set(),questions=new Set()
 let remaining=20-w.services.length,slots=6-w.faq.length
 for(const {name,description} of draft.services||[]){
  if(!p.catalogue.includes(name)||services.has(name))continue
  const current=w.services.find(v=>v.name===name)
  if(!current&&remaining<=0)continue
  if(!current)remaining--
  services.add(name)
  add('services',current?.description,description,400,name)
 }
 for(const {question,answer} of draft.faq||[]){
  if(!valid(question,140)||questions.has(question))continue
  const current=w.faq.find(v=>v.question===question)
  if(!current&&slots<=0)continue
  if(!current)slots--
  questions.add(question)
  add('faq',current?.answer,answer,400,question)
 }
 return rows
}

export function applySuggestions(p,rows,advanced){
 const website={...p.website}
 const result={...p,website}
 for(const {field,name,after} of rows){
  if(Object.hasOwn(fields,field)&&valid(after,fields[field]))website[field]=after
  if(!advanced)continue
  if(field==='about'&&valid(after,700))result.about=after
  if(!['services','faq'].includes(field)||!valid(after,400))continue
  const service=field==='services'
  if(service?!p.catalogue.includes(name):!valid(name,140))continue
  const key=service?'name':'question'
  const item=service?{name,description:after}:{question:name,answer:after}
  const list=website[field]
  const index=list.findIndex(row=>row[key]===name)
  if(index>=0)website[field]=list.map((row,i)=>i===index?item:row)
  else if(list.length<(service?20:6))website[field]=[...list,item]
 }
 return result
}
