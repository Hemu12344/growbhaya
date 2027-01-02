import test from 'node:test'
import assert from 'node:assert/strict'
import {storePages,pageLimit} from '../src/services/storePages.js'
import {shopHtml} from '../src/services/shopDocument.js'
const page={slug:'page-stories',title:'Our stories',intro:'Meet the shop',description:'Handmade ceramics & gifts',
 look:'folio',palette:'clay',blocks:[{kind:'story',heading:'Mitti',body:'Handmade in Jaipur'}]}
test('page schema reserves core paths and forbids untrusted markup, raw links, unsupported blocks and duplicate slugs',()=>{
 assert.ok(storePages.safeParse([page]).success)
 for(const edit of [{slug:'cart'},{slug:'page-../contact'},{slug:'page-shop?'},{title:'<script>'},{intro:'<style>'},
   {blocks:[]},{blocks:[{kind:'html',heading:'Sale'}]},{blocks:[{...page.blocks[0],link:'https://example.com'}]},
   {category:'<script>'},{category:'x'.repeat(81)},{photo:5},{palette:'#fafafa'},{blocks:Array(9).fill(page.blocks[0])}]){
  assert.equal(storePages.safeParse([{...page,...edit}]).success,false)
 }
 assert.equal(storePages.safeParse([page,page]).success,false)
})
test('local pilots require an active paid workspace and all three exact opt-ins',()=>{
 const id='a'.repeat(24),w={_id:id,status:'active',plan:'growth',billingMode:'manual',guidedStart:'local',paidEndsAt:new Date(Date.now()+3600000)}
 const env={NODE_ENV:'production',SIMPLE_SETUP_WORKSPACES:id,STORE_EDITOR_WORKSPACES:id,STORE_PAGES_WORKSPACES:id}
 for(const [plan,limit] of Object.entries({trial:0,starter:1,growth:4,agency:8,enterprise:12}))assert.equal(pageLimit({...w,plan},env),limit)
 for(const test of [{_id:'b'.repeat(24)},{guidedStart:'web'},{status:'suspended'},{paidEndsAt:new Date(0)}])assert.equal(pageLimit({...w,...test},env),0)
 for(const flag of [{SIMPLE_SETUP_WORKSPACES:''},{STORE_EDITOR_WORKSPACES:''},{STORE_PAGES_WORKSPACES:'*'},{LOCAL_STUDIO_ENABLED:'false'}])assert.equal(pageLimit(w,{...env,...flag}),0)
})
test('canonical page document and links use only the given public profile and escape all merchant copy',()=>{
 const shell='<head><title>Shop</title><meta name="description" content=""></head><div id="root"></div>'
 const p={name:'Clay & Stone',location:'Jaipur',catalogue:['Cup'],website:{enabled:true,pages:[page]}}
 const doc=shopHtml(shell,p,'clay',true,page.slug)
 assert.match(doc,/rel="canonical" href="https:\/\/www.growbhaya.com\/p\/clay\/page-stories"/)
 assert.match(doc,/Handmade ceramics &amp; gifts/)
 assert.match(doc,/Handmade in Jaipur/)
 assert.match(doc,/WebPage/)
 const store={...p,prices:['archived price'],website:{enabled:true,pages:[{...page,blocks:[{kind:'catalogue',heading:'Shop'}]}]}}
 const storefront=shopHtml(shell,store,'clay',true,page.slug)
 assert.match(storefront,/href="https:\/\/www.growbhaya.com\/p\/clay\/shop"/)
 assert.doesNotMatch(storefront,/archived price/)
 assert.match(shopHtml(shell,store,'clay',false,page.slug),/archived price/)
 assert.match(shopHtml(shell,p,'clay',false),/page-stories/)
 assert.equal(shopHtml(shell,p,'clay',false,'page-unknown'),null)
 assert.doesNotMatch(shopHtml(shell,{...p,name:'</script><img src=x>'},'clay',true,page.slug),/<img src=x>/)
})
