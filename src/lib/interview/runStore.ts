/** Browser storage key for the current practice run on /interview. */
export const RUN_KEY = 'ep-interview-run-v1'

/** How many questions one run has (fewer if the file has fewer). */
export const RUN_SIZE = 100

/**
 * One practice run: the questions picked for it, in no particular order, and the ones answered so far
 * in this run (id → whether that first answer in the run was right). Saved so a run can span visits.
 */
export interface Run {
  ids: string[]
  answered: Record<string, boolean>
}

function isRun(value: unknown): value is Run {
  if (typeof value !== 'object' || value === null) return false
  const { ids, answered } = value as Record<string, unknown>
  return (
    Array.isArray(ids) &&
    ids.every((id) => typeof id === 'string') &&
    typeof answered === 'object' &&
    answered !== null &&
    !Array.isArray(answered) &&
    Object.values(answered).every((v) => typeof v === 'boolean')
  )
}

/** The saved run, or null if there is none (or it is unreadable). */
export function readRun(): Run | null {
  try {
    const raw = localStorage.getItem(RUN_KEY)
    if (raw === null) return null
    const parsed: unknown = JSON.parse(raw)
    return isRun(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeRun(run: Run): void {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(run))
  } catch {
    // Storage full or blocked: the run just lasts for this page view.
  }
}

export function clearRun(): void {
  try {
    localStorage.removeItem(RUN_KEY)
  } catch {
    // Storage blocked: nothing saved.
  }
}
