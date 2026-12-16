import { describe, expect, it } from 'vitest'
import { shuffle, sortQuestions } from '../sorting'
import { makeQuestion } from '../testUtils'

const ids = (qs: { id: string }[]): string[] => qs.map((q) => q.id)

describe('sortQuestions', () => {
  it('puts least-answered first, then lowest success rate', () => {
    const questions = [
      makeQuestion('often-right', 10, 9),
      makeQuestion('never', 0, 0),
      makeQuestion('once-wrong', 1, 0),
      makeQuestion('once-right', 1, 1),
      makeQuestion('often-wrong', 10, 2),
    ]
    expect(ids(sortQuestions(questions))).toEqual([
      'never',
      'once-wrong',
      'once-right',
      'often-wrong',
      'often-right',
    ])
  })

  it('keeps the original order for ties', () => {
    const questions = [makeQuestion('a', 0, 0), makeQuestion('b', 0, 0), makeQuestion('c', 0, 0)]
    expect(ids(sortQuestions(questions))).toEqual(['a', 'b', 'c'])
  })

  it('does not mutate the input', () => {
    const questions = [makeQuestion('b', 2, 2), makeQuestion('a', 0, 0)]
    sortQuestions(questions)
    expect(ids(questions)).toEqual(['b', 'a'])
  })

  it('shuffles ties repeatably when given a seed', () => {
    const questions = Array.from({ length: 12 }, (_, i) => makeQuestion(`q${i}`, 0, 0))
    const a = ids(sortQuestions(questions, undefined, 1))
    expect(ids(sortQuestions(questions, undefined, 1))).toEqual(a)
    expect(a).not.toEqual(ids(questions))
    expect(ids(sortQuestions(questions, undefined, 2))).not.toEqual(a)
    expect([...a].sort()).toEqual(ids(questions).sort())
  })

  it('never lets the shuffle override the real ordering', () => {
    const answered = [makeQuestion('hard', 3, 0), makeQuestion('easy', 3, 3), makeQuestion('once', 1, 1)]
    const fresh = Array.from({ length: 6 }, (_, i) => makeQuestion(`new${i}`, 0, 0))
    for (const seed of [1, 2, 3, 4, 5]) {
      const result = ids(sortQuestions([...answered, ...fresh], undefined, seed))
      expect(result.slice(0, 6).every((id) => id.startsWith('new'))).toBe(true)
      expect(result.slice(6)).toEqual(['once', 'hard', 'easy'])
    }
  })

  it('supports other orderings: hardestFirst puts unanswered last', () => {
    const questions = [
      makeQuestion('never', 0, 0),
      makeQuestion('easy', 5, 5),
      makeQuestion('hard', 5, 1),
    ]
    expect(ids(sortQuestions(questions, 'hardestFirst'))).toEqual(['hard', 'easy', 'never'])
  })
})

describe('shuffle', () => {
  it('does not mutate its input', () => {
    const input = [1, 2, 3, 4, 5]
    shuffle(input, 7)
    expect(input).toEqual([1, 2, 3, 4, 5])
  })
})
