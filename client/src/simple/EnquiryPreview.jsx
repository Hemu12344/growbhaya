import {useState} from 'react'
import {Check,Inbox,MessageCircle,MousePointerClick} from 'lucide-react'
import './enquiryGuide.css'

export function Questions({guide,selected,pick}){
 return <div className="eq-questions" role="group" aria-label={guide.message}>
   {guide.questions.map(question=><button key={question} type="button" aria-pressed={selected===question}
    onClick={()=>pick(question)}>{selected===question?<Check size={17}/>:<MessageCircle size={16}/>}{question}</button>)}
 </div>
}

// No form or transport. This preview must work without a contact, consent or network.
export default function EnquiryPreview({p,item,guide,choose}){
 const [answer,select]=useState('')
 return <section className="eq-preview" data-enquiry-preview="" tabIndex={-1}>
   <strong className="eq-label"><MousePointerClick size={19}/>{guide.demo}</strong>
   <p>{guide.demoTip}</p>
   {!!p.catalogue.length&&<label>{guide.interested}
    <select onChange={e=>choose(e.target.value)} value={item}>
     <option value="">{guide.general}</option>
     {p.catalogue.map((label,i)=><option key={i}>{label}</option>)}
    </select></label>}
   <Questions {...{guide}} selected={answer} pick={select}/>
   <div aria-live="polite">{answer&&<div className="eq-inbox">
     <span><Inbox size={18}/>{guide.incoming}</span>
     <strong>{item||guide.general}</strong>
     <p>{answer}</p>
     <small>{guide.benefit}</small>
   </div>}</div>
   <small className="eq-example">{guide.example}</small>
 </section>
}
