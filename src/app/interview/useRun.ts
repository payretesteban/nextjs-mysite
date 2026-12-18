"use client";

import { useEffect, useState } from 'react'
import { getRunStatus } from '@/lib/interview/api'
import { errorMessage } from '@/lib/interview/errors'
import type { LoadState, RunStatus } from '@/lib/interview/types'

/** Loads how far the current run is; refetches whenever `version` changes. */
export function useRun(version: number): LoadState<RunStatus> {
  const [state, setState] = useState<LoadState<RunStatus>>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    getRunStatus().then(
      (data) => {
        if (!cancelled) setState({ status: 'ready', data })
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: errorMessage(error) })
      },
    )
    return () => {
      cancelled = true
    }
  }, [version])

  return state
}
