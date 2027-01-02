import {ArrowUpRight,MapPin} from 'lucide-react'
import {ShopArt} from './StudioCover'
import {workFamily,workMark} from './firstWebsite.mjs'
import {designLabels} from './presentation.mjs'
import './storeCover.css'

// Use only public catalogue data here. The buyer sees the same masthead
// the owner reviewed, without the private prompt or provider metadata.
export default function StoreCover({name,city,language,items,style,mini=false,onBrowse}){
 const context=[name,...items].join(' ')
 const Action=onBrowse?'button':'span'
 const Title=mini?'strong':'h1'
 return <span className="gb-mast" data-cover={style.cover} data-shape={style.frame} data-font={style.design}>
  {style.cover==='monogram'&&<span className="gb-seal" aria-hidden="true">{Array.from(name.trim())[0]}</span>}
  <span className="gb-mast-copy">
   <Title dir="auto">{name}</Title>
   {city&&<span className="gb-mast-city"><MapPin size={14}/>{city}</span>}
   <Action className="gb-mast-action" {...(onBrowse?{type:"button",onClick:onBrowse}:{})}>{style.invitation||designLabels(language)[style.intent]} <ArrowUpRight size={14}/></Action>
  </span>
  {style.cover==='showcase'&&<span className="gb-mast-picture" aria-hidden="true">
   <ShopArt kind={style.art||workFamily(context)} mark={workMark(context)} detailed style={style.design}/>
  </span>}
 </span>
}
