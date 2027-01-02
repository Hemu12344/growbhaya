export function shopAction(home,canSee){
  if(home.commerce&&home.returns&&canSee('presence'))return 'returns'
  if(home.commerce&&home.orders&&canSee('presence'))return 'orders'
  if(home.enquiries&&canSee('leads'))return 'enquiries'
  if(home.commerce&&home.outOfStock&&canSee('presence'))return 'outOfStock'
  if(!canSee('presence'))return ''
  if(home.catalogue.status==='new'){
    if(home.store&&home.commerce&&home.activeItems===0)return 'stock'
    if(home.site==='draft')return 'resumeSite'
    if(home.site==='live')return 'liveSite'
    if(home.startWith==='store')return 'new'
    if(home.startWith==='website'||home.plan&&home.plan!=='Trial')return 'buildSite'
  }
  return home.catalogue.status
}
export function shopLinks(home,canSee){
  const options=[
    ['market','presence','market'],[home.site==='new'?'website':'viewWebsite','presence'],
    ['customers','leads'],['reach','scans'],
    ...(home.commerce?[['orders','presence','orders'],['products','presence','products']]:[]),
    ['addList','presence','catalogue'],['grow','growth'],['post','content'],['reviews','reputation'],
  ]
  return options.filter(([,page])=>canSee(page))
}

// Intent helps order shortcuts. It cannot enable a booking or checkout.
export function deskActions(home,canSee){
 if(!home.design||!canSee('presence'))return []
 const store=home.design.channel==='store'
 const commerce=home.commerce&&home.store&&!store
 const customers=['customers','leads']
 const rows=[['editor','presence',store?'market':'visual']]
 if(commerce)rows.push(['orders','presence','orders'],['products','presence','products'])
 else if(store)rows.push(['market','presence','market'],customers)
 else{
  if(home.commerce&&home.design.booking)rows.push(['appointments','presence','appointments'])
  rows.push(customers)
  if(home.site==='draft')rows.push(['catalogue','presence','catalogue'])
  rows.push(['website','presence'])
 }
 return rows.filter(([,page])=>canSee(page)).slice(0,3)
}
