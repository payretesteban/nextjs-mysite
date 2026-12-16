"use client";

import { useEffect, useState } from 'react'
import { listQuestions } from '@/lib/interview/api'
import { errorMessage } from '@/lib/interview/errors'
import type { Category, LoadState, Page, Question } from '@/lib/interview/types'

export const PAGE_SIZE = 8

interface UseQuestions {
  state: LoadState<Page<Question>>
  retry: () => void
}

/**
 * Loads one page of the question list. Refetches when the filter or page changes,
 * or when `version` changes (bumped after each answer so stats and order refresh).
 */
export function useQuestions(category: Category | null, page: number, version: number): UseQuestions {
  const [state, setState] = useState<LoadState<Page<Question>>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    listQuestions({ category, page, pageSize: PAGE_SIZE }).then(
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
  }, [category, page, version, attempt])

  return {
    state,
    retry: () => {
      setState({ status: 'loading' })
      setAttempt((n) => n + 1)
    },
  }
}
