import { beforeEach, describe, expect, it } from 'vitest'
import { getNextQuestion, getRunStatus, pickRunIds, resetProgress, startNewRun, submitAnswer } from '../api'
import { readRun, RUN_KEY, RUN_SIZE } from '../runStore'
import { makeRecord, resetEnvironment, stubQuestionsFetch } from '../testUtils'
import type { ProgressMap } from '../types'

const progress = (attempts: number, correct: number, lastCorrect: boolean, at: string) => ({
  attempts,
  correct,
  lastCorrect,
  lastAnsweredAt: at,
})

beforeEach(() => {
  resetEnvironment()
})

describe('pickRunIds', () => {
  const records = [1, 2, 3, 4, 5, 6].map((n) => makeRecord(n))

  it('puts never-answered questions first, then wrong ones, then the weakest and oldest', () => {
    const saved: ProgressMap = {
      q1: progress(2, 2, true, '2026-12-01'),
      q2: progress(1, 0, false, '2026-12-03'),
      q3: progress(4, 1, true, '2026-12-02'),
      q5: progress(2, 2, true, '2026-11-01'),
    }
    expect(pickRunIds(records, saved, 10, null)).toEqual(['q4', 'q6', 'q2', 'q3', 'q5', 'q1'])
  })

  it('stops at the run size', () => {
    expect(pickRunIds(records, {}, 4, null)).toEqual(['q1', 'q2', 'q3', 'q4'])
  })

  it('shuffles the never-answered questions with a seed', () => {
    const many = Array.from({ length: 40 }, (_, i) => makeRecord(i + 1))
    const a = pickRunIds(many, {}, 20, 1)
    const b = pickRunIds(many, {}, 20, 2)
    expect(a).toHaveLength(20)
    expect(a).not.toEqual(b)
  })
})

describe('runs', () => {
  it(`has ${RUN_SIZE} questions when the file has more, unanswered ones first`, async () => {
    stubQuestionsFetch(Array.from({ length: 130 }, (_, i) => makeRecord(i + 1)))
    expect(await getRunStatus()).toEqual({ size: RUN_SIZE, answered: 0, right: 0, complete: false })
    expect(readRun()?.ids).toHaveLength(RUN_SIZE)
  })

  it('serves each question of the run once, counts right answers, then finishes', async () => {
    stubQuestionsFetch([1, 2, 3].map((n) => makeRecord(n)))
    const seen: string[] = []
    for (let i = 0; i < 3; i++) {
      const q = await getNextQuestion()
      if (!q) throw new Error('expected a question')
      seen.push(q.id)
      await submitAnswer(q.id, i === 0 ? 'Option A' : 'Option B')
    }
    expect(new Set(seen).size).toBe(3)
    expect(await getNextQuestion()).toBeNull()
    expect(await getRunStatus()).toEqual({ size: 3, answered: 3, right: 2, complete: true })
  })

  it('keeps the run across page loads and counts only the first answer in the run', async () => {
    stubQuestionsFetch([1, 2].map((n) => makeRecord(n)))
    const q = await getNextQuestion()
    await submitAnswer(q!.id, 'Option A')
    await submitAnswer(q!.id, 'Option B')
    expect(JSON.parse(localStorage.getItem(RUN_KEY)!).answered).toEqual({ [q!.id]: false })
    expect(await getRunStatus()).toMatchObject({ answered: 1, right: 0 })
  })

  it('a new run starts with the questions never answered', async () => {
    stubQuestionsFetch(Array.from({ length: 150 }, (_, i) => makeRecord(i + 1)))
    const first = readRun() ?? (await getRunStatus(), readRun()!)
    for (const id of first.ids) await submitAnswer(id, 'Option B')
    await startNewRun()
    const second = readRun()!
    const unseen = Array.from({ length: 150 }, (_, i) => `q${i + 1}`).filter((id) => !first.ids.includes(id))
    expect(second.ids.slice(0, 50).sort()).toEqual(unseen.sort())
    expect(await getRunStatus()).toMatchObject({ answered: 0, complete: false })
  })

  it('a reset also starts a fresh run', async () => {
    stubQuestionsFetch([1, 2].map((n) => makeRecord(n)))
    const q = await getNextQuestion()
    await submitAnswer(q!.id, 'Option B')
    await resetProgress()
    expect(await getRunStatus()).toMatchObject({ answered: 0, right: 0 })
  })

  it('drops questions that are no longer in the file', async () => {
    localStorage.setItem(RUN_KEY, JSON.stringify({ ids: ['q1', 'gone'], answered: { gone: true } }))
    stubQuestionsFetch([1, 2].map((n) => makeRecord(n)))
    expect(await getRunStatus()).toEqual({ size: 1, answered: 0, right: 0, complete: false })
  })
})
