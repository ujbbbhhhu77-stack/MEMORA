export type Word = {
  id: string
  english: string
  translations: string[]
  exampleSentence?: string
  createdAt: number
  dueAt: number
  intervalDays: number
  repetitions: number
  ease: number
  lastReviewedAt?: number
}
