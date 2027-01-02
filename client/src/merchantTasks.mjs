export function packingList(orders) {
 const rows = new Map()
 for (const order of orders) {
  if (order.refundPending || order.refundedMinor || order.testOrder || order.status !== 'confirmed' ||
      (order.deliveryProgress || 'preparing') !== 'preparing' ||
      order.paymentStatus === 'refunded' || order.paymentMode === 'test' ||
      (order.paymentMode === 'live' && order.paymentStatus !== 'paid')) continue
  for (const item of order.items) {
   const key = JSON.stringify([item.productId,item.sku,item.name,item.variantLabel])
   const row = rows.get(key) || {...item,key,quantity:0}
   row.quantity += item.quantity
   rows.set(key,row)
  }
 }
 return [...rows.values()].sort((a,b)=>a.name.localeCompare(b.name))
}

export function followUp(lead, day) {
 if (['Won','Lost'].includes(lead.stage)) return ''
 if (!lead.nextDate) return 'Unscheduled'
 if (lead.nextDate < day) return 'Overdue'
 return lead.nextDate === day ? 'Today' : 'Upcoming'
}

export function opportunities(items, priority, query) {
 const rank = {critical:0,high:1,medium:2,low:3}
 const level = item => (item.priority || 'medium').toLowerCase()
 return items.filter(item => (priority === 'all' || level(item) === priority) &&
  [item.title,item.category,item.description,...(item.actionItems || [])].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  .sort((a,b)=>(rank[level(a)] ?? 4)-(rank[level(b)] ?? 4))
}
