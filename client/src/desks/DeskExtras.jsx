import {useState} from 'react'
import {ChevronDown,ChartNoAxesCombined} from 'lucide-react'
import {languageCopy} from './useDesk'
import './deskIdentity.css'

// Only mount the legacy analytics on demand. The overview remains available
// for people who want the full cross-business numbers.
export default function DeskExtras({children,desk,lang,load}){
  const [opened,open]=useState(false)
  const t=languageCopy(lang)
  if(!desk)return children
  return <details className="gd-extras" onToggle={e=>{
    if(e.currentTarget.open&&!opened){open(true);load()}
  }}>
    <summary><ChartNoAxesCombined size={18}/>{t('All workspace insights','वर्कस्पेस के सभी आँकड़े','Workspace ki sabhi reports')}<ChevronDown size={18}/></summary>
    {opened&&children}
  </details>
}
