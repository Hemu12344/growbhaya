import {isStore,sections} from '../simple/pageComposition.mjs'
const palette={Forest:'pine',Ocean:'lake',Plum:'violet'}
export function validLayout(option){
 const keys=option?.sectionOrder
 return !!option&&Object.hasOwn(palette,option.theme)&&['Modern','Elegant','Editorial'].includes(option.design)&&
 ['portrait','workspace','landscape','detail','process'].includes(option.image)&&Array.isArray(keys)&&
 keys.length===sections.length&&sections.every(key=>keys.includes(key))
}

export function applyLayout(page,option){
 if(!page.website?.enabled||!validLayout(option))return page
 const {website}=page
 // Legacy stores without arrays have no secondary sections. A new order
 // must not turn on any of those sections, even when content already exists.
 const hidden=isStore(page)&&!website.sectionOrder&&!website.hiddenSections?{hiddenSections:[...sections]}:{}
 const visual=website.visual?{visual:{...website.visual,tone:palette[option.theme],
  font:option.design==='Modern'?'clean':'book',scene:option.design==='Elegant'?'poster':'spread'}}:{}
 return {...page,theme:option.theme,website:{...website,...visual,...hidden,design:option.design,sectionOrder:[...option.sectionOrder]}}
}
