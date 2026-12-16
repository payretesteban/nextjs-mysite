import type { Question } from './types'

/** Fraction of correct answers (0..1), or null when never answered. */
export function successRate(q: Pick<Question, 'attempts' | 'correctCount'>): number | null {
  return q.attempts === 0 ? null : q.correctCount / q.attempts
}

/** Whole-number percent label, or an em dash when there is no data. */
export function formatPercent(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`
}

/** part/whole as a fraction, or null when whole is 0. */
export function ratio(part: number, whole: number): number | null {
  return whole === 0 ? null : part / whole
}
