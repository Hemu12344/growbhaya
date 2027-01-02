// Server-validated INR strings. Compare records with both entries only.
// A missing amount is different from a zero entered by the owner.
export function paise(value){
 if(!/^(0|[1-9]\d{0,5})(\.\d{1,2})?$/.test(value))return null
 const [whole,fraction='']=value.split('.')
 return Number(whole)*100+Number(fraction.padEnd(2,'0'))
}
export function difference(rows,a,b){
 const result=new Map()
 let total=0
 if(a!==''&&b!==''&&a!==b)for(const row of rows){
  const first=paise(row.values[a]),second=paise(row.values[b])
  if(first===null||second===null)continue
  result.set(row.id,first-second)
  total+=first-second
 }
 return {result,total}
}
