import { beforeEach, describe, expect, it } from 'vitest'
import questions from '../../../../public/interview/questions.json'
import { getSummary, listQuestions } from '../api'
import { CATEGORIES } from '../types'
import { resetEnvironment, stubQuestionsFetch } from '../testUtils'

beforeEach(() => {
  resetEnvironment()
  stubQuestionsFetch(questions)
})

describe('public/interview/questions.json', () => {
  it('is accepted by the loader', async () => {
    const { total } = await listQuestions({ page: 1, pageSize: 1 })
    expect(total).toBe(questions.length)
  })

  it('has unique ids, unique prompts and unique option text within each question', () => {
    const ids = questions.map((q) => q.id)
    expect(new Set(ids).size).toBe(ids.length)
    const prompts = questions.map((q) => q.prompt)
    expect(new Set(prompts).size).toBe(prompts.length)
    for (const q of questions) {
      expect(new Set(q.options).size).toBe(q.options.length)
    }
  })

  it('does not leak the answer through option length', () => {
    const lengthOf = (o: string): number => o.length
    const correctLengths = questions.map((q) => lengthOf(q.options[q.correctIndex]))
    const wrongLengths = questions.flatMap((q) =>
      q.options.filter((_, i) => i !== q.correctIndex).map(lengthOf),
    )
    const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length

    // Correct answers are about as long as wrong ones on average...
    expect(Math.abs(mean(correctLengths) - mean(wrongLengths)) / mean(wrongLengths)).toBeLessThan(0.1)

    // ...and are not the longest option much more often than chance (25%).
    const longest = questions.filter((q) => {
      const lengths = q.options.map(lengthOf)
      return lengthOf(q.options[q.correctIndex]) === Math.max(...lengths)
    })
    expect(longest.length / questions.length).toBeLessThanOrEqual(0.4)
  })

  it('spreads the correct answer across all option positions', () => {
    const counts = [0, 0, 0, 0]
    for (const q of questions) counts[q.correctIndex] += 1
    for (const count of counts) expect(count / questions.length).toBeGreaterThan(0.15)
  })

  it('has at least 150 questions, with at least 15 in every category', async () => {
    expect(questions.length).toBeGreaterThanOrEqual(150)
    const summary = await getSummary()
    for (const category of CATEGORIES) {
      const row = summary.byCategory.find((c) => c.category === category)
      expect(row?.total, category).toBeGreaterThanOrEqual(15)
    }
  })
})
