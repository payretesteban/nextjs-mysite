import { vi } from 'vitest'
import { clearQuestionsCache, setShuffleSeed } from './api'
import type { Category, Question, QuestionRecord } from './types'

/** A record whose correct option is always "Option B" (index 1). */
export function makeRecord(n: number, category: Category = 'React'): QuestionRecord {
  return {
    id: `q${n}`,
    kind: 'multiple-choice',
    category,
    prompt: `Question ${n}`,
    options: ['Option A', 'Option B', 'Option C'],
    correctIndex: 1,
    explanation: `Because B is right for ${n}.`,
  }
}

export function makeQuestion(id: string, attempts: number, correctCount: number): Question {
  return {
    id,
    kind: 'multiple-choice',
    category: 'React',
    prompt: id,
    options: ['a', 'b'],
    attempts,
    correctCount,
    lastCorrect: attempts === 0 ? null : correctCount > 0,
  }
}

/** Makes fetch('/interview/questions.json') return `records`; returns the mock for assertions. */
export function stubQuestionsFetch(records: unknown): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(() => Promise.resolve(Response.json(records)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Fresh storage, cache and globals, with shuffling off; call in beforeEach. */
export function resetEnvironment(): void {
  setShuffleSeed(null)
  localStorage.clear()
  clearQuestionsCache()
  vi.unstubAllGlobals()
}
