import {useReveal} from './useReveal'
import {Sparkles,ShoppingBag,Menu,ArrowUpRight} from 'lucide-react'
import {ShopArt} from '../simple/StudioCover'
import {workFamily,workMark} from '../simple/firstWebsite.mjs'
import './layoutBuild.css'

// The API validates all three layouts together. This wireframe uses only local
// data while we wait. The result cards reveal the validated designs separately.
export default function LayoutBuild({language,name,work='',items=[],store=false}){
 const index=['hi','Hindi'].includes(language)?1:['hinglish','Hinglish'].includes(language)?2:0
 const label=(store?['Designing your store','आपकी दुकान की डिज़ाइन बन रही है','Aapka store design ho raha hai']:
  ['Designing your website','आपकी वेबसाइट बन रही है','Aapki website ban rahi hai'])[index]
 const status=['Building a preview','झलक बन रही है','Preview ban raha hai'][index]
 const frame=useReveal(true)
 return <div className="gb-build" ref={frame} role="status" aria-live="polite">
  <div className="gb-build-title"><Sparkles size={20}/>{label}</div>
  <div className="gb-build-sheet" aria-hidden="true">
   <div className="gb-build-bar"><Menu size={15}/><i/>{store?<ShoppingBag size={15}/>:<ArrowUpRight size={15}/>}</div>
   <div className="gb-build-cover">
    <div><div dir="auto">{name||work}</div><i/><i/></div>
    <div className="gb-build-art"><ShopArt kind={workFamily(work)} mark={workMark(work)} detailed style="Modern"/></div>
   </div>
   <div className="gb-build-tiles">{[0,1,2].map(i=><div key={i}>
    <i/>{items[i]?<div dir="auto">{items[i]}</div>:<i/>}
   </div>)}</div>
  </div>
  <div className="gb-build-foot">{status}<i/></div>
 </div>
}
