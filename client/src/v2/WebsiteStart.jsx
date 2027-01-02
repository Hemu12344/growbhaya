import {useState} from 'react'
import {ArrowRight,Check,LockKeyhole,Palette,Paintbrush} from 'lucide-react'
import {words} from './paths.mjs'
import './websiteStart.css'

const colours=[
 ['Ocean',['Ocean','नीला','Neela']],
 ['Forest',['Forest','हरा','Hara']],
 ['Plum',['Plum','जामुनी','Jamuni']]
]
const styles=[
 ['Modern',['Modern','आधुनिक','Modern']],
 ['Elegant',['Elegant','सौम्य','Elegant']],
 ['Editorial',['Editorial','पत्रिका जैसा','Magazine jaisa']]
]
const basic=[
 ['Classic',['Classic','सादा','Simple']],
 ['Restaurant',['Food & dining','खाना और रेस्टोरेंट','Food aur dining']],
 ['Studio',['Portfolio','पोर्टफ़ोलियो','Portfolio']],
 ['Consultancy',['Services','सेवाएँ','Services']]
]

export default function WebsiteStart({language,profile,writer,busy,apply,redo}){
 const t=row=>words(language,row)
 const [palette,paint]=useState(null)
 const [style,choose]=useState(null)
 const premium=profile.website?.enabled
 function group(legend,list,current,set){
  return <fieldset disabled={busy}><legend>{t(legend)}</legend>
   {list.map(([id,name])=><button key={id} type="button" data-swatch={id} aria-pressed={id===current}
    onClick={()=>set(id===current?null:id)}>
    <i/>{t(name)}{id===current&&<Check size={15}/>}
   </button>)}
  </fieldset>
 }
 return <section className="ls-website">
   <div className="ls-intro"><p><Palette size={17}/>Growbhaya Studio</p>
    <h1 dir="auto">{profile.name}</h1>
    <p>{t(['Choose the look of your website. You can change it before publishing.','अपनी वेबसाइट का डिज़ाइन चुनें। प्रकाशित करने से पहले आप इसे बदल सकते हैं।','Apni website ka design chunein. Live karne se pehle badal sakte hain.'])}</p>
   </div>
   {redo&&<button className="ls-redo" type="button" disabled={busy} onClick={redo}>{t(['Restore my last preview','पिछली झलक वापस लाएँ','Pichhla preview wapas laayein'])}</button>}
   {writer}
   <details className="ls-manual" open={!writer}>
    <summary><Paintbrush size={18}/>{t(['Choose my own design','खुद डिज़ाइन चुनें','Khud design chunein'])}</summary>
    {group(['Layout','लेआउट','Layout'],premium?styles:basic,style,choose)}
    {group(['Colour','रंग','Rang'],colours,palette,paint)}
    <button type="button" disabled={busy||!palette||!style} onClick={()=>apply({theme:palette,...(premium?
     {website:{...profile.website,design:style}}:{layout:style})})}>{t(['See private preview','निजी झलक देखें','Private preview dekhein'])}<ArrowRight size={18}/></button>
   </details>
   <small><LockKeyhole size={15}/>{t(['Only you can see changes until you publish.','आपके प्रकाशित करने तक बदलाव निजी रहेंगे।','Publish karne tak badlaav private rahenge.'])}</small>
 </section>
}
