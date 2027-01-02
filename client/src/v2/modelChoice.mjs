export const labels={gemini:'Google Gemini',openai:'OpenAI',claude:'Anthropic Claude',perplexity:'Perplexity'}
export const chosenModel=(options,selected)=>options?.find(x=>x.provider===selected)||options?.[0]
export function approveModel(options,selected,purpose){
 const choice=chosenModel(options,selected)
 if(!options)return {}
 if(!choice||!window.confirm('Use one AI request with '+labels[choice.provider]+'? '+purpose+' Review the result before using it.'))return null
 return {approval:{provider:choice.provider,version:choice.version,consent:true}}
}

export function setupApproval(choice,language,facts,confirm=window.confirm){
 if(!choice)return {}
 const label=labels[choice.provider]
 const question={
  hi:'इन जानकारियों से सुझाव लेने के लिए '+label+' को भेजें? एक AI क्रेडिट लगेगा।',
  hinglish:'Suggestions ke liye ye details '+label+' ko bhejein? Ek AI credit lagega.',
  en:'Share these details with '+label+' for setup suggestions? This uses one AI credit.'
 }
 if(!label||!confirm([question[language]||question.en,...facts].join('\n')))return null
 return {approval:{provider:choice.provider,version:choice.version,consent:true}}
}
