import {deskActions} from '../src/simple/merchantHome.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {dress,validPresentation,validSet,localChoices,designLabels,fields} from '../src/simple/presentation.mjs'
import {readWork,saveWork} from '../src/simple/firstWebsite.mjs'
import {enquiryGuide} from '../src/simple/enquiryGuide.mjs'
const work='We repair astronomical instruments'
const choice=localChoices(work,'website')[0]
test('any line of work gets three editable options, with a different lead for different goals',()=>{
 for(const [text,goal] of [[work,'estimate'],['We rent astronomical instruments','dates'],['Wholesale optics','bulk'],
  ['फोटो और पोर्टफोलियो','portfolio'],['जाँच के लिए बुकिंग','visit'],['Raag sikhata hoon','consult']]){
  const options=localChoices(text,'website')
  assert.ok(validSet(options))
  assert.equal(options[0].intent,goal)
  assert.deepEqual(options,localChoices(text,'website'))
 }
 assert.equal(localChoices('Bioacoustic archive','store')[0].intent,'browse')
 assert.ok(!validSet([choice,choice,choice]))
 for(const lang of ['en','hi','hinglish']){
  const t=designLabels(lang)
  for(const key of Object.keys(fields).filter(k=>k!=='design'))for(const option of fields[key])assert.ok(t[option])
 }
})
test('offline suggestions distinguish ordinary words from booking, rental and quote requests',()=>{
 for(const work of ['किराना का सामान बेचता हूं','किराना स्टोर']){
  assert.equal(localChoices(work,'store')[0].intent,'browse')
 }
 for(const work of ['I teach different forms of music','Updates for parents','Customer success training','Current accounts','Bookkeeping for visitors']){
  assert.equal(localChoices(work,'website')[0].intent,'consult')
 }
 for(const work of ['Tent rentals','Renting a studio','Kiraye par telescope','किराए पर घर','स्कूटर किराये पर','किराया']){
  assert.equal(localChoices(work,'website')[0].intent,'dates')
 }
 assert.equal(localChoices('Customised glassware','website')[0].intent,'estimate')
 assert.equal(localChoices('Clinic appointments','website')[0].intent,'visit')
})
test('personalized enquiry text and localized prompts reach the buyer',()=>{
 const p={studioLanguage:'hi',industry:'other',presentation:{...choice,invitation:'सर्वे का खर्च पूछें'}}
 assert.equal(enquiryGuide(p).action,p.presentation.invitation)
 assert.match(enquiryGuide(p).questions[0],/खर्च/)
 assert.match(enquiryGuide({...p,studioLanguage:'hinglish',presentation:{...choice,intent:'dates'}}).questions[0],/dates/)
 assert.ok(!validPresentation({...choice,invitation:'Call 800'}))
 assert.ok(!validPresentation({...choice,invitation:'<img>'}))
})
test('draft styling preserves assets, manual copy, private sections, ordering rights and plan controls',()=>{
 const p={photos:[{src:'local'}],catalogue:['Lens'],prices:['₹500'],website:{enabled:true,cta:'Keep this',hiddenSections:['Gallery'],
  commerce:{mode:'manual'},visual:{photo:0},booking:false}}
 const access={scene:['poster'],tone:['pine'],frame:['soft'],font:['clean'],focus:['center'],motion:['still']}
 const styled=dress(p,{...choice,first:'Gallery',frame:'cut'},access)
 assert.deepEqual(styled.website.visual,{photo:0,scene:'poster',tone:'pine',frame:'soft',font:'clean',focus:'center',motion:'still'})
 assert.equal(styled.website.sectionOrder[0],'Gallery')
 assert.deepEqual(styled.website.hiddenSections,['Gallery'])
 assert.equal(styled.website.cta,p.website.cta)
 assert.equal(styled.website.commerce,p.website.commerce)
 assert.equal(styled.website.booking,false)
 assert.equal(styled.photos,p.photos)
 assert.equal(styled.prices,p.prices)
 assert.equal(p.website.sectionOrder,undefined)
 const legacy={website:{enabled:true,commerce:{mode:'online'}}}
 assert.equal(dress(legacy,choice).website.sectionOrder,undefined)
 assert.equal(dress({},choice).website,undefined)
 assert.equal(dress(p,{...choice,publish:true}),p)
})
test('only the matching workspace and selected design can resume an onboarding preview',()=>{
 let value
 const storage={setItem:(_,v)=>{value=v},getItem:()=>value,removeItem:()=>{value=null}}
 const setup={work,family:'other',design:choice.design,presentation:choice,channel:'store'}
 assert.ok(saveWork(storage,'first',setup))
 assert.deepEqual(readWork(storage,'first').presentation,choice)
 assert.ok(!readWork(storage,'other')?.presentation)
 for(const presentation of [{...choice,design:'Elegant'},{...choice,price:1}]){
  saveWork(storage,'first',{...setup,presentation})
  assert.ok(!readWork(storage,'first').presentation)
 }
})

test('daily work follows actual commerce and booking settings even when the design suggests another goal',()=>{
 const home={site:'draft',design:{channel:'website',style:{intent:'visit'}}}
 const ids=state=>deskActions(state,()=>true).map(row=>row[0])
 assert.deepEqual(ids(home),['editor','customers','catalogue'])
 assert.deepEqual(ids({...home,commerce:true,design:{...home.design,booking:true}}),['editor','appointments','customers'])
 assert.deepEqual(ids({...home,commerce:true,store:true}),['editor','orders','products'])
 assert.deepEqual(ids({...home,design:{channel:'store'}}),['editor','market','customers'])
 assert.deepEqual(deskActions(home,()=>false),[])
 assert.deepEqual(deskActions(home,key=>key!=='leads').map(row=>row[0]),['editor','catalogue','website'])
})

test('store presentation keeps approved art, spacing and header choices without catalogue writes',()=>{
 const planned={...choice,cover:'showcase',spacing:'airy',art:'craft'}
 assert.ok(validPresentation(planned))
 for(const change of [{cover:'custom'},{art:'https://example.org/'},{spacing:34},{price:100},{items:[]}]){
  assert.ok(!validPresentation({...planned,...change}))
 }
 const page={catalogue:['Studio session'],prices:['500'],website:{enabled:false}}
 const result=dress(page,planned)
 assert.deepEqual(result.presentation,planned)
 assert.equal(page.prices,result.prices)
 assert.equal(page.catalogue,result.catalogue)
})
