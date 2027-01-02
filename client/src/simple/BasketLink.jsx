import {useState} from 'react'
import {Check, ChevronDown, Copy, Link2, ShoppingBasket} from 'lucide-react'
import {displayPrice} from './marketText.mjs'
import {changeSelection, selectionHash, selectionTotal} from './basketLink.mjs'

export default function BasketLink({listing,slug,version,url,t,Catalogue}){
  const [counts,setCounts]=useState({})
  const [review,setReview]=useState(false)
  const [status,setStatus]=useState('')
  const hash=selectionHash(counts,slug,version,listing.items.length)
  const sum=selectionTotal(listing.items,counts)
  const link=url+hash
  async function copy(){
    try{
      await navigator.clipboard.writeText(link)
      setStatus('copied')
    }catch{
      setStatus('manual')
    }
  }
  return <details className="mk-pick">
    <summary><Link2/><span>{t.customLink}</span><ChevronDown/></summary>
    <p>{t.fromLive}</p>
    <div className="mk-columns">
      <Catalogue listing={listing} t={t} counts={counts} disabled={review}
        adjust={(i,d)=>setCounts(c=>changeSelection(c,i,d))}/>
      <div className="mk-panel">
        <h2><ShoppingBasket/>{review?t.customerView:t.picked}</h2>
        {!hash?<p>{t.choose}</p>:<>
          {Object.entries(counts).map(([index,qty])=>{
            const item=listing.items[index]
            return <div key={index} className="mk-total">
              <span>{qty} × {item.name}</span><b>{item.price==null?t.unknown:displayPrice(qty*item.price)}</b>
            </div>
          })}
          {sum!=null&&<div className="mk-total"><strong>{t.estimate}</strong><b>{displayPrice(sum)}</b></div>}
          <p>{t.noOrder}</p>
          {!review?<button className="mk-primary" type="button" onClick={()=>setReview(true)}>{t.reviewLink}</button>:<>
            <button className="mk-primary" type="button" onClick={copy}>
              {status==='copied'?<Check/>:<Copy/>}{t.copyLink}
            </button>
            {status==='copied'&&<p role="status">{t.linkReady}</p>}
            {status==='manual'&&<label>{t.manualLink}<input readOnly value={link} onFocus={e=>e.target.select()}/></label>}
            <button type="button" onClick={()=>{setStatus('');setReview(false)}}>{t.changePick}</button>
          </>}
        </>}
      </div>
    </div>
  </details>
}
