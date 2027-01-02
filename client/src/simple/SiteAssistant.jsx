import LayoutBuild from '../v2/LayoutBuild'
import LayoutChoices from '../v2/LayoutChoices'
import {applyLayout} from '../v2/siteDirections.mjs'
import DesignPicker from './DesignPicker'
import {dress,designLabels} from './presentation.mjs'
import {usePreviewShop} from './usePreviewShop'
import {collectionWords,collectionDraft} from './collection.mjs'
import {marketText} from './marketText.mjs'
import {firstWords} from './firstWords.mjs'
import {detectTrade,trades} from './tradeDirections.mjs'
import {BusinessGoals,OrderOptions} from './BusinessTools'
import {designDraft,visualWords,visualVars,recommendVisual} from './businessStudio.mjs'
import {Direction,DesignCredit,CustomerRun} from './DesignStudio'
import {designWords,withRhythm} from './designStudio.mjs'
import {prepareImage} from '../siteTools.mjs'
import {sameSession} from '../sessionPolicy.mjs'
import CoverStudio from '../v2/CoverStudio'
import PageComposer from './PageComposer'
import DesignVoice from './DesignVoice'
import {ShopArt} from './StudioCover'
import {studioProfile,studioText} from './studio.mjs'
import StoreStart from './StoreStart'
import LaunchQuote from './LaunchQuote'
import CatalogueCapture from './CatalogueCapture'
import {appendLabels,pageLimit} from './catalogue.mjs'
import {Amphora,ListPlus,ChevronRight,Undo2} from 'lucide-react'
import api from '../src/services/api'
import {useEffect,useRef,useState} from 'react'
import CopyReview from './CopyReview'
import {applySuggestions} from './copyReview.mjs'
import CoverPhoto from './CoverPhoto'
import {coverWords} from './coverWords.mjs'
import {pendingCover} from './coverPhoto.mjs'
import {Check,ChevronDown,Sparkles,Store,Scissors,Coffee,HeartPulse,GraduationCap,Dumbbell,Shirt,Wrench} from 'lucide-react'
import {labels} from './copy.mjs'
import {applyLook,businessKind,library,withCopy,manualStore,shoppingLooks} from './styles.mjs'
import './assistant.css'

const icons={...Object.fromEntries(Object.keys(trades).map(k=>[k,Store])),craft:Amphora,retail:Store,beauty:Scissors,food:Coffee,care:HeartPulse,learn:GraduationCap,fitness:Dumbbell,fashion:Shirt,service:Wrench,other:Store}

