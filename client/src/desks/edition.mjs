export const palettes={lagoon:'#145854',indigo:'#403c91',wine:'#79334c'}
export const inkFor=theme=>Object.hasOwn(palettes,theme)?palettes[theme]:palettes.lagoon
export function completedWork(rows){
  return (rows||[]).reduce((n,row)=>n+row.count,0)
}
export const utc=value=>new Date(value).toISOString().slice(0,16).replace('T',' ')+' UTC'
export function editionSelection(row,studio,prepared){
  if(!row||!studio?.draft||!prepared)return row
  return {...row,...studio.draft,needsCheck:studio.checkRequired&&!studio.checkedAt}
}
