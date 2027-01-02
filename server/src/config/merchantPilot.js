export function enrolled(id, value, env=process.env) {
  const ids=(value||'').split(',').map(s=>s.trim())
  return /^[0-9a-f]{24}$/i.test(String(id)) &&
    (ids.includes(String(id)) || (env.NODE_ENV==='test' && ids.includes('*')))
}

export const deliveryUpdatesEnabled=(id,env=process.env)=>enrolled(id,env.STORE_DELIVERY_UPDATES_WORKSPACES,env)
export const quoteEnabled=(id,env=process.env)=>['development','test','staging'].includes(env.NODE_ENV) &&
  enrolled(id,env.MANAGED_QUOTE_WORKSPACES,env)
export const monthlyQuoteEnabled=(id,env=process.env)=>quoteEnabled(id,env)&&
  enrolled(id,env.MANAGED_MONTHLY_QUOTE_WORKSPACES,env)
