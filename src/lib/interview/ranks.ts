/**
 * The humorous ranking on /interview. A visitor's rank is the share of ALL questions whose latest answer
 * was right, so answering everything once doesn't make you a wizard, and a later wrong answer can drop
 * you until you fix it. Works as a percentage, so adding questions keeps it fair.
 */

export interface Rank {
  /** Short id, used in share links (/interview?rank=duck). */
  id: string
  emoji: string
  name: string
  /** One-line joke shown under the name. */
  quip: string
  /** Lowest percentage (0–100) that earns this rank. */
  min: number
}

/** From worst to best. The last one needs every question right. */
export const RANKS: readonly Rank[] = [
  { id: 'slug', emoji: '🐌', name: 'Brainless Slug', quip: 'Leaves a trail of undefined wherever it goes.', min: 0 },
  { id: 'bug', emoji: '🦠', name: 'Primordial Bug', quip: 'Technically alive. Technically.', min: 6 },
  { id: 'caterpillar', emoji: '🐛', name: 'Console.log Caterpillar', quip: 'Debugs by printing everything. Twice.', min: 16 },
  { id: 'duck', emoji: '🦆', name: 'Rubber Duck Apprentice', quip: 'Explains bugs to a duck. The duck is winning.', min: 26 },
  { id: 'monkey', emoji: '🐒', name: 'Copy-Paste Monkey', quip: 'Ctrl+C, Ctrl+V, Ctrl+Pray.', min: 36 },
  { id: 'beaver', emoji: '🦫', name: 'Merge-Conflict Beaver', quip: 'Builds dams out of branches.', min: 46 },
  { id: 'owl', emoji: '🦉', name: 'Refactoring Owl', quip: 'Wise. Sees bugs in the dark. Hoots at var.', min: 56 },
  { id: 'octopus', emoji: '🐙', name: 'Full-Stack Octopus', quip: 'Eight arms, eight terminals, zero panic.', min: 66 },
  { id: 'fox', emoji: '🦊', name: 'Senior Fox', quip: 'Answers “it depends”, and is right.', min: 76 },
  { id: 'dragon', emoji: '🐉', name: 'Production Dragon', quip: 'Deploys on Fridays. Survives.', min: 86 },
  { id: 'almost-wizard', emoji: '🔮', name: 'Almost a Wizard', quip: 'One spell away. Probably a CSS one.', min: 96 },
  { id: 'wizard', emoji: '🧙', name: 'Technical Super Wizard', quip: 'Every question, right. Bow before the wizard.', min: 100 },
]

/** Percentage (0–100, may have decimals) of questions mastered; 0 when there are none. */
export function masteryPercent(mastered: number, total: number): number {
  return total > 0 ? (Math.min(mastered, total) / total) * 100 : 0
}

/** The rank for a number of mastered questions. The wizard needs all of them, not a rounded 100%. */
export function rankFor(mastered: number, total: number): Rank {
  if (total > 0 && mastered >= total) return RANKS[RANKS.length - 1]
  const percent = masteryPercent(mastered, total)
  // Every rank below the wizard; percentages in a gap (e.g. 5.5%) stay in the lower rank
  let current = RANKS[0]
  for (const rank of RANKS.slice(0, -1)) if (percent >= rank.min) current = rank
  return current
}

/** Position of a rank in the ladder (0 = slug). */
export function rankIndex(rank: Rank): number {
  return RANKS.findIndex((r) => r.id === rank.id)
}

/**
 * The next rank up and how many more questions need a right latest answer to reach it,
 * or null at the top.
 */
export function nextRank(mastered: number, total: number): { rank: Rank; needed: number } | null {
  const index = rankIndex(rankFor(mastered, total))
  if (index >= RANKS.length - 1 || total === 0) return null
  const rank = RANKS[index + 1]
  const target = rank.id === 'wizard' ? total : Math.ceil((rank.min / 100) * total)
  return { rank, needed: Math.max(1, target - mastered) }
}

/** The rank with this id (from a share link), or null for anything unknown. */
export function rankById(id: string | null | undefined): Rank | null {
  return RANKS.find((r) => r.id === id) ?? null
}