export default function SiteAssistant({coverStudio,planOpen,quickEnquiry,coverKey,openStore,launch,done,studio,sandbox,history,manage,quotePilot,revision,b,setup,session,advanced,language,profile,Site,busy,note,save,edit,stored,registration,catalogueStart,live}) {
  const t=labels(language)
  const planner=setup.actionDesign
  const d=designLabels(language)
  const [override,setOverride]=useState(()=>!stored&&planner?profile.presentation||b.firstPresentation:null)
  const [planning,openPlanner]=useState(Boolean(planOpen))
  const [recent,remember]=useState(null)
  const offer=studio&&setup.designs
  const words=designWords(language)
  const v=visualWords(language)
  const access=studio?.visuals
  const priorStore=['manual','online'].includes(profile.website?.commerce?.mode)
  const legacy=priorStore&&!profile.website?.fulfillment
  const [collection,displayCollection]=useState(profile.website?.collection==='editorial')
  const ct=collectionWords(language)
  const [method,setMethod]=useState(()=>profile.website?.fulfillment||(legacy?undefined:'arrange'))
  const [advice,review]=useState(null)
  const [blend,toggle]=useState(null)
  const needsChoice=Boolean(advice&&blend===null)
  const [requestedTone,requestTone]=useState(null)
  function pick(i,requested){
    setOverride(null)
    requestTone(requested)
    select(i);setCopy(null)
    if(advice&&blend===null)toggle(true)
  }
  const [kind,setKind]=useState(()=>profile.industry||b.firstIndustry||(access&&detectTrade(b.category+' '+b.localOffer))||businessKind(b.category+' '+b.localOffer))
  const [selected,select]=useState(()=>stored?0:Math.max(0,library(kind,false).findIndex(look=>look.design===b.preferredDesign)))
  const [choosing,choose]=useState(!stored)
  const [more,showMore]=useState(false)
  const first=launch&&choosing&&!more
  const Icon=icons[kind]
  const [shop,setShop]=useState(()=>['manual','online'].includes(profile.website?.commerce?.mode)||Boolean(!stored&&advanced&&profile.website?.enabled&&b.siteChoices?.includes('orders')))
  const [preference,prefer]=useState('any')
  const [finish,setFinish]=useState(()=>profile.website?.finish||studio?.finishes.at(-1)||'classic')
  const seed=choosing?studioProfile(profile,studio,language,finish,b.siteChoices):profile
  const websiteOnly=b.entryChannel==='website'
  const canShop=!websiteOnly&&advanced&&seed.website?.enabled
  const [appointments,setAppointments]=useState(null)
  const booking=appointments??Boolean(seed.website?.booking)
  const configured=canShop&&appointments!==null?{...seed,website:{...seed.website,booking}}:seed
  const options=canShop?shoppingLooks(kind,shop):library(kind,seed.website?.enabled)
  const layoutName=look=>look.shopLayout==='fashion'?t.fashionLayout:look.shopLayout==='menu'?(kind==='food'?t.menuLayout:t.itemList):t.grocery
  function resetPicks(){
    setOverride(null);openPlanner(false)
    requestTone(null);setPicks(null);setAll(false);setFailed(false);setCopy(null);review(null);toggle(null)
  }
  const [picks,setPicks]=useState(null)
  const [all,setAll]=useState(false)
  const visible=all?options.map((_,i)=>i):(picks||[0,1,2])
  const [copy,setCopy]=useState(null)
  const [writing,setWriting]=useState(false)
  const [reviewing,setReviewing]=useState(false)
  const [failed,setFailed]=useState(false)
  const [balance,setBalance]=useState(setup.credits)
  const base=choosing?applyLook(manualStore({...configured,industry:kind,...(b.firstMark&&kind==='other'?{studioMark:b.firstMark}:{})},shop,advanced),options[selected],b.localOffer):profile
  const [capturing,capture]=useState(catalogueStart)
  const [extra,setExtra]=useState([])
  const picker=useRef(null)
  const customCover=Boolean(launch&&studio&&coverKey&&!stored&&!live&&!profile.photos?.length)
  const [photo,attach]=useState(()=>customCover?pendingCover.read(coverKey,session,b._id):'')
  useEffect(()=>{if(customCover)pendingCover.clear()},[customCover])
  const [framing,setFraming]=useState(false)
  const [reading,read]=useState(false)
  const [photoError,photoWarning]=useState(false)
  const wording=studioText(language)
  const preview=!choosing?base:copy?.approvedRows?applySuggestions(base,copy.approvedRows,advanced):withCopy(base,copy,advanced)
  const guided=quickEnquiry&&!stored&&!live&&!revision&&!preview.website?.enabled
  const designed=choosing&&(studio||guided)?{...preview,studioDesign:options[selected].design,
    ...(guided?{studioEnquiry:'quick',studioLanguage:language}:{}),
    ...(photo?{...(customCover?{studioFrame:'photo'}:{}),photos:[{src:photo,alt:b.name.slice(0,90)},...(preview.photos||[])]}:{})}:preview
  async function upload(event){
    const file=event.target.files?.[0]
    event.target.value=''
    if(!file||locked)return
    read(true);photoWarning(false)
    try{
      const src=await prepareImage(file,false)
      if(sameSession(session,localStorage.getItem('rankai_token')))attach(src)
    }catch{photoWarning(true)}
    finally{read(false)}
  }
  const draft=extra.length?appendLabels(designed,extra):designed
  const layout=choosing&&!first?designDraft(withRhythm(draft,advice,blend),access,selected,blend?advice?.visual:null,method,priorStore,requestedTone):draft
  const candidate=applyLayout(dress(choosing?collectionDraft(layout,collection,shop,studio):layout,override,access),choosing?copy?.picked:null)
  const storePreview=usePreviewShop(candidate.website?.collection?b._id:null,session,true)
  const resetList=()=>setExtra([])
  const locked=busy||writing||reviewing||reading||framing
  async function chooseWithAI(){
    if(locked||(!offer&&!confirm(t.shareDesign+' '+setup.designAI+'?')))return
    setWriting(true)
    setFailed(false)
    try{
      const styles=options.map(({layout,theme,design,shopLayout})=>({layout,theme,design,...(shop?{shopLayout}:{})}))
      const source=offer?{providers:offer.providers,...(access?{booking}:{})}:{provider:setup.designAI}
      const {data}=await api.post(offer?'/experience/simple/designs':'/experience/simple/styles',
        {businessId:b._id,kind,styles,preference,goal:shop?'shop':'enquiry',...source,consent:true},{expectedSession:session,timeout:30000})
      if(!sameSession(session,localStorage.getItem('rankai_token')))return
      if(offer){review(data.data);toggle(null)}
      setPicks(data.data.picks)
      // The recommendation changes the list. The owner selects a look explicitly.
      setAll(!offer&&!data.data.picks.includes(selected))
    } catch {setFailed(true)}
    finally {await refreshBalance()}
  }
  async function refreshBalance(){
    try {setBalance((await api.get('/experience/simple/credits',{expectedSession:session})).data)}
    catch {setBalance(null)}
    setWriting(false)
  }
  async function generate(){
    if(locked||!confirm(t.shareCopy+' '+setup.websiteAI+'?'))return
    setWriting(true)
    setFailed(false)
    try{
      const {data}=await api.post('/growth/'+b._id+'/website-draft',
        {language:({hi:'Hindi',hinglish:'Hinglish'})[language]||'English',style:base.website.design,requirements:b.localOffer,...(setup.writerChoice?{approval:{...setup.writerChoice,consent:true}}:{})},
        {expectedSession:session,timeout:35000})
      setCopy(data.data)
    }catch{setFailed(true)}
    finally{await refreshBalance()}
  }
  async function approve(page){
    if(locked||!sameSession(session,localStorage.getItem('rankai_token')))return
    if(!confirm(photo&&customCover?coverWords(language).approve:t.chooseSave))return
    if(await save('draft',page)){attach('');choose(false);resetPicks();resetList();return true}
  }
  return <section className="gs-designer" lang={language==='hi'?'hi':'en'}>
    {done&&<button type="button" className="gs-edit-site" disabled={locked} onClick={done}>{t.viewWebsite}</button>}
    <div className="gs-maker"><Sparkles size={18}/>{t.assistant}</div>
    <h2>{first?b.name:choosing?t.chooseLook:t.checkSite}</h2>
    {writing&&<LayoutBuild {...{language}} name={b.name} work={b.localOffer} items={profile.catalogue} store={shop}/>}
    {planner&&b.localOffer&&!capturing&&<>
     <button type="button" className="ap-open" disabled={locked} aria-expanded={planning} onClick={()=>openPlanner(!planning)}><Sparkles size={17}/>{d.edit}</button>
     {planning&&<DesignPicker key={b._id+language} businessId={b._id} name={b.name} work={b.localOffer} current={override||profile.presentation}
       provider={planner.provider} channel="website" recent={recent} remember={remember} {...{session,language}} disabled={locked} photo={photo||profile.photos?.[0]?.src}
       onPick={p=>{setOverride(p);openPlanner(false)}} refresh={refreshBalance}/>}
     {override&&<div className="ap-result" role="status">{d.applied}
      <button type="button" disabled={locked} onClick={()=>setOverride(null)}>{d.undo}</button>
     </div>}
    </>}
    {first&&<div className="gs-approval">
      <button type="button" disabled={locked} onClick={()=>showMore(true)}>{firstWords(language).choices}</button>
    </div>}
    {choosing&&!first&&<>
      {studio&&<DesignVoice key={kind+shop+language} {...{studio,language,session,options,visible,selected,finish,setFinish}} disabled={locked}
        currentTone={candidate.website?.visual?.tone} choose={(i,tone)=>{pick(i,tone);if(!visible.includes(i))setAll(true)}}/>}
      <div className="gs-industry"><Icon size={18}/><strong>{t[kind]}</strong>
        <label>{t.looks}<ChevronDown size={15}/><select aria-label={t.looks} value={kind} disabled={locked}
          onChange={e=>{setKind(e.target.value);select(0);resetPicks()}}>
          {Object.keys(icons).filter(k=>access||k===kind||!trades[k]).map(k=><option key={k} value={k}>{t[k]}</option>)}
        </select></label>
      </div>
      {access&&canShop&&<>
       <BusinessGoals {...{language,kind,shop,booking}} online={profile.website?.commerce?.mode==='online'}
        change={(sell,book)=>{setShop(sell);if(!sell)displayCollection(false);setAppointments(book);resetPicks();setAll(selected>2)}}
        disabled={locked} hint={t.recommend} shopHelp={profile.website?.commerce?.mode==='online'?null:t.shopHelp}/>
       {shop&&<OrderOptions value={method} choose={setMethod} disabled={locked} {...{language,legacy}}/>}
      </>}
      {!access&&canShop&&profile.website?.commerce?.mode!=='online'&&<div className="gs-goal">
        <strong>{t.storeGoal}</strong>
        <div>{[false,true].map(store=><button type="button" key={String(store)} aria-pressed={store===shop}
          disabled={locked} onClick={()=>{setShop(store);if(!store)displayCollection(false);resetPicks();setAll(selected>2)}}>
          {store===shop&&<Check size={15}/>}{store?t.storeChoice:t.leadChoice}</button>)}</div>
        {shop&&<p>{t.shopHelp}</p>}
      </div>}
      {!access&&canShop&&(booking||appointments!==null||['care','beauty','fitness','service','learn'].includes(kind))&&<div className="gs-goal gs-appointments">
        <strong>{t.bookingGoal}</strong>
        <div>{[false,true].map(value=><button type="button" key={String(value)} aria-pressed={value===booking}
          disabled={locked} onClick={()=>setAppointments(value)}>
          {booking===value&&<Check size={15}/>}{value?t.bookingYes:t.bookingNo}</button>)}</div>
        {booking&&<p>{t.bookingHelp}</p>}
      </div>}
      {(offer||setup.designAI)&&<label className="gs-preference">{t.styleChoice}
        <select value={preference} disabled={locked} onChange={e=>{prefer(e.target.value);resetPicks();setAll(selected>2)}}>
          <option value="any">{t.flexible}</option>
          {['Modern','Editorial','Elegant'].map(key=><option key={key} value={key}>{t[key]}</option>)}
        </select>
      </label>}
      {offer&&<Direction {...{offer,advice,blend,toggle,balance,writing}} disabled={locked} t={words} request={chooseWithAI}/>}
      {blend&&advice?.visual&&<p role="status">{v.model}</p>}
      <div className={'gs-templates'+(offer?' ds-ranked':'')}>
        {visible.map(i=>{
          const look=options[i]
          const visual=access&&draft.website?.enabled&&(i===selected?candidate.website.visual:recommendVisual({...draft,theme:look.theme},access,i))
          return <button type="button" key={look.theme+look.design} aria-pressed={!needsChoice&&i===selected} disabled={locked}
          onClick={()=>pick(i)}>
          {studio?<span className="gs-mini ds-designed" data-scene={visual?.scene} style={visualVars(visual)} data-layout={shop?look.shopLayout:undefined} data-style={look.design} data-ink={look.theme}>
            {(offer||visual)&&designed.photos?.[0]?<img src={designed.photos[0].src} alt=""/>:<ShopArt detailed={!!visual} mark={designed.studioMark} kind={kind} style={look.design}/>}<span>{b.name}</span><small>{b.city}</small></span>:
          <span className="gs-mini" data-shop={shop?look.shopLayout:undefined} data-style={look.design} data-ink={look.theme}>
            <span><Icon size={18}/>{b.name}</span><small>{b.city}</small>
            <span aria-hidden="true"><i/><i/><i/></span>
          </span>}
          <strong>{shop?layoutName(look):t[look.design]}{!needsChoice&&i===selected&&<Check size={16}/>}</strong>
          {advice?<DesignCredit advice={advice} index={i} t={words}/>:picks?.includes(i)?<small>AI #{picks.indexOf(i)+1}</small>:!picks&&i===0?<small>{t.recommend}</small>:null}
        </button>})}
      </div>
    </>}
    {choosing&&studio?.collection&&canShop&&<div className="gs-goal cc-choose">
      <strong>{ct.layout}</strong>
      <div><button type="button" aria-pressed={!collection} disabled={locked}
       onClick={()=>displayCollection(false)}>{ct.original}</button>
      <button type="button" aria-pressed={collection} disabled={locked} onClick={()=>{
        if(!shop){setShop(true);resetPicks()}
        displayCollection(true)
      }}>{ct.collection}</button></div>
      <p>{ct.explain}</p>
    </div>}
    {choosing&&customCover&&<CoverPhoto {...{language,session,photo}} change={attach} lock={setFraming} disabled={busy||writing||reviewing}/>}
    {choosing&&!customCover&&studio&&(profile.photos?.length||0)<5&&<div className="ds-photo">
      <input hidden type="file" ref={picker} accept="image/jpeg,image/png,image/webp" onChange={upload}/>
      <button type="button" disabled={locked} onClick={()=>photo?attach(''):picker.current.click()}>
        {reading?t.loading:photo?wording.remove:wording.cover}
      </button>
      <small role="status">{photoError?wording.photoError:wording.photoHint}</small>
    </div>}
    {choosing&&setup.copyReview&&base.website?.enabled&&!needsChoice&&<CopyReview
     key={JSON.stringify([b._id,kind,selected,shop,language,setup.websiteAI])}
     {...{b,language,advanced,session,locked}} p={base} provider={setup.websiteAI} choice={setup.writerChoice} lock={setReviewing}
     credits={balance} refresh={refreshBalance} undoable apply={(approvedRows,picked)=>setCopy({approvedRows,picked})}
     undo={copy?()=>setCopy(null):null}/>}
    {choosing&&!first&&<div className="gs-approval">
      {options.length>3&&<button type="button" disabled={locked} onClick={()=>setAll(!all)}>{all?t.shortlist:t.allStyles}</button>}
      {balance&&(offer||setup.websiteAI||setup.designAI)&&<small>{t.credits} {balance.remaining} / {balance.limit}</small>}
      {!offer&&setup.designAI&&!picks&&<button type="button" disabled={locked||!balance?.remaining} onClick={chooseWithAI}>{writing?t.loading:t.rankStyles}</button>}
      {!setup.copyReview&&setup.websiteAI&&base.website?.enabled&&(copy?<><p>{t.reviewCopy}</p>
         <LayoutChoices layouts={copy.layouts} selected={copy.picked} pick={picked=>setCopy({...copy,picked})} language={language} headline={copy.headline} disabled={locked}/><button type="button" onClick={()=>setCopy(null)} disabled={locked}>{t.skipCopy}</button></>:
        <button type="button" disabled={locked||!balance?.remaining} onClick={generate}>{writing?t.loading:t.makeCopy}</button>)}
      {failed&&<p role="alert">{t.unavailableCopy}</p>}
    </div>}
    {extra.length?<div className="gs-new" role="status">
      <strong>{t.listPreview}</strong><p>{extra.join(' · ')}</p>
      <button type="button" onClick={resetList} disabled={locked}><Undo2 size={16}/>{t.undoList}</button>
    </div>:designed.catalogue.length<pageLimit?<button type="button" className="gs-add-button" disabled={locked} onClick={()=>capture(true)}>
      <ListPlus size={23}/><span>{websiteOnly?t.addServices:t.addList}<small>{t.addHint}</small></span><ChevronRight size={18}/>
    </button>:<p>{t.listFull}</p>}
    {capturing&&designed.catalogue.length<pageLimit&&<CatalogueCapture existing={designed.catalogue} t={t} session={session}
      language={language} close={()=>capture(false)} apply={names=>{setExtra(names);capture(false)}}/>}
    <p>{choosing||override||extra.length?t.siteSafety:t.savedPage}</p>
    {!choosing&&studio&&<p>{studioText(language)[studio.plan]}</p>}
    {openStore&&!choosing&&!override&&!live&&!extra.length&&!capturing&&<button type="button" className="gs-add-button gs-open-market"
     disabled={locked} onClick={openStore}>
      <Store size={23}/><span>{marketText(language).useStore}<small>{marketText(language).noHosting}</small></span><ChevronRight size={18}/>
    </button>}
    {!first&&offer&&choosing&&!needsChoice&&<CustomerRun p={candidate} shop={shop} booking={access&&booking} t={{...words,...v}} key={kind+selected+shop+booking+candidate.catalogue.length}/>}
    {!first&&!needsChoice&&!capturing&&<CoverStudio profile={candidate} access={coverStudio} {...{language,session}} business={b._id} apply={edit} disabled={locked}/>}
    {!first&&studio?.editor&&candidate.website?.enabled&&!needsChoice&&!capturing&&<PageComposer access={access} business={b._id} key={revision} limit={studio.pages} {...{candidate,language,session,Site,locked,note}} commit={approve}/>}
    <div className="gs-full-site"><Site key={kind+selected} p={candidate} storePreview={storePreview}/></div>
    <div className="gs-approval">
      {choosing||override||extra.length?<button type="button" disabled={locked||needsChoice} className="gs-save" onClick={()=>approve(candidate)}>{busy?t.loading:t.approvePage}</button>:
        <>
          <button type="button" disabled={locked} onClick={()=>{setMethod(profile.website?.fulfillment||(legacy?undefined:'arrange'));choose(true)}}>{t.chooseLook}</button>
          {!live&&canShop&&shop&&<StoreStart business={b._id} names={profile.catalogue} {...{manage,session,t}} disabled={locked}/>}
          {!live&&quotePilot&&<LaunchQuote key={revision} blocked={Boolean(registration)} business={b._id} {...{session,revision,language}} disabled={locked}/>}
          {!live&&sandbox}
          {!live&&(registration||<button type="button" disabled={locked} className="gs-save" onClick={()=>save('publish')}>{t.continuePage}</button>)}
        </>}
      <button type="button" disabled={locked||needsChoice} onClick={()=>edit(candidate)}>{t.changePage}</button>
      {stored&&!choosing&&!override&&!extra.length&&!capturing&&!catalogueStart&&!writing&&!reviewing&&history}
      {note&&<p role="status">{note}</p>}
    </div>
  </section>
}
