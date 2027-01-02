import {budgeted} from '../../aiSpend.js'

import OpenAI from 'openai'
import BaseAIProvider from './base.provider.js'

class OpenAIProvider extends BaseAIProvider {
constructor() {
super('openai')

if (!process.env.OPENAI_API_KEY) {
throw new Error('OPENAI_API_KEY is missing')
}

this.model = process.env.OPENAI_MODEL
if (!this.model) throw new Error('OPENAI_MODEL must be configured')

this.client = new OpenAI({
apiKey: process.env.OPENAI_API_KEY,
timeout: this.timeoutMs,
maxRetries: 0,
})
}

async generateResponse(prompt) {
if (typeof prompt !== 'string' || !prompt.trim()) {
throw new Error('A valid prompt is required')
}

return this.executeWithRetry(async (signal) => {
const groundingEnabled =
process.env.AI_WEB_GROUNDING === 'true'

const response = await budgeted({provider:this.providerName,model:this.model,prompt,
  maxOutput:2000,action:'scan',grounded:groundingEnabled},()=>this.client.responses.create({
model: this.model,
input: prompt.trim(),
store: false,
max_output_tokens: 2000,
...(groundingEnabled
? {
tools: [{ type: 'web_search' }],
}
: {}),
}, {signal}))

const text = response.output_text

if (typeof text !== 'string' || !text.trim()) {
throw new Error('OpenAI returned an empty response')
}

const sources = []

for (const outputItem of response.output || []) {
if (outputItem.type !== 'message') continue

for (const contentItem of outputItem.content || []) {
if (contentItem.type !== 'output_text') continue

for (const annotation of contentItem.annotations || []) {
if (
annotation.type !== 'url_citation' ||
typeof annotation.url !== 'string'
) {
continue
}

sources.push({
url: annotation.url,
title: annotation.title || null,
sourceType: 'provider_citation',
citationType: 'openai_url_citation',
startIndex: annotation.start_index ?? null,
endIndex: annotation.end_index ?? null,
})
}
}
}

const uniqueSources = [
...new Map(
sources.map((source) => [source.url, source])
).values(),
]

return {
provider: this.providerName,
text: text.trim(),
model: response.model || this.model,
sources: uniqueSources,
evidenceType: uniqueSources.length
? 'search_grounded'
: 'ai_generated',
usage: response.usage
? {
inputTokens: response.usage.input_tokens ?? null,
outputTokens: response.usage.output_tokens ?? null,
totalTokens: response.usage.total_tokens ?? null,
raw: response.usage,
estimatedCost: null,
currency: 'USD',
}
: null,
}
})
}
}

export default OpenAIProvider