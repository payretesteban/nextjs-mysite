import { Suspense } from "react";
import type { Metadata } from "next";
import { Animated } from "@/lib/animations";
import { RANKS } from "@/lib/interview/ranks";
import InterviewGym from "./InterviewGym";

export const metadata: Metadata = {
  title: "Tech interview gym",
  description:
    "Practice technical interview questions on React, JavaScript, TypeScript, CSS, front-end architecture, backend and APIs, and climb from Brainless Slug to Technical Super Wizard.",
};

/**
 * Tech interview gym: multiple-choice interview practice with a humorous rank. A static page; all the
 * work happens in the browser (InterviewGym). Suspense is needed because the gym reads `?rank=` from the
 * address (shared ranks) without making the page server-rendered on every visit.
 */
export default function InterviewPage() {
  const first = RANKS[0];
  const last = RANKS[RANKS.length - 1];
  return (
    <div className="container mx-auto min-h-screen max-w-3xl p-8 xl:max-w-6xl">
      <section className="mb-5 sm:mb-8">
        <p className="font-mono text-xs font-semibold tracking-widest text-sky-700 uppercase dark:text-sky-400">Lab · Interview practice</p>
        <h1 className="mt-1 text-3xl font-bold sm:mt-2 sm:text-4xl">
          <Animated>Tech interview gym</Animated>
        </h1>
        {/* Phones skip the intro so the question is on screen straight away */}
        <p className="mt-3 hidden max-w-2xl text-slate-600 sm:block dark:text-slate-400">
          Questions on React, JavaScript, TypeScript, CSS, front-end architecture, backend and APIs. Answer, read why, and climb from{" "}
          {first.emoji} {first.name} to {last.emoji} {last.name}. Your progress stays in this browser.
        </p>
        <p className="mt-2 hidden max-w-2xl text-xs text-slate-600 sm:block dark:text-slate-400">
          Answers are checked right here in your browser, so a curious developer could peek at them. Only your rank would know.
        </p>
      </section>

      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-900" />}>
        <InterviewGym />
      </Suspense>
    </div>
  );
}
