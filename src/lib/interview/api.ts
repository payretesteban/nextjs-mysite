import { clearProgress, readProgress, recordAnswer } from './progressStore'
import { clearRun, readRun, RUN_SIZE, writeRun } from './runStore'
import type { Run } from './runStore'
import { DEFAULT_SORT, randomSeed, shuffle, sortQuestions } from './sorting'
import type { SortKey } from './sorting'
import { CATEGORIES, isCategory } from './types'
import type {
  AnswerResult,
  Category,
  CategorySummary,
  ListQuestionsParams,
  Page,
  ProgressMap,
  Question,
  QuestionRecord,
  RunStatus,
  UserSummary,
} from './types'

// Intentional: the file includes the correct answers and is graded here in the browser, so anyone can see
// them in the browser's developer tools. That keeps the page free to run (no server call per answer on
// Vercel's free tier); grading on the server would hide them. Fine for a practice tool.
export const QUESTIONS_URL = '/interview/questions.json'

let recordsPromise: Promise<QuestionRecord[]> | null = null

// Seeds the shuffle of tied questions. Fixed for the page session so the list and
// pagination stay stable between refetches; new on each page load and after a reset.
// null turns shuffling off (ties keep the file order).
let shuffleSeed: number | null = randomSeed()

/** Sets the shuffle seed, or null to keep ties in file order (used by tests). */
export function setShuffleSeed(seed: number | null): void {
  shuffleSeed = seed
}

function isQuestionRecord(value: unknown): value is QuestionRecord {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    v.kind === 'multiple-choice' &&
    isCategory(v.category) &&
    typeof v.prompt === 'string' &&
    Array.isArray(v.options) &&
    v.options.every((option) => typeof option === 'string') &&
    typeof v.correctIndex === 'number' &&
    Number.isInteger(v.correctIndex) &&
    v.correctIndex >= 0 &&
    v.correctIndex < v.options.length &&
    typeof v.explanation === 'string'
  )
}

async function fetchRecords(): Promise<QuestionRecord[]> {
  const response = await fetch(QUESTIONS_URL)
  if (!response.ok) throw new Error(`Could not load questions (HTTP ${response.status})`)
  const data: unknown = await response.json()
  if (!Array.isArray(data) || !data.every(isQuestionRecord)) {
    throw new Error('The questions file has an unexpected format')
  }
  return data
}

/** Loads the question file once; a failed load is not cached, so retrying works. */
function loadRecords(): Promise<QuestionRecord[]> {
  if (recordsPromise === null) {
    recordsPromise = fetchRecords().catch((error: unknown) => {
      recordsPromise = null
      throw error
    })
  }
  return recordsPromise
}

/** Forgets the loaded questions (used by tests). */
export function clearQuestionsCache(): void {
  recordsPromise = null
}

/** Strips the answer and attaches this user's stats. */
function toQuestion(record: QuestionRecord, progress: ProgressMap): Question {
  const saved = progress[record.id]
  return {
    id: record.id,
    kind: record.kind,
    category: record.category,
    prompt: record.prompt,
    options: record.options,
    attempts: saved?.attempts ?? 0,
    correctCount: saved?.correct ?? 0,
    lastCorrect: saved ? saved.lastCorrect : null,
  }
}

function buildQuestions(
  records: QuestionRecord[],
  progress: ProgressMap,
  category: Category | null | undefined,
  sort: SortKey,
): Question[] {
  const filtered = category ? records.filter((r) => r.category === category) : records
  return sortQuestions(
    filtered.map((r) => toQuestion(r, progress)),
    sort,
    shuffleSeed,
  )
}

/** One page of questions, filtered by category and ordered by `sort`. */
export async function listQuestions({
  category = null,
  page,
  pageSize,
  sort = DEFAULT_SORT,
}: ListQuestionsParams): Promise<Page<Question>> {
  const records = await loadRecords()
  const all = buildQuestions(records, readProgress(), category, sort)
  const start = (page - 1) * pageSize
  return { items: all.slice(start, start + pageSize), total: all.length }
}

/**
 * Picks the questions for a new run: every question never answered comes first (in random order), then,
 * if there is room, the ones answered before: last answer wrong first, then the lowest success rate,
 * then the ones answered longest ago.
 */
export function pickRunIds(records: QuestionRecord[], progress: ProgressMap, size: number, seed: number | null): string[] {
  const ordered = seed === null ? records : shuffle(records, seed)
  const fresh = ordered.filter((r) => !progress[r.id]?.attempts)
  const seen = ordered
    .filter((r) => progress[r.id]?.attempts)
    .sort((a, b) => {
      const pa = progress[a.id]!
      const pb = progress[b.id]!
      return (
        Number(pa.lastCorrect) - Number(pb.lastCorrect) ||
        pa.correct / pa.attempts - pb.correct / pb.attempts ||
        pa.lastAnsweredAt.localeCompare(pb.lastAnsweredAt)
      )
    })
  return [...fresh, ...seen].slice(0, size).map((r) => r.id)
}

