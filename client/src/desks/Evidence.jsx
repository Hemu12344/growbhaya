import {providerLabel} from './portfolio.mjs'
import './evidence.css'

// Show sample sizes instead of comparing percentages from different questions.
export default function Evidence({data,t}){
  return <div className="ga-evidence">
    <strong>{t('Mentions by provider','हर प्रदाता में ज़िक्र','Provider ke hisaab se mentions')}</strong>
    <div>{data.providers.map(row=><section key={row.provider}>
      <b>{providerLabel(row.provider)}</b>
      <span>{row.hits} / {row.answers}</span>
      <small>{row.grounded} {t('search-grounded','खोज आधारित','search se')} · {row.latest}</small>
    </section>)}</div>
    <small>{t('Only providers with usable answers are shown. The questions can differ.',
      'केवल मान्य जवाब देने वाले प्रदाता दिखते हैं। सवाल अलग हो सकते हैं।',
      'Sirf valid answers wale providers dikhte hain. Sawaal alag ho sakte hain.')}</small>
  </div>
}
