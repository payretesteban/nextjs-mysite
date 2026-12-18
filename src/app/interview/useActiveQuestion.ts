"use client";

import { useCallback, useEffect, useRef, useState } from 'react'
import { getNextQuestion, startNewRun, submitAnswer } from '@/lib/interview/api'
import { errorMessage } from '@/lib/interview/errors'
import { randomSeed, shuffle } from '@/lib/interview/sorting'
import type { AnswerResult, Category, Question } from '@/lib/interview/types'

export type ActiveState =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  /** Nothing left in this run (or in this run's part of the selected topic). */
  | { phase: 'done' }
  | {
      phase: 'ready'
      question: Question
      /** The options in the order shown. Reshuffled each time the question is shown. */
      options: string[]
      /** Text of the chosen option. */
      selected: string | null
      result: AnswerResult | null
      submitting: boolean
      /** Set when submitting the answer failed; the user can try again. */
      answerError: string | null
    }

interface UseActiveQuestion {
  state: ActiveState
  /** Make a specific question (e.g. picked from the list) the active one. */
  select: (question: Question) => void
  answer: (choice: string) => Promise<void>
  /** Load the next question of the run for the current filter (or for `category`, when switching topics). */
  next: (category?: Category | null) => Promise<void>
  /** Start a new run (questions never answered first) and load its first question. */
  restart: () => Promise<void>
  retry: () => Promise<void>
}

type ReadyState = Extract<ActiveState, { phase: 'ready' }>

function ready(question: Question): ReadyState {
  return { phase: 'ready', question, options: shuffle(question.options, randomSeed()), selected: null, result: null, submitting: false, answerError: null }
}

/**
 * Owns the single "active question": which one it is, the chosen option, and
 * the graded result. `category` only scopes what "next" picks; changing it
 * does not swap out a question the user is looking at.
 */
export function useActiveQuestion(category: Category | null, onAnswered: () => void): UseActiveQuestion {
  const [state, setState] = useState<ActiveState>({ phase: 'loading' })
  const categoryRef = useRef(category)
  const answeredIds = useRef(new Set<string>())
  // Incremented on every load/select so slow responses for a replaced question are ignored.
  const token = useRef(0)

  useEffect(() => {
    categoryRef.current = category
  }, [category])

  const next = useCallback(async (category?: Category | null): Promise<void> => {
    if (category !== undefined) categoryRef.current = category
    const mine = ++token.current
    try {
      const question = await getNextQuestion({
        category: categoryRef.current,
        excludeIds: answeredIds.current,
      })
      if (mine !== token.current) return
      setState(question ? ready(question) : { phase: 'done' })
    } catch (error: unknown) {
      if (mine === token.current) setState({ phase: 'error', message: errorMessage(error) })
    }
  }, [])

  // Load the first question. next() only sets state after its await, so this doesn't render twice in a row.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void next()
  }, [next])

  const select = useCallback((question: Question): void => {
    token.current += 1
    setState(ready(question))
  }, [])

  const restart = useCallback(async (): Promise<void> => {
    answeredIds.current.clear()
    setState({ phase: 'loading' })
    await startNewRun()
    await next()
  }, [next])

  const retry = useCallback(async (): Promise<void> => {
    setState({ phase: 'loading' })
    await next()
  }, [next])

  const answer = async (choice: string): Promise<void> => {
    if (state.phase !== 'ready' || state.result || state.submitting) return
    const { question } = state
    const mine = token.current
    setState({ ...state, selected: choice, submitting: true, answerError: null })
    try {
      const result = await submitAnswer(question.id, choice)
      answeredIds.current.add(question.id)
      onAnswered()
      if (mine !== token.current) return
      // Keep the same option order so the layout doesn't jump when the result appears.
      setState({ ...state, question: result.question, selected: choice, result, submitting: false, answerError: null })
    } catch (error: unknown) {
      if (mine !== token.current) return
      setState({ ...state, selected: null, submitting: false, answerError: errorMessage(error) })
    }
  }

  return { state, select, answer, next, restart, retry }
}
