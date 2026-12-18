import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearQuestionsCache,
  getNextQuestion,
  getSummary,
  listQuestions,
  resetProgress,
  setShuffleSeed,
  submitAnswer,
} from '../api'
import { readRun } from '../runStore'
import { makeRecord, resetEnvironment, stubQuestionsFetch } from '../testUtils'

const records = [
  ...[1, 2, 3, 4, 5].map((n) => makeRecord(n, 'React')),
  ...[6, 7, 8].map((n) => makeRecord(n, 'CSS')),
]

beforeEach(() => {
  resetEnvironment()
  stubQuestionsFetch(records)
})

describe('listQuestions', () => {
  it('paginates and reports the total', async () => {
    const first = await listQuestions({ page: 1, pageSize: 3 })
    const last = await listQuestions({ page: 3, pageSize: 3 })
    expect(first.items).toHaveLength(3)
    expect(first.total).toBe(8)
    expect(last.items).toHaveLength(2)
  })

  it('filters by category before paginating', async () => {
    const result = await listQuestions({ category: 'CSS', page: 1, pageSize: 10 })
    expect(result.total).toBe(3)
    expect(result.items.every((q) => q.category === 'CSS')).toBe(true)
  })

  it('never exposes the answer', async () => {
    const { items } = await listQuestions({ page: 1, pageSize: 1 })
    expect(items[0]).not.toHaveProperty('correctIndex')
    expect(items[0]).not.toHaveProperty('explanation')
  })

  it('fetches the file only once', async () => {
    const fetchMock = stubQuestionsFetch(records)
    await listQuestions({ page: 1, pageSize: 3 })
    await listQuestions({ page: 2, pageSize: 3 })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('rejects a malformed file and allows a retry', async () => {
    stubQuestionsFetch([{ id: 'x' }])
    await expect(listQuestions({ page: 1, pageSize: 3 })).rejects.toThrow(/unexpected format/)
    clearQuestionsCache()
    stubQuestionsFetch(records)
    await expect(listQuestions({ page: 1, pageSize: 3 })).resolves.toBeDefined()
  })
})

describe('submitAnswer', () => {
  it('grades, returns the explanation and updates stats', async () => {
    const wrong = await submitAnswer('q1', 'Option A')
    expect(wrong).toMatchObject({ correct: false, correctOption: 'Option B' })
    const right = await submitAnswer('q1', 'Option B')
    expect(right.correct).toBe(true)
    expect(right.question).toMatchObject({ attempts: 2, correctCount: 1 })
  })

  it('rejects unknown ids', async () => {
    await expect(submitAnswer('nope', 'Option A')).rejects.toThrow(/Unknown question/)
  })

  it('rejects text that is not one of the options', async () => {
    await expect(submitAnswer('q1', 'Option Z')).rejects.toThrow(/not one of the options/)
  })

  it('moves answered questions to the end of the default order', async () => {
    await submitAnswer('q1', 'Option B')
    const { items } = await listQuestions({ page: 1, pageSize: 10 })
    expect(items[0].id).toBe('q2')
    expect(items.at(-1)?.id).toBe('q1')
  })
})

describe('getNextQuestion', () => {
  it('skips excluded ids and respects the category', async () => {
    const next = await getNextQuestion({ category: 'CSS', excludeIds: new Set(['q6']) })
    expect(next?.id).toBe('q7')
  })

  it('returns null when nothing is left', async () => {
    const all = new Set(records.map((r) => r.id))
    expect(await getNextQuestion({ excludeIds: all })).toBeNull()
  })
})

describe('shuffling unanswered questions', () => {
  const firstIds = async (): Promise<string[]> =>
    (await listQuestions({ page: 1, pageSize: 8 })).items.map((q) => q.id)

  it('keeps the same order for the whole session (same seed)', async () => {
    setShuffleSeed(42)
    expect(await firstIds()).toEqual(await firstIds())
  })

  it('differs between seeds, and is not just the file order', async () => {
    setShuffleSeed(1)
    const a = await firstIds()
    setShuffleSeed(2)
    const b = await firstIds()
    expect(a).not.toEqual(b)
    expect(a).not.toEqual(records.map((r) => r.id))
  })

  it('still puts answered questions after unanswered ones', async () => {
    setShuffleSeed(5)
    await submitAnswer('q1', 'Option B')
    expect((await firstIds()).at(-1)).toBe('q1')
  })

  it('picks a new order after a reset', async () => {
    setShuffleSeed(5)
    const before = await firstIds()
    const seen = new Set<string>()
    for (let i = 0; i < 10; i++) {
      await resetProgress()
      seen.add((await firstIds()).join())
    }
    expect(seen.size).toBeGreaterThan(1)
    expect(before).toHaveLength(8)
  })
})

describe('resetProgress', () => {
  it('sets every stat back to zero and restores the original order', async () => {
    await submitAnswer('q1', 'Option B')
    await submitAnswer('q2', 'Option A')
    await resetProgress()

    const summary = await getSummary()
    expect(summary).toMatchObject({ answeredQuestions: 0, correctAttempts: 0, wrongAttempts: 0 })
    const { items } = await listQuestions({ page: 1, pageSize: 10 })
    expect(items.map((q) => q.id)).toEqual(records.map((r) => r.id))
    expect(items.every((q) => q.attempts === 0)).toBe(true)
  })
})

describe('getSummary', () => {
  it('counts the run: distinct answered questions and whether each first answer was right', async () => {
    await submitAnswer('q1', 'Option B')
    await submitAnswer('q1', 'Option A')
    await submitAnswer('q6', 'Option B')
    const summary = await getSummary()
    expect(summary).toMatchObject({
      totalQuestions: 8,
      answeredQuestions: 2,
      // Only the first answer to a question counts in a run
      correctAttempts: 2,
      wrongAttempts: 0,
      // q1's latest answer was wrong, so only q6 counts toward the rank
      masteredQuestions: 1,
      everAnswered: 2,
    })
    expect(summary.byCategory.find((c) => c.category === 'React')).toMatchObject({
      total: 5,
      answered: 1,
      correct: 1,
      wrong: 0,
      mastered: 0,
    })
  })

  it('counts a question as mastered again once its latest answer is right', async () => {
    await submitAnswer('q1', 'Option A')
    await submitAnswer('q1', 'Option B')
    expect((await getSummary()).masteredQuestions).toBe(1)
  })

  it('only counts the questions of the current run, out of the run size', async () => {
    stubQuestionsFetch(Array.from({ length: 130 }, (_, i) => makeRecord(i + 1)))
    clearQuestionsCache()
    const before = await getSummary()
    expect(before.totalQuestions).toBe(100)
    expect(before.byCategory.reduce((sum, c) => sum + c.total, 0)).toBe(100)
    // A question outside the run (answered from the list) doesn't move the run's numbers
    const outside = Array.from({ length: 130 }, (_, i) => `q${i + 1}`).find((id) => !readRun()!.ids.includes(id))!
    await submitAnswer(outside, 'Option B')
    expect(await getSummary()).toMatchObject({ answeredQuestions: 0, masteredQuestions: 0, everAnswered: 1 })
  })
})
