// Allow-list exported text. No query terms, raw answers, identifiers, drafts, scripts or requests.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const fmt=n=>n==null?'—':n.toLocaleString('en-IN',{maximumFractionDigits:2})
const span=p=>p.start+' – '+p.end
export function searchSummary({property='',report,rivals,history=[],t=(en)=>en}){
 const {current,previous}=report
 const tr=(values,cell='td')=>'<tr>'+values.map(v=>'<'+cell+'>'+escape(v)+'</'+cell+'>').join('')+'</tr>'
 const table=(head,rows)=>'<table><thead>'+tr(head,'th')+'</thead><tbody>'+rows.map(r=>tr(r)).join('')+'</tbody></table>'
 const title=t('Search performance','सर्च रिपोर्ट','Search report')
 const h=name=>'<h2>'+escape(name)+'</h2>'
 const p=text=>'<p>'+escape(text)+'</p>'
 const dates=t('Dates','दिनांक','Dates'),clicks=t('Clicks','क्लिक','Clicks'),views=t('Impressions','इंप्रेशन','Impressions')
 const totals=r=>[span(r),fmt(r.totals?.clicks),fmt(r.totals?.impressions)]
 let body='<small>GROWBHAYA / '+(report.source==='google'?'GOOGLE API':'OWNER CSV')+' · PT</small><h1>'+escape(title)+'</h1>'+p(property)
 body+=table([dates,clicks,views,'CTR (%)',t('Avg. position','औसत स्थान','Avg. position')],[current,previous].map(r=>[...totals(r),fmt(r.totals?.ctr),fmt(r.totals?.position)]))
 body+=p(t('Dashes indicate incomplete or unavailable measurements. A lower position number is better.','अधूरे या अनुपलब्ध आँकड़े खाली हैं। स्थान में कम संख्या बेहतर है।','Dash matlab data adhura ya unavailable. Position mein chhota number behtar hai.'))
 if(rivals?.own?.total){
  body+=h(t('AI answer samples','AI जवाबों के नमूने','AI answer samples'))
  body+=p(t('Mentions in unbranded questions. One answer can name several businesses.','बिना ब्रांड के सवाल। एक जवाब में कई नाम हो सकते हैं।','Unbranded sawaal. Ek answer mein kai names aa sakte hain.'))
  body+=table([t('Business','व्यवसाय','Business'),t('Mentions','ज़िक्र','Mentions'),t('Without you','आपके बिना','Aapke bina')],
    [rivals.own,...rivals.rivals].map(r=>[r.name||t('Your business','आपका व्यवसाय','Aapka business'),r.mentions+' / '+r.total,fmt(r.missed)]))
  if(rivals.capped)body+=p(t('Limited to the latest 20 completed scans.','केवल 20 नए स्कैन।','Sirf latest 20 scans.'))
 }
 for(const row of history.filter(v=>v.status==='verified'&&v.impact?.comparable)){
  body+=h(t('Verified change','पुष्ट बदलाव','Verified change')+' · '+row.title)
  body+=table([dates,clicks,views],[totals(row.impact.before),totals(row.impact.after)])
 }
 body+=p(t('Site-wide traffic may change for many reasons. The figures do not establish causation.','पूरी साइट के ट्रैफ़िक में बदलाव के कई कारण हो सकते हैं।','Site traffic badalne ke kai reasons ho sakte hain.'))
 return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\'"><title>Growbhaya · '+escape(title)+'</title><style>body{font:16px/1.55 system-ui;color:#102544;padding:4vw;max-width:900px;margin:auto;overflow-wrap:anywhere}small{font-weight:700;color:#11675d;letter-spacing:.12em}h1{font-size:clamp(26px,5vw,45px);letter-spacing:-.04em;margin:.4em 0}h2{margin:1.6em 0 .2em;break-after:avoid}p{font-size:14px;color:#40506a}table{border-collapse:collapse;width:100%;font-size:clamp(11px,2.5vw,15px);font-variant-numeric:tabular-nums;table-layout:fixed}tr{break-inside:avoid}td,th{text-align:right;border-bottom:1px solid #d4dee8;padding:12px 1%}th{background:#eff5fa}td:first-child,th:first-child{text-align:left;width:28%}</style><main>'+body+'</main>'
}
export function downloadSummary(data){
 const link=document.createElement('a')
 link.download='Growbhaya-'+data.report.end+'.html'
 link.href=URL.createObjectURL(new Blob([searchSummary(data)],{type:'text/html;charset=utf-8'}))
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
