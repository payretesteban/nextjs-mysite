"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getSummary, resetProgress } from "@/lib/interview/api";
import { rankById, rankFor, rankIndex, type Rank } from "@/lib/interview/ranks";
import type { Category, Question } from "@/lib/interview/types";
import ActiveQuestion from "./ActiveQuestion";
import { RankUp, SharedRank } from "./Celebrations";
import { CategoryFilter } from "./parts";
import QuestionBrowser from "./QuestionBrowser";
import RankCard from "./RankCard";
import RankDock from "./RankDock";
import { RunDone, RunProgress } from "./RunProgress";
import { useActiveQuestion } from "./useActiveQuestion";
import { PAGE_SIZE, useQuestions } from "./useQuestions";
import { useRun } from "./useRun";
import { useSummary } from "./useSummary";

/** id of the "Browse all questions" panel, so the phone rank panel can open it. */
const BROWSER_ID = "all-questions";

/**
 * The Tech interview gym (design B): the rank card with progress by topic on the left, the topic filter,
 * the active question and "Browse all questions" on the right. Below lg (phones, tablets) the question
 * comes first and the rank moves to a bar pinned to the bottom of the screen (RankDock). After each answer it
 * checks the rank and shows "Rank up!" when the visitor climbs. Questions come in runs of 100 (never-answered
 * questions first); the line above the question shows the run's progress. A shared link (?rank=duck) shows a banner.
 * Everything runs in the browser: questions come from /interview/questions.json, progress stays in storage.
 */
export default function InterviewGym() {
  const [category, setCategory] = useState<Category | null>(null);
  const [page, setPage] = useState(1);
  // Bumped after every answer so the list order/stats and the summary refetch
  const [version, setVersion] = useState(0);
  const [rankUp, setRankUp] = useState<{ rank: Rank; previous: Rank | null } | null>(null);
  const [hideShared, setHideShared] = useState(false);
  const questionRef = useRef<HTMLElement>(null);

  const sharedRank = rankById(useSearchParams().get("rank"));
  const summary = useSummary(version);
  const run = useRun(version);
  // The rank before this answer, from the summary currently on screen
  const currentRank = summary.status === "ready" ? rankFor(summary.data.masteredQuestions, summary.data.totalQuestions) : null;

  /** After an answer: refresh the list and summary, and celebrate if the rank went up. */
  const onAnswered = () => {
    setVersion((v) => v + 1);
    const before = currentRank;
    void getSummary().then((s) => {
      const after = rankFor(s.masteredQuestions, s.totalQuestions);
      if (before && rankIndex(after) > rankIndex(before)) setRankUp({ rank: after, previous: before });
    });
  };

  const active = useActiveQuestion(category, onAnswered);
  const list = useQuestions(category, page, version);

  const changeCategory = (next: Category | null) => {
    setCategory(next);
    setPage(1);
    // Nothing on screen (this topic's part of the run is done): load one from the new topic
    if (active.state.phase === "done") void active.next(next);
  };

  const handleReset = async () => {
    await resetProgress();
    setRankUp(null);
    setPage(1);
    await active.restart();
    setVersion((v) => v + 1);
  };

  /** Ends this run and starts another (never-answered questions first). */
  const newRun = async () => {
    await active.restart();
    setVersion((v) => v + 1);
  };

  /** Picks a question from the list and brings it into view. */
  const select = (question: Question) => {
    active.select(question);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    questionRef.current?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  /** Opens "Browse all questions" and scrolls to it (from the phone rank panel). */
  const browse = () => {
    const el = document.getElementById(BROWSER_ID) as HTMLDetailsElement | null;
    if (!el) return;
    el.open = true;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const activeId = active.state.phase === "ready" ? active.state.question.id : null;
  const totalPages = list.state.status === "ready" ? Math.max(1, Math.ceil(list.state.data.total / PAGE_SIZE)) : 1;
  const state = active.state;

  return (
    <div className="grid gap-6 pb-24 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:pb-0">
      <aside className="hidden lg:sticky lg:top-24 lg:block">
        {summary.status === "ready" && <RankCard summary={summary.data} onReset={() => void handleReset()} />}
        {summary.status === "loading" && <div className="h-40 animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-900" />}
      </aside>

      <div className="min-w-0 space-y-4">
        {sharedRank && !hideShared && <SharedRank rank={sharedRank} onClose={() => setHideShared(true)} />}
        {rankUp && (
          // Phones: floats just above the rank bar; wide screens: above the question
          <div className="fixed inset-x-3 bottom-28 z-30 lg:static">
            <RankUp rank={rankUp.rank} previous={rankUp.previous} onClose={() => setRankUp(null)} />
          </div>
        )}

        <CategoryFilter value={category} onChange={changeCategory} />
        {run.status === "ready" && <RunProgress run={run.data} onNewRun={() => void newRun()} />}

        <section ref={questionRef} aria-label="Active question" className="scroll-mt-24">
          {state.phase === "loading" && <div className="h-72 animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none dark:bg-slate-900" />}
          {state.phase === "error" && (
            <div role="alert" className="rounded-2xl border border-rose-200 p-5 dark:border-rose-900">
              <p className="text-rose-700 dark:text-rose-300">{state.message}</p>
              <button type="button" onClick={() => void active.retry()} className="mt-2 font-semibold text-sky-800 underline dark:text-sky-300">
                Try again
              </button>
            </div>
          )}
          {state.phase === "done" && (
            <RunDone
              run={run.status === "ready" ? run.data : null}
              category={category}
              onNewRun={() => void newRun()}
              onAllTopics={() => changeCategory(null)}
            />
          )}
          {state.phase === "ready" && (
            <ActiveQuestion
              question={state.question}
              options={state.options}
              selected={state.selected}
              result={state.result}
              submitting={state.submitting}
              answerError={state.answerError}
              onAnswer={(choice) => void active.answer(choice)}
              onNext={() => void active.next()}
            />
          )}
        </section>

        <QuestionBrowser
          id={BROWSER_ID}
          state={list.state}
          activeId={activeId}
          page={page}
          totalPages={totalPages}
          onSelect={select}
          onPage={setPage}
          onRetry={list.retry}
        />
      </div>

      {summary.status === "ready" && (
        <RankDock
          summary={summary.data}
          onReset={() => void handleReset()}
          onNext={state.phase === "ready" && state.result ? () => void active.next() : null}
          onBrowse={browse}
        />
      )}
    </div>
  );
}
