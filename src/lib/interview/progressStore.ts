import type { Progress, ProgressMap } from './types'

/** Browser storage key for this visitor's answers on /interview. */
export const STORAGE_KEY = 'ep-interview-progress-v1'

function isProgress(value: unknown): value is Progress {
  if (typeof value !== 'object' || value === null) return false
  const { attempts, correct, lastCorrect, lastAnsweredAt } = value as Record<string, unknown>
  return (
    typeof attempts === 'number' &&
    typeof correct === 'number' &&
    typeof lastCorrect === 'boolean' &&
    typeof lastAnsweredAt === 'string' &&
    attempts >= 0 &&
    correct >= 0 &&
    correct <= attempts
  )
}

/** Reads saved progress. Missing, corrupt or unavailable storage yields an empty map. */
export function readProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return {}
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
    const result: ProgressMap = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (isProgress(value)) result[id] = value
    }
    return result
  } catch {
    return {}
  }
}

function writeProgress(progress: ProgressMap): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
  } catch {
    // Storage full or blocked: progress just won't persist this time.
  }
}

/** Deletes all saved progress. */
export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked: nothing was saved, so nothing to clear.
  }
}

/** Records one answer and returns the updated map. */
export function recordAnswer(questionId: string, correct: boolean): ProgressMap {
  const progress = readProgress()
  const previous = progress[questionId]
  progress[questionId] = {
    attempts: (previous?.attempts ?? 0) + 1,
    correct: (previous?.correct ?? 0) + (correct ? 1 : 0),
    lastCorrect: correct,
    lastAnsweredAt: new Date().toISOString(),
  }
  writeProgress(progress)
  return progress
}
