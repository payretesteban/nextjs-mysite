"use client";

import { formatPercent, successRate } from "@/lib/interview/stats";
import type { LoadState, Page, Question } from "@/lib/interview/types";
import { CategoryBadge, RichText, splitPrompt } from "./parts";

interface QuestionBrowserProps {
  id?: string;
  state: LoadState<Page<Question>>;
  activeId: string | null;
  page: number;
  totalPages: number;
  onSelect: (question: Question) => void;
  onPage: (page: number) => void;
  onRetry: () => void;
}

/**
 * "Browse all questions": a folded list (current topic filter, least-practised first) where any question can
 * be picked as the active one, with Previous / Next pages.
 */
export default function QuestionBrowser({ id, state, activeId, page, totalPages, onSelect, onPage, onRetry }: QuestionBrowserProps) {
  const total = state.status === "ready" ? state.data.total : null;
  return (
    <details id={id} className="group scroll-mt-24 rounded-2xl border border-slate-200 dark:border-slate-800">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold text-sky-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-sky-300 dark:hover:bg-slate-900">
        <span aria-hidden="true" className="transition-transform group-open:rotate-90 motion-reduce:transition-none">
          ▸
        </span>
        Browse all {total ?? ""} questions
      </summary>
      <div className="px-3 pb-4 sm:px-5">
        {state.status === "loading" && <p className="px-2 text-sm text-slate-600 dark:text-slate-400">Loading questions…</p>}
        {state.status === "error" && (
          <div role="alert" className="px-2 text-sm">
            <p className="text-rose-700 dark:text-rose-300">{state.message}</p>
            <button type="button" onClick={onRetry} className="mt-1 font-semibold text-sky-800 underline dark:text-sky-300">
              Try again
            </button>
          </div>
        )}
        {state.status === "ready" &&
          (state.data.items.length === 0 ? (
            <p className="px-2 text-sm text-slate-600 dark:text-slate-400">No questions in this category.</p>
          ) : (
            <ul aria-label="All questions" className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.data.items.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    aria-current={q.id === activeId ? "true" : undefined}
                    onClick={() => onSelect(q)}
                    className="flex w-full flex-col gap-1.5 rounded-xl px-2 py-3 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-[current]:bg-sky-50 sm:flex-row sm:items-center sm:gap-3 dark:hover:bg-slate-900 dark:aria-[current]:bg-sky-950/40"
                  >
                    <CategoryBadge category={q.category} />
                    <span className="line-clamp-2 min-w-0 flex-1 text-sm text-slate-800 dark:text-slate-200">
                      <RichText text={splitPrompt(q.prompt).text} />
                    </span>
                    <span className="shrink-0 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {q.lastCorrect === true && <span className="text-emerald-700 dark:text-emerald-400">✓ </span>}
                      Attempts: {q.attempts} · Success: {formatPercent(successRate(q))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        {totalPages > 1 && (
          <nav aria-label="Pagination" className="mt-3 flex items-center justify-between gap-3 px-2 text-sm">
            <button
              type="button"
              onClick={() => onPage(page - 1)}
              disabled={page <= 1}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
            >
              Previous
            </button>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => onPage(page + 1)}
              disabled={page >= totalPages}
              className="rounded-full border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </details>
  );
}
