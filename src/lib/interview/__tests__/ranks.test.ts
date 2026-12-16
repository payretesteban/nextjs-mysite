import { describe, expect, it } from 'vitest'
import { RANKS, masteryPercent, nextRank, rankById, rankFor } from '../ranks'

describe('Interview ranks', () => {
  it('goes from Brainless Slug to Technical Super Wizard in twelve steps', () => {
    expect(RANKS).toHaveLength(12)
    expect(RANKS[0].name).toBe('Brainless Slug')
    expect(RANKS.at(-1)?.name).toBe('Technical Super Wizard')
    expect(new Set(RANKS.map((r) => r.id)).size).toBe(RANKS.length)
    // Thresholds only go up
    expect(RANKS.map((r) => r.min)).toEqual([...RANKS.map((r) => r.min)].sort((a, b) => a - b))
  })

  it('picks the rank from the share of questions mastered', () => {
    expect(rankFor(0, 150).id).toBe('slug')
    expect(rankFor(8, 150).id).toBe('slug') // 5.3%
    expect(rankFor(9, 150).id).toBe('bug') // 6%
    expect(rankFor(47, 150).id).toBe('duck') // 31%
    expect(rankFor(54, 150).id).toBe('monkey') // 36%
    expect(rankFor(144, 150).id).toBe('almost-wizard') // 96%
    expect(rankFor(149, 150).id).toBe('almost-wizard') // 99.3%
  })

  it('only makes you a wizard with every single question right', () => {
    expect(rankFor(150, 150).id).toBe('wizard')
    expect(rankFor(0, 0).id).toBe('slug')
  })

  it('says how many more right answers reach the next rank', () => {
    expect(nextRank(47, 150)).toEqual({ rank: expect.objectContaining({ id: 'monkey' }), needed: 7 })
    expect(nextRank(149, 150)).toEqual({ rank: expect.objectContaining({ id: 'wizard' }), needed: 1 })
    expect(nextRank(150, 150)).toBeNull()
  })

  it('works out the percentage safely', () => {
    expect(masteryPercent(75, 150)).toBe(50)
    expect(masteryPercent(3, 0)).toBe(0)
    expect(masteryPercent(200, 150)).toBe(100)
  })

  it('finds a rank from a share link id, and ignores anything else', () => {
    expect(rankById('duck')?.name).toBe('Rubber Duck Apprentice')
    expect(rankById('<script>')).toBeNull()
    expect(rankById(null)).toBeNull()
  })
})
