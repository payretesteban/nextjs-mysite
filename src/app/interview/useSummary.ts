"use client";

import { useEffect, useState } from 'react'
import { getSummary } from '@/lib/interview/api'
import { errorMessage } from '@/lib/interview/errors'
import type { LoadState, UserSummary } from '@/lib/interview/types'

/** Loads the user's overall numbers; refetches whenever `version` changes. */
export function useSummary(version: number): LoadState<UserSummary> {
  const [state, setState] = useState<LoadState<UserSummary>>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    getSummary().then(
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
