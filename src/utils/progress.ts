export const PROGRESS_KEY = 'physics-progress'
export const LAST_LESSON_KEY = 'physics-last-lesson'

export interface QuizResult {
  score: number
  total: number
  at: number
  answers?: number[]
}

export interface LessonProgress {
  completed: boolean
  quiz: QuizResult | null
}

export type ProgressMap = Record<string, LessonProgress>

export interface ProgressStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function resolveStorage(storage?: ProgressStorage): ProgressStorage | null {
  if (storage) return storage
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null
  } catch {
    return null
  }
}

function normalizeProgress(raw: unknown): ProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: ProgressMap = {}
  for (const [lessonId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!lessonId || !value || typeof value !== 'object' || Array.isArray(value)) continue
    const item = value as Record<string, unknown>
    const completed = Boolean(item.completed)
    let quiz: QuizResult | null = null
    const q = item.quiz
    if (q && typeof q === 'object' && !Array.isArray(q)) {
      const candidate = q as Record<string, unknown>
      if (
        typeof candidate.score === 'number' && Number.isFinite(candidate.score) &&
        typeof candidate.total === 'number' && Number.isFinite(candidate.total) &&
        typeof candidate.at === 'number' && Number.isFinite(candidate.at)
      ) {
        const answers = Array.isArray(candidate.answers) &&
          candidate.answers.length === candidate.total &&
          candidate.answers.every((a) => typeof a === 'number' && Number.isFinite(a))
          ? (candidate.answers as number[]).slice()
          : undefined
        quiz = answers
          ? { score: candidate.score, total: candidate.total, at: candidate.at, answers }
          : { score: candidate.score, total: candidate.total, at: candidate.at }
      }
    }
    out[lessonId] = { completed, quiz }
  }
  return out
}

export function readProgress(storage?: ProgressStorage): ProgressMap {
  try {
    const store = resolveStorage(storage)
    if (!store) return {}
    const raw = store.getItem(PROGRESS_KEY)
    if (!raw) return {}
    return normalizeProgress(JSON.parse(raw))
  } catch {
    return {}
  }
}

export function writeProgress(progress: ProgressMap, storage?: ProgressStorage): boolean {
  try {
    const store = resolveStorage(storage)
    if (!store) return false
    store.setItem(PROGRESS_KEY, JSON.stringify(progress))
    return true
  } catch {
    return false
  }
}

export function markCompleted(lessonId: string, storage?: ProgressStorage): ProgressMap {
  const progress = readProgress(storage)
  if (!lessonId) return progress
  const previous = progress[lessonId]
  progress[lessonId] = {
    completed: true,
    quiz: previous?.quiz ?? null
  }
  writeProgress(progress, storage)
  return progress
}

export function setQuizScore(
  lessonId: string,
  score: number,
  total: number,
  storage?: ProgressStorage,
  at: number = Date.now(),
  answers?: number[]
): ProgressMap {
  const progress = readProgress(storage)
  if (!lessonId) return progress
  const previous = progress[lessonId]
  const quiz: QuizResult = { score, total, at }
  if (Array.isArray(answers) && answers.length === total) quiz.answers = answers.slice()
  progress[lessonId] = {
    completed: previous?.completed ?? false,
    quiz
  }
  writeProgress(progress, storage)
  return progress
}

export function readLastLesson(storage?: ProgressStorage): string | null {
  try {
    const store = resolveStorage(storage)
    if (!store) return null
    const value = store.getItem(LAST_LESSON_KEY)
    return value && value.trim() ? value : null
  } catch {
    return null
  }
}

export function writeLastLesson(lessonId: string, storage?: ProgressStorage): boolean {
  try {
    const store = resolveStorage(storage)
    if (!store || !lessonId) return false
    store.setItem(LAST_LESSON_KEY, lessonId)
    return true
  } catch {
    return false
  }
}

export function getResumeLesson(lessonIds: readonly string[], storage?: ProgressStorage): string | null {
  if (!lessonIds.length) return null
  const progress = readProgress(storage)
  const firstIncomplete = lessonIds.find((id) => !progress[id]?.completed)
  if (firstIncomplete) return firstIncomplete
  const lastLesson = readLastLesson(storage)
  if (lastLesson && lessonIds.includes(lastLesson)) return lastLesson
  return null
}
