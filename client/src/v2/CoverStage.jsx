import {screens} from './cover.mjs'
import './cover.css'
const shapes={orbit:<><circle cx="50" cy="50" r="45"/><circle cx="50" cy="50" r="40" fill="none" stroke="currentColor"/></>,
 leaf:<path d="M5 60 Q5 5 58 5H95V40Q95 95 42 95H5Z"/>,
 spark:<path d="M50 0L66 15L86 14L85 34L100 50L85 66L86 86L66 85L50 100L34 85L14 86L15 66L0 50L15 34L14 14L34 15Z"/>,
 tile:<rect x="4" y="4" width="92" height="92" rx="15"/>}
export function Brand({design,node}){
 return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-label={node.text} fill={design.accent} color={node.color}>
  {shapes[design.symbol]}<text x="50" y="51" dominantBaseline="central" textAnchor="middle" fill={node.color} fontFamily={fonts[design.font]} fontSize={node.text.length>2?21:34}>{node.text}</text>
 </svg>
}
const fonts={serif:'Georgia,serif',mono:'monospace',sans:'Arial,sans-serif'}
function box(n,device){
 return Object.fromEntries((device?['base']:screens).flatMap(d=>n[device||d].map((x,i)=>['--'+d+i,x+'%'])))
}
export function CoverStage({design,photos=[],device,controls,go,secondary=false}){
 return <div className="gc-stage" data-device={device} style={{'--ink':design.accent,'--paper':design.paper,'--type':fonts[design.font]}}>
  <div className="gc-sheet">{design.layers.map((n,i)=>{
   const text=n.text|| (controls?n.kind:'')
   return <div key={i} className={'gc-node gc-'+n.kind} style={{...box(n,device),color:n.color,textAlign:n.align,'--size':n.size}}
    {...controls?.(i)}>
    {n.kind==='mark'?<Brand design={design} node={n}/>:n.kind==='photo'?<img src={photos[n.photo]?.src} alt={text}/>:
     n.kind==='action'&&go?go(text):n.kind==='title'?(secondary?<h2>{text}</h2>:<h1>{text}</h1>):<span>{text}</span>}
   </div>
  })}</div>
 </div>
}
