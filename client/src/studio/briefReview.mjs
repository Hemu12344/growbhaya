import {validEmail} from './site.mjs'

// Reorder existing material only. Never invent a booking link or customer proof.
export function reviewSite(site){
 const visual=['photo','design','creative','property','fashion','plants','travel','music'].includes(site.category)
 const menu=['bake','food','grocery'].includes(site.category)
 const priorities=visual?['gallery','work','about','faq','contact']:
  menu?['work','gallery','faq','about','contact']:['work','about','faq','gallery','contact']
 const order=priorities.filter(k=>site.order.includes(k))
 const missing=[]
 if(!site.cover||site.order.includes('gallery'))missing.push('images')
 if(!site.order.includes('contact')||!validEmail(site.email))missing.push('contact')
 if(site.order.includes('about')&&site.about.trim()===site.intro.trim())missing.push('duplicate')
 if(site.order.includes('faq')&&(!site.faq.length||site.faq.some(x=>!x.question.trim()||!x.answer.trim())))missing.push('answers')
 return {missing,order,change:order.join()!==site.order.join(),focus:visual?'portfolio':menu?'menu':'services'}
}
