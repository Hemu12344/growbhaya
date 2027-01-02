// A public selection is a hint. The buyer reviews it and the server validates the
// original enquiry schema. No prices, names, authorisation or private IDs travel.
const validSlug = slug => typeof slug === 'string' && /^[a-f0-9]{32}$/.test(slug)
const validVersion = version => Number.isSafeInteger(version) && version > 0

export function unpackSelection(hash, slug, version, size) {
  if (typeof hash !== 'string' || !hash.startsWith('#pick=')) return null
  const prefix = '#pick=' + slug + '.' + version + '.'
  if (!validSlug(slug) || !validVersion(version) || hash.length > 110 || !hash.startsWith(prefix) ||
      !Number.isInteger(size) || size < 1 || size > 100) return false
  const pairs = hash.slice(prefix.length).split('.')
  if (pairs.length > 8) return false
  const counts = {}
  for (const pair of pairs) {
    if (!/^(0|[1-9]\d?)x[1-9]\d?$/.test(pair)) return false
    const [index,quantity] = pair.split('x').map(Number)
    if (index >= size || Object.hasOwn(counts,index)) return false
    counts[index] = quantity
  }
  return counts
}

export function selectionHash(counts, slug, version, size) {
  const pairs = Object.entries(counts).map(([index,qty]) => index+'x'+qty)
  const hash = '#pick='+slug+'.'+version+'.'+pairs.join('.')
  return unpackSelection(hash,slug,version,size) ? hash : ''
}

export function selectionTotal(items, counts) {
  const entries = Object.entries(counts)
  if (!entries.length || entries.some(([i])=>!Number.isSafeInteger(items[i]?.price))) return null
  return entries.reduce((sum,[i,qty])=>sum+qty*items[i].price,0)
}

export function changeSelection(counts,index,delta) {
  const qty = (counts[index]||0)+delta
  if (qty > 99 || qty < 0 || (!counts[index] && Object.keys(counts).length >= 8)) return counts
  const next = {...counts,[index]:qty}
  if (!qty) delete next[index]
  return next
}
