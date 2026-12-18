"use client";

import type { RunStatus } from "@/lib/interview/types";
import { Bar } from "./parts";

/**
 * One line above the question: how far into the current run of (up to) 100 questions you are, how many
 * you got right, and "New run". Kept to a single line so phones still see the question first.
 */
export function RunProgress({ run, onNewRun }: { run: RunStatus; onNewRun: () => void }) {
  return (
    <div data-gym-run className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
      <p className="shrink-0">
        <span className="font-semibold text-slate-800 dark:text-slate-200">Run</span>{" "}
        <span className="font-mono">
          {run.answered}/{run.size}
        </span>
        <span aria-hidden="true"> · </span>
        <span className="sr-only">, </span>
        {run.right} right
      </p>
      <Bar value={run.size ? run.answered / run.size : 0} className="h-1.5 min-w-8 flex-1" />
      <button
        type="button"
        onClick={onNewRun}
        disabled={run.answered === 0}
        className="shrink-0 font-semibold text-sky-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-default disabled:opacity-50 disabled:hover:no-underline dark:text-sky-300"
      >
        New run
      </button>
    </div>
  );
}

/** Shown when nothing is left: the run is over, or this topic's part of it is. */
export function RunDone({
  run,
  category,
  onNewRun,
  onAllTopics,
}: {
  run: RunStatus | null;
  category: string | null;
  onNewRun: () => void;
  onAllTopics: () => void;
}) {
  const finished = !run || run.complete || !category;
  const percent = run && run.answered ? Math.round((run.right / run.answered) * 100) : 0;
  return (
    <div className="rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      {finished ? (
        <>
          <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Run complete<span aria-hidden="true"> 🏁</span>
          </p>
          {run && (
            <p className="mt-1 text-slate-700 dark:text-slate-300">
              {run.answered} questions, {run.right} right ({percent}%). Impressive stamina.
            </p>
          )}
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">A new run starts with the questions you haven&apos;t answered yet.</p>
        </>
      ) : (
        <p className="text-slate-800 dark:text-slate-200">
          No {category} questions left in this run. Pick another topic, or start a new run.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={onNewRun}
          className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          Start a new run
        </button>
        {!finished && (
          <button
            type="button"
            onClick={onAllTopics}
            className="text-sm font-semibold text-sky-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-sky-300"
          >
            Show all topics
          </button>
        )}
      </div>
    </div>
  );
}
