import type { Word } from './types'

const KEY = 'memora.words.v2'
const OLD_KEY = 'memora.words.v1'

export function loadWords(): Word[] {
  try {
    const current = localStorage.getItem(KEY)
    if (current) return JSON.parse(current) as Word[]
    const old = localStorage.getItem(OLD_KEY)
    if (old) {
      const migrated = JSON.parse(old) as Word[]
      localStorage.setItem(KEY, JSON.stringify(migrated))
      return migrated
    }
    return []
  } catch {
    return []
  }
}

export function saveWords(words: Word[]) {
  localStorage.setItem(KEY, JSON.stringify(words))
}