function newRun(records: QuestionRecord[]): Run {
  const run = { ids: pickRunIds(records, readProgress(), RUN_SIZE, shuffleSeed === null ? null : randomSeed()), answered: {} }
  writeRun(run)
  return run
}

/** The saved run, cleaned of questions no longer in the file; a new one if there is none. */
function currentRun(records: QuestionRecord[]): Run {
  const saved = readRun()
  if (!saved) return newRun(records)
  const known = new Set(records.map((r) => r.id))
  const ids = saved.ids.filter((id) => known.has(id))
  if (ids.length === 0) return newRun(records)
  const answered = Object.fromEntries(Object.entries(saved.answered).filter(([id]) => known.has(id)))
  return { ids, answered }
}

/** How far along the current run is. */
export async function getRunStatus(): Promise<RunStatus> {
  const run = currentRun(await loadRecords())
  const results = Object.values(run.answered)
  return {
    size: run.ids.length,
    answered: results.length,
    right: results.filter(Boolean).length,
    complete: run.ids.every((id) => id in run.answered),
  }
}

/** Ends the current run and picks a new one (questions never answered first). */
export async function startNewRun(): Promise<void> {
  newRun(await loadRecords())
}

interface NextQuestionParams {
  category?: Category | null
  /** Question ids to skip (answered earlier this session). */
  excludeIds?: ReadonlySet<string>
  sort?: SortKey
}

/**
 * The first question of the current run, in the current order, that hasn't been answered in the run
 * and isn't excluded; null when the run (or its part in this category) is finished.
 */
export async function getNextQuestion({
  category = null,
  excludeIds = new Set(),
  sort = DEFAULT_SORT,
}: NextQuestionParams = {}): Promise<Question | null> {
  const records = await loadRecords()
  const run = currentRun(records)
  const inRun = new Set(run.ids)
  const all = buildQuestions(records, readProgress(), category, sort)
  return all.find((q) => inRun.has(q.id) && !(q.id in run.answered) && !excludeIds.has(q.id)) ?? null
}

/**
 * Grades an answer, saves the result and returns it with the updated question.
 * `choice` is the option's text, not its position, because the UI shuffles option order.
 */
export async function submitAnswer(questionId: string, choice: string): Promise<AnswerResult> {
  const records = await loadRecords()
  const record = records.find((r) => r.id === questionId)
  if (!record) throw new Error(`Unknown question: ${questionId}`)
  if (!record.options.includes(choice)) throw new Error('That is not one of the options')
  const correctOption = record.options[record.correctIndex]
  const correct = choice === correctOption
  const progress = recordAnswer(questionId, correct)
  // Counts toward the run only the first time it's answered in the run
  const run = currentRun(records)
  if (run.ids.includes(questionId) && !(questionId in run.answered)) {
    writeRun({ ...run, answered: { ...run.answered, [questionId]: correct } })
  }
  return {
    correct,
    correctOption,
    explanation: record.explanation,
    question: toQuestion(record, progress),
  }
}

/** Erases every saved attempt so all stats start from zero. */
export async function resetProgress(): Promise<void> {
  clearProgress()
  clearRun()
  if (shuffleSeed !== null) shuffleSeed = randomSeed()
}

/** The rank card's numbers, overall and per topic, for the current run. */
export async function getSummary(): Promise<UserSummary> {
  const all = await loadRecords()
  const progress = readProgress()
  const run = currentRun(all)
  const inRun = new Set(run.ids)
  const records = all.filter((r) => inRun.has(r.id))

  const byCategory: CategorySummary[] = CATEGORIES.map((category) => ({
    category,
    total: 0,
    answered: 0,
    correct: 0,
    wrong: 0,
    mastered: 0,
  }))

  for (const record of records) {
    const row = byCategory.find((c) => c.category === record.category)
    if (!row) continue
    row.total += 1
    if (!(record.id in run.answered)) continue
    row.answered += 1
    if (run.answered[record.id]) row.correct += 1
    else row.wrong += 1
    // Latest answer, so fixing a miss from "Browse all questions" still counts
    if (progress[record.id]?.lastCorrect) row.mastered += 1
  }

  return {
    totalQuestions: records.length,
    answeredQuestions: byCategory.reduce((sum, c) => sum + c.answered, 0),
    correctAttempts: byCategory.reduce((sum, c) => sum + c.correct, 0),
    wrongAttempts: byCategory.reduce((sum, c) => sum + c.wrong, 0),
    masteredQuestions: byCategory.reduce((sum, c) => sum + c.mastered, 0),
    everAnswered: all.filter((r) => (progress[r.id]?.attempts ?? 0) > 0).length,
    byCategory: byCategory.filter((c) => c.total > 0),
  }
}
