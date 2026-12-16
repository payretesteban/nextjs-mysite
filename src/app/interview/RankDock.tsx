"use client";

import { useEffect, useRef, useState } from "react";
import { masteryPercent, nextRank, rankFor } from "@/lib/interview/ranks";
import type { UserSummary } from "@/lib/interview/types";
import { Bar } from "./parts";
import RankCard from "./RankCard";

interface RankDockProps {
  summary: UserSummary;
  onReset: () => void;
  /** Set once the current question is graded: shows "Next" in the bar, where the thumb is. */
  onNext: (() => void) | null;
  /** Opens the "Browse all questions" list on the page. */
  onBrowse: () => void;
}

/**
 * Phones and tablets (below lg): a slim bar pinned to the bottom of the screen with the rank, a progress
 * bar and how many right answers until the next rank, plus "Next" once a question is graded. Tapping the
 * rank opens a panel from the bottom (native <dialog>: focus stays inside, Esc closes) with the full rank
 * card, "Browse all questions" and the reset. Swipe the panel down, or tap outside it, to close it.
 */
export default function RankDock({ summary, onReset, onNext, onBrowse }: RankDockProps) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const swipeStart = useRef<number | null>(null);
  const { masteredQuestions: mastered, totalQuestions: total } = summary;
  const rank = rankFor(mastered, total);
  const next = nextRank(mastered, total);

  // Open/close the native dialog with the state (older browsers without showModal just get the open attribute)
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", "");
    } else if (!open && el.open) {
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    }
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <div
        data-gym-dock
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden print:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <span aria-hidden="true" className="text-3xl leading-none">
              {rank.emoji}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">{rank.name}</span>
                <span className="shrink-0 font-mono text-xs text-slate-600 dark:text-slate-400">
                  {mastered}/{total}
                </span>
              </span>
              <Bar value={total ? mastered / total : 0} className="mt-1 h-1.5" />
              <span className="mt-1 block truncate text-xs text-slate-600 dark:text-slate-400">
                {next ? (
                  <>
                    {next.needed} more → <span aria-hidden="true">{next.rank.emoji}</span>
                    <span className="sr-only">{next.rank.name}</span> · tap for details
                  </>
                ) : (
                  "Top of the ladder · tap for details"
                )}
              </span>
              <span className="sr-only">. {Math.floor(masteryPercent(mastered, total))}% mastered. Show your progress.</span>
            </span>
            {!onNext && (
              <span aria-hidden="true" className="text-sky-700 dark:text-sky-400">
                ▴
              </span>
            )}
          </button>
          {onNext && (
            <button
              type="button"
              data-gym-next
              aria-label="Next question"
              onClick={onNext}
              className="shrink-0 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              Next <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
      </div>

      <dialog
        ref={dialog}
        aria-label="Your rank and progress"
        onClose={close}
        onCancel={close}
        // A tap on the dimmed backdrop (outside the panel) closes it
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[85vh] w-full max-w-none overflow-y-auto rounded-t-3xl border-t border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50 open:animate-fade-up lg:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
      >
        {open && (
          <div className="px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {/* Drag handle: swipe down to close */}
            <div
              className="flex cursor-grab touch-none justify-center py-2"
              onPointerDown={(e) => {
                swipeStart.current = e.clientY;
              }}
              onPointerUp={(e) => {
                if (swipeStart.current !== null && e.clientY - swipeStart.current > 50) close();
                swipeStart.current = null;
              }}
            >
              <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={close}
                className="rounded-full px-3 py-1 text-sm text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
            <RankCard
              summary={summary}
              variant="sheet"
              onReset={() => {
                close();
                onReset();
              }}
            >
              <button
                type="button"
                onClick={() => {
                  close();
                  onBrowse();
                }}
                className="font-semibold text-sky-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-sky-300"
              >
                Browse all questions
              </button>
            </RankCard>
          </div>
        )}
      </dialog>
    </>
  );
}
