"use client";

import { useState } from "react";
import { masteryPercent, nextRank, rankFor } from "@/lib/interview/ranks";
import { formatPercent, ratio } from "@/lib/interview/stats";
import type { UserSummary } from "@/lib/interview/types";
import { Bar, CARD } from "./parts";

/** Mastered / total per topic, as small bars. */
function Topics({ summary }: { summary: UserSummary }) {
  return (
    <ul className="space-y-2.5 text-sm" aria-label="Progress by topic">
      {summary.byCategory.map((c) => (
        <li key={c.category}>
          <span className="flex justify-between gap-2">
            <span className="text-slate-800 dark:text-slate-200">{c.category}</span>
            <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
              {c.mastered}/{c.total}
            </span>
          </span>
          <Bar value={c.total ? c.mastered / c.total : 0} className="mt-1 h-1.5" />
        </li>
      ))}
    </ul>
  );
}

interface RankCardProps {
  summary: UserSummary;
  onReset: () => void;
  /** "card": the framed card beside the question on wide screens. "sheet": the same content in the phone panel. */
  variant?: "card" | "sheet";
  /** Extra actions at the bottom (the phone panel adds "Browse all questions"). */
  children?: React.ReactNode;
}

/**
 * The visitor's rank (creature, name, joke), how many right answers until the next one, overall
 * numbers, progress by topic, and the reset.
 */
export default function RankCard({ summary, onReset, variant = "card", children }: RankCardProps) {
  const [confirming, setConfirming] = useState(false);
  const { masteredQuestions: mastered, totalQuestions: total } = summary;
  const rank = rankFor(mastered, total);
  const next = nextRank(mastered, total);
  const percent = masteryPercent(mastered, total);
  const attempts = summary.correctAttempts + summary.wrongAttempts;

  return (
    <section
      data-gym-card={variant === "card" ? "" : undefined}
      aria-label={variant === "card" ? "Your progress" : "Rank details"}
      className={variant === "card" ? CARD : ""}
    >
      {variant === "card" && <p className="font-mono text-xs tracking-widest text-slate-600 uppercase dark:text-slate-400">Your rank</p>}
      <div className={`flex items-center gap-4 ${variant === "card" ? "mt-3 flex-col text-center" : ""}`}>
        <span aria-hidden="true" className={variant === "card" ? "text-6xl leading-none" : "text-5xl leading-none"}>
          {rank.emoji}
        </span>
        <div>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100" data-testid="rank-name">
            {rank.name}
          </p>
          <p className="mt-1 text-sm text-slate-600 italic dark:text-slate-400">{rank.quip}</p>
        </div>
      </div>

      <p className="mt-5 flex justify-between font-mono text-xs text-slate-700 dark:text-slate-300">
        <span>{Math.floor(percent)}% mastered</span>
        <span>
          {mastered}/{total}
        </span>
      </p>
      <Bar value={total ? mastered / total : 0} className="mt-1.5 h-2" />
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        {next ? (
          <>
            {next.needed} more right {next.needed === 1 ? "answer" : "answers"} →{" "}
            <span aria-hidden="true">{next.rank.emoji} </span>
            <b className="text-slate-800 dark:text-slate-200">{next.rank.name}</b>
          </>
        ) : (
          "Top of the ladder. Nothing left to prove (until we add more questions)."
        )}
      </p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Your rank counts the questions in this run whose latest answer was right.</p>

      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        {[
          ["Answered", `${summary.answeredQuestions} / ${total}`],
          ["Accuracy", formatPercent(ratio(summary.correctAttempts, attempts))],
          ["Right", String(summary.correctAttempts)],
          ["Wrong", String(summary.wrongAttempts)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950/40">
            <dt className="text-xs text-slate-600 dark:text-slate-400">{label}</dt>
            <dd className="font-mono font-semibold text-slate-900 tabular-nums dark:text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5">
        <Topics summary={summary} />
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        {children}
        {confirming ? (
          <div role="alertdialog" aria-label="Confirm reset" className="rounded-xl bg-rose-50 p-3 dark:bg-rose-950/30">
            <p className="text-slate-800 dark:text-slate-200">Erase all your answers and go back to Brainless Slug? This can&apos;t be undone.</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  onReset();
                }}
                className="rounded-full bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Erase my progress
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full px-3 py-1.5 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={summary.everAnswered === 0}
            onClick={() => setConfirming(true)}
            className="text-slate-600 underline underline-offset-4 hover:text-slate-900 disabled:cursor-default disabled:no-underline disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:text-white"
          >
            Reset my progress
          </button>
        )}
      </div>
    </section>
  );
}
