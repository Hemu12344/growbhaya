import {z} from 'zod'

const sections=['Services','Booking','About','Gallery','Reviews','FAQ']
const direction=z.object({
 design:z.enum(['Modern','Editorial','Elegant']),
 theme:z.enum(['Ocean','Forest','Plum']),
 sectionOrder:z.array(z.enum(sections)).length(sections.length).refine(v=>new Set(v).size===sections.length),
 image:z.enum(['workspace','process','detail','portrait','landscape']),
}).strict()

export const directionCount=plan=>({starter:2,growth:3,agency:4,enterprise:4})[plan]||0

export function designInstruction(plan){
 const count=directionCount(plan)
 return ' Include a layouts array with '+count+' distinct mobile-first design directions tailored to the supplied business, goal and language. '+
  'Each object must contain exactly design (Modern, Editorial or Elegant), theme (Ocean, Forest or Plum), image (one suggested subject for an owner photo from workspace, process, detail, portrait, landscape), and sectionOrder (an array containing each of '+JSON.stringify(sections)+' exactly once). '+
  'Prioritize the most useful content. Use different first sections and unique design and theme pairs. This is ordering only. Do not assume reviews, booking, services, inventory or media exist.'
}

// Only closed design tokens cross this boundary. A missing or invalid design
// set must never prevent the owner from using otherwise valid copy.
export function checkedDirections(text,plan){
 const limit=directionCount(plan)
 if(!limit||typeof text!=='string'||text.length>100000)return []
 let data
 try{data=JSON.parse(text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'))}
 catch{return []}
 if(!Array.isArray(data?.layouts))return []
 const choices=[]
 for(const item of data.layouts.slice(0,limit)){
  const v=direction.safeParse(item)
  if(!v.success||choices.some(x=>x.theme===item.theme&&x.design===item.design||
    x.sectionOrder.every((k,i)=>k===item.sectionOrder[i])))continue
  choices.push(v.data)
 }
 return choices.length>1?choices:[]
}
