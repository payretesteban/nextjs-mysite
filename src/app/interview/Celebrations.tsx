"use client";

import { useState } from "react";
import { RANKS, rankIndex, type Rank } from "@/lib/interview/ranks";

/** The address that shows someone else this rank: /interview?rank=duck. */
export function shareUrl(rank: Rank): string {
  return `${window.location.origin}/interview?rank=${rank.id}`;
}

/**
 * "Rank up!" card shown after an answer lifts the visitor into a new rank, with a share button that copies
 * a link to their rank (or opens the phone's share sheet). The creature pops in (still for reduced motion).
 */
export function RankUp({ rank, previous, onClose }: { rank: Rank; previous: Rank | null; onClose: () => void }) {
  const [copied, setCopied] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    const url = shareUrl(rank);
    const text = `I'm a ${rank.name} ${rank.emoji} in Esteban's Tech interview gym. Can you beat it?`;
    try {
      if (navigator.share && window.matchMedia?.("(pointer: coarse)").matches) {
        await navigator.share({ title: "Tech interview gym", text, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div
      role="status"
      data-gym-rankup
      className="animate-fade-up flex flex-col items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-center sm:flex-row sm:text-left dark:border-amber-500/40 dark:bg-amber-950/30"
    >
      <span aria-hidden="true" className="animate-rank-pop text-6xl leading-none">
        {rank.emoji}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-xs font-semibold tracking-widest text-amber-800 uppercase dark:text-amber-300">Rank up!</p>
        <p className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">You&apos;re now a {rank.name}</p>
        <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300">
          {previous ? <>Goodbye, {previous.name}. </> : null}
          {rank.quip}
        </p>
        {copied === "copied" && <p className="mt-1 text-xs text-emerald-800 dark:text-emerald-300">Link copied. Go brag.</p>}
        {copied === "failed" && <p className="mt-1 text-xs break-all text-slate-700 dark:text-slate-300">Copy this link: {shareUrl(rank)}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={() => void share()}
          className="rounded-full border border-amber-400 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-amber-500/60 dark:text-amber-200 dark:hover:bg-amber-900/40"
        >
          Share my rank
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          Keep going
        </button>
      </div>
    </div>
  );
}

/** Banner for someone who opened a shared rank link: shows the rank and dares them to beat it. */
export function SharedRank({ rank, onClose }: { rank: Rank; onClose: () => void }) {
  const position = rankIndex(rank) + 1;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-900 dark:bg-sky-950/30">
      <span aria-hidden="true" className="text-4xl leading-none">
        {rank.emoji}
      </span>
      <p className="min-w-0 flex-1 text-sm text-slate-800 dark:text-slate-200">
        Someone shared their rank: <b>{rank.name}</b> (rank {position} of {RANKS.length}). Think you can beat it? Answer away.
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Hide the shared rank"
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-slate-400 dark:hover:bg-sky-900/40"
      >
        ✕
      </button>
    </div>
  );
}
