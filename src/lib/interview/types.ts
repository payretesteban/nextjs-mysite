import type { SortKey } from './sorting'

/** The topics a question can belong to. Add a value here to add a category. */
export const CATEGORIES = [
  'React',
  'JavaScript',
  'TypeScript',
  'CSS',
  'Front-End Architecture',
  'Backend Awareness',
  'APIs',
] as const

export type Category = (typeof CATEGORIES)[number]

/** Narrows an unknown value (e.g. parsed JSON) to a Category. */
export function isCategory(value: unknown): value is Category {
  return CATEGORIES.some((category) => category === value)
}

interface QuestionBase {
  id: string
  category: Category
  prompt: string
}

/**
 * Fields specific to each question kind. Add a member (e.g. 'free-form')
 * to these unions to support a new kind; stats, sorting and paging don't change.
 */
interface MultipleChoiceFields {
  kind: 'multiple-choice'
  options: string[]
}

/** A question as the UI sees it: no answer, plus this user's stats. */
export type Question = QuestionBase &
  MultipleChoiceFields & {
    attempts: number
    correctCount: number
    /** Whether the latest answer was right (null when never answered). Counts toward the rank. */
    lastCorrect: boolean | null
  }

/** A question as stored in public/interview/questions.json: includes the answer. Only api.ts uses this. */
export type QuestionRecord = QuestionBase &
  MultipleChoiceFields & {
    correctIndex: number
    explanation: string
  }

/** Progress through the current practice run. */
export interface RunStatus {
  /** Questions in the run (100, or fewer if the file has fewer). */
  size: number
  answered: number
  right: number
  complete: boolean
}

/** What we remember about one question for this user. */
export interface Progress {
  attempts: number
  correct: number
  /** The latest answer was right: what the rank counts. */
  lastCorrect: boolean
  lastAnsweredAt: string
}

export type ProgressMap = Record<string, Progress | undefined>

export interface AnswerResult {
  correct: boolean
  /** Text of the right option (positions are shuffled, so the text identifies it). */
  correctOption: string
  explanation: string
  /** The question with its stats already updated. */
  question: Question
}

export interface ListQuestionsParams {
  category?: Category | null
  /** 1-based. */
  page: number
  pageSize: number
  sort?: SortKey
}

export interface Page<T> {
  items: T[]
  total: number
}

export interface CategorySummary {
  category: Category
  total: number
  answered: number
  correct: number
  wrong: number
  /** Questions whose latest answer was right. */
  mastered: number
}

/** The numbers on the rank card, all for the current run (up to 100 questions). */
export interface UserSummary {
  /** Questions in the current run. */
  totalQuestions: number
  /** Run questions answered in this run. */
  answeredQuestions: number
  /** First answers in this run that were right / wrong. */
  correctAttempts: number
  wrongAttempts: number
  /** Run questions answered in this run whose latest answer was right: this sets the rank. */
  masteredQuestions: number
  /** Questions answered at least once ever, in any run (enables the reset). */
  everAnswered: number
  byCategory: CategorySummary[]
}

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T }
