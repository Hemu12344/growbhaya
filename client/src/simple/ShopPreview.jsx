import {ArrowLeft,ArrowRight,Check,Coffee,Dumbbell,GraduationCap,HeartPulse,
  LockKeyhole,MapPin,Plus,Scissors,Shirt,Store,Wrench} from 'lucide-react'
import {products} from './merchantAnswers.mjs'
import {conversation,siteChoices} from './entryConversation.mjs'
import {businessKind,looks} from './styles.mjs'
import {labels} from './copy.mjs'
import ShopChat from './ShopChat'
import './shop.css'
import './shopPreview.css'

const icons={craft:Store,retail:Store,beauty:Scissors,food:Coffee,care:HeartPulse,learn:GraduationCap,
  fitness:Dumbbell,fashion:Shirt,service:Wrench,other:Store}

export function ShopDesign({draft,update,busy,channel,children}){
  const {language,name,city,offer,preferredDesign,siteChoices:choices=[]}=draft
  const guide=conversation(language), t=labels(language)
  const kind=businessKind(offer+' '+name)
  const Icon=icons[kind]
  const options=looks(kind)
  const selected=options.find(look=>look.design===preferredDesign)||options[0]
  return <>
    {children||<>{!channel?<div className="gb-shop-sample" data-theme-name={selected.theme} data-look={selected.design}>
      <div><span><Icon size={17}/>{t[kind]}</span><span><LockKeyhole size={13}/>{guide.preview}</span></div>
      <strong>{name}</strong>
      <span><MapPin size={14}/>{city}</span>
      <div className="gb-products">{products(offer).map((item,i)=><span key={i}>{item.trim()}</span>)}</div>
    </div>:<div className="ls-summary"><strong dir="auto">{name}</strong><span><MapPin size={15}/>{city}</span><p dir="auto">{offer}</p></div>}
    {!channel&&<fieldset className="gb-looks" disabled={busy}>
      <legend>{guide.styles}</legend>
      {options.map(look=><button type="button" key={look.design} aria-pressed={look===selected}
        data-theme-name={look.theme} onClick={()=>update({preferredDesign:look.design})}>
        <span>{look===selected&&<Check size={13}/>}</span>{t[look.design]}
      </button>)}
    </fieldset>}</>}
    <fieldset className="gb-wishes" disabled={busy}>
      <legend>{channel==='store'?guide.storeWants:guide.wants}</legend>
      {siteChoices.filter(k=>channel==='website'?k!=='orders':channel==='store'?k!=='booking':true).map(key=>{
        const chosen=choices.includes(key)
        return <button type="button" key={key} aria-pressed={chosen}
          onClick={()=>update({siteChoices:chosen?choices.filter(k=>k!==key):[...choices,key]})}>
          {chosen?<Check size={16}/>:<Plus size={16}/>}{guide[key]}
        </button>
      })}
      <small>{guide.plan}</small>
    </fieldset>
  </>
}

export default function ShopPreview({draft,update,onBack,onAccount}){
  const {language,step}=draft
  const t=labels(language), guide=conversation(language)
  const review=step==='review'
  return <div className="gb-intake gb-shop-chat">
    <button type="button" className="gb-return" onClick={review?()=>update({step:'details'}):onBack}>
      <ArrowLeft size={16}/>{review?guide.changeShop:guide.switch}</button>
    <h2 aria-live="polite">{guide.guest}</h2>
    {review?<><ShopDesign {...{draft,update}}/>
      <p>{guide.keepNote}</p>
      <button type="button" className="ga-submit" onClick={onAccount}>{guide.keep}<ArrowRight size={17}/></button>
    </>:<>
      <p>{guide.beforeAccount}</p>
      <ShopChat preview draft={draft} t={{...t,next:guide.previewButton}} update={update}/>
      <button type="button" className="gb-later" onClick={onAccount}>{guide.alternative}</button>
    </>}
  </div>
}
