import { beforeEach, describe, expect, it } from 'vitest'
import { STORAGE_KEY, clearProgress, readProgress, recordAnswer } from '../progressStore'

beforeEach(() => localStorage.clear())

describe('progressStore', () => {
  it('starts empty', () => {
    expect(readProgress()).toEqual({})
  })

  it('accumulates attempts and correct answers', () => {
    recordAnswer('q1', true)
    recordAnswer('q1', false)
    recordAnswer('q1', true)
    expect(readProgress().q1).toMatchObject({ attempts: 3, correct: 2 })
  })

  it('remembers whether the latest answer was right', () => {
    recordAnswer('q1', true)
    expect(readProgress().q1?.lastCorrect).toBe(true)
    recordAnswer('q1', false)
    expect(readProgress().q1?.lastCorrect).toBe(false)
  })

  it('persists between reads', () => {
    recordAnswer('q1', true)
    expect(readProgress().q1?.attempts).toBe(1)
  })

  it('clears everything', () => {
    recordAnswer('q1', true)
    clearProgress()
    expect(readProgress()).toEqual({})
  })

  it('ignores corrupt JSON', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(readProgress()).toEqual({})
  })

  it('drops malformed entries but keeps valid ones', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        good: { attempts: 2, correct: 1, lastCorrect: true, lastAnsweredAt: 'x' },
        noLatest: { attempts: 2, correct: 1, lastAnsweredAt: 'x' },
        impossible: { attempts: 1, correct: 5, lastCorrect: true, lastAnsweredAt: 'x' },
        wrongShape: 'nope',
      }),
    )
    expect(Object.keys(readProgress())).toEqual(['good'])
  })
})
