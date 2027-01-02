import {pendingCover} from './coverPhoto.mjs'
import {handoffWork,forgetWork} from './firstWebsite.mjs'
import {draftKey,emptyDraft,readDraft,validDetails} from './draft.mjs'
import {validChoice} from './startChoice.mjs'
import {privateInput} from '../landing/freeTools.mjs'

const slot='growbhaya:signup-preview:v1'
const lifetime=30*60*1000
const validId=value=>typeof value==='string'&&/^[a-f0-9]{24}$/.test(value)

// Keep a reviewed preview only for a newly created owner in this tab.
// No personal login details, phone, credentials, proof or approvals belong here.
export function keepPreview(storage,payload,preview,now=Date.now()){
  try {
    clearPreview(storage)
    if(preview?.firstWork)return handoffWork(storage,payload,preview)
    const user=payload?.user?.id, workspace=payload?.workspace
    if(!preview||payload.created===false||workspace?.guidedStart!=='local'||
      !validId(user)||!validId(workspace.id)||!validChoice('local',preview.language))return false
    const {name,city,offer,category,language,siteChoices,preferredDesign,channel}=preview
    const until=now+lifetime
    const clean=readDraft(JSON.stringify({name,city,offer,category,language,siteChoices,preferredDesign,channel,step:'review',until}),null,now)
    if(!clean||!validDetails(clean)||[name,city,offer,category].some(privateInput))return false
    storage.setItem(slot,JSON.stringify({key:draftKey(user,workspace.id),...clean,until}))
    return true
  }catch{return false}
}

export function readPreview(storage,key,now=Date.now()){
  try{
    const raw=storage.getItem(slot)
    if(!raw)return null
    const entry=JSON.parse(raw)
    if(key&&entry?.key===key&&entry.until<=now+lifetime&&entry.until>now){
      const draft=readDraft(raw,emptyDraft(),now)
      if(draft.step==='review'&&![draft.name,draft.city,draft.offer,draft.category].some(privateInput))return draft
    }
    clearPreview(storage)
  }catch{clearPreview(storage)}
  return null
}

// Preserve a reviewed registration (including its site choices) ahead of the
// short "what do you do?" path. The owner must still review and confirm.
export function resumeRegistration(storage,user,workspace,now=Date.now()){
  if(user?.workspaceRole!=='owner'||!workspace?.simpleSetup?.first||
    !workspace.simpleSetup.firstWebsite||workspace.guidedStart!=='local')return null
  const key=draftKey(user.id||user._id,workspace.id)
  return key?readPreview(storage,key,now):null
}

export function clearPreview(storage){
  pendingCover.clear()
  forgetWork(storage)
  try{storage.removeItem(slot)}catch{ /* Storage may be unavailable in private browsing. */ }
}
