import { successRate } from './stats'
import type { Question } from './types'

type Comparator = (a: Question, b: Question) => number

/**
 * Available orderings. To change how questions are ranked, edit a comparator,
 * add a new one here, or point DEFAULT_SORT at a different key.
 * Ties are left to sortQuestions, which can shuffle them.
 */
export const SORTS = {
  /** Least-answered first; among equals, lowest success rate first. */
  leastAnsweredThenHardest: (a, b) =>
    a.attempts - b.attempts || (successRate(a) ?? 0) - (successRate(b) ?? 0),
  /** Lowest success rate first; never-answered questions last. */
  hardestFirst: (a, b) => {
    const ra = successRate(a)
    const rb = successRate(b)
    if (ra === null && rb === null) return 0
    if (ra === null) return 1
    if (rb === null) return -1
    return ra - rb || a.attempts - b.attempts
  },
} satisfies Record<string, Comparator>

export type SortKey = keyof typeof SORTS

export const DEFAULT_SORT: SortKey = 'leastAnsweredThenHardest'

/** A fresh random 32-bit seed for shuffle(). */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32)
}

/** Small seeded PRNG (mulberry32): same seed, same sequence. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher-Yates shuffle that returns a new array and is repeatable for a given seed. */
export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const random = createRandom(seed)
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * Returns a new array ordered by the given sort.
 * With a `seed`, questions the sort considers equal (e.g. all the unanswered
 * ones) come out in a random but repeatable order. Without one, ties keep
 * their original order.
 */
export function sortQuestions(
  questions: Question[],
  sort: SortKey = DEFAULT_SORT,
  seed: number | null = null,
): Question[] {
  const start = seed === null ? questions : shuffle(questions, seed)
  // Array.prototype.sort is stable, so the shuffled order survives inside each tie.
  return [...start].sort(SORTS[sort])
}
