import type { Word } from './types'

const endpoint = import.meta.env.VITE_AI_ENDPOINT?.trim()

export async function generateExampleSentences(
  newWords: Word[],
  completeVocabulary: Word[]
): Promise<Record<string, string>> {
  if (!endpoint) {
    throw new Error('AI hali sozlanmagan: Cloudflare Worker manzilini .env fayliga kiriting.')
  }
  const response = await fetch(`${endpoint.replace(/\/$/, '')}/sentences`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      newWords: newWords.map(w => w.english),
      vocabulary: completeVocabulary.map(w => w.english)
    })
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `AI server xatosi (${response.status})`)
  return data.sentences as Record<string, string>
}
