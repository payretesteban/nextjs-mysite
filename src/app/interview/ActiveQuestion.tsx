"use client";

import { useEffect, useRef } from "react";
import { formatPercent, successRate } from "@/lib/interview/stats";
import type { AnswerResult, Question } from "@/lib/interview/types";
import { CARD, CategoryBadge, CodeBlock, RichText, splitPrompt } from "./parts";

type OptionState = "idle" | "selected" | "correct" | "wrong";

/** How an option looks: picked, right or wrong once graded, or plain. */
function optionState(option: string, selected: string | null, result: AnswerResult | null): OptionState {
  if (result) {
    if (option === result.correctOption) return "correct";
    return option === selected ? "wrong" : "idle";
  }
  return option === selected ? "selected" : "idle";
}

const TAG: Record<OptionState, string> = { idle: "", selected: "", correct: "Correct answer", wrong: "Your answer" };

const OPTION_CLASS: Record<OptionState, string> = {
  idle: "border-slate-200 bg-slate-50 text-slate-800 enabled:hover:border-sky-400 enabled:hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-200 dark:enabled:hover:border-sky-500 dark:enabled:hover:bg-sky-950/40",
  selected: "border-sky-500 bg-sky-50 text-slate-900 dark:bg-sky-950/40 dark:text-slate-100",
  correct: "border-emerald-500 bg-emerald-50 text-slate-900 dark:bg-emerald-950/40 dark:text-slate-100",
  wrong: "border-rose-500 bg-rose-50 text-slate-900 dark:bg-rose-950/40 dark:text-slate-100",
};

const KEY_CLASS: Record<OptionState, string> = {
  idle: "bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700",
  selected: "bg-sky-700 text-white",
  correct: "bg-emerald-700 text-white",
  wrong: "bg-rose-700 text-white",
};

/** True when a key press belongs to something else (typing, the ⌘K menu, a shortcut). */
function ignoreKey(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return true;
  const target = e.target as HTMLElement | null;
  if (target?.closest("input, textarea, select, [contenteditable='true'], dialog[open]")) return true;
  return Boolean(document.querySelector("dialog[open], [role='dialog']"));
}

interface ActiveQuestionProps {
  question: Question;
  /** Options in the order shown (shuffled each time the question appears). */
  options: string[];
  selected: string | null;
  result: AnswerResult | null;
  submitting: boolean;
  answerError: string | null;
  onAnswer: (choice: string) => void;
  onNext: () => void;
}

/**
 * The featured question: lettered options before answering, then right/wrong, the explanation and
 * "Next question". Keys 1–4 (or A–D) answer, Enter moves on. Focus goes to the new question after "Next".
 */
export default function ActiveQuestion({ question, options, selected, result, submitting, answerError, onAnswer, onNext }: ActiveQuestionProps) {
  const rate = successRate(question);
  const prompt = splitPrompt(question.prompt);
  const locked = submitting || result !== null;
  const heading = useRef<HTMLHeadingElement>(null);
  const firstQuestion = useRef(question.id);
  const nextButton = useRef<HTMLButtonElement>(null);

  // A new question (not the first one on the page): move focus to it, so keyboard and screen reader users follow
  useEffect(() => {
    if (question.id !== firstQuestion.current) heading.current?.focus({ preventScroll: true });
  }, [question.id]);

  // Once graded, put focus on the visible "Next question" (in the card on wide screens, in the rank bar on phones)
  useEffect(() => {
    if (!result) return;
    const visible = Array.from(document.querySelectorAll<HTMLElement>("[data-gym-next]")).find((el) => el.offsetParent !== null);
    (visible ?? nextButton.current)?.focus({ preventScroll: true });
  }, [result]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ignoreKey(e)) return;
      const index = "1234".indexOf(e.key) >= 0 ? Number(e.key) - 1 : "abcd".indexOf(e.key.toLowerCase());
      if (!locked && index >= 0 && index < options.length && e.key.length === 1) {
        e.preventDefault();
        onAnswer(options[index]);
      } else if (result && e.key === "Enter" && !(e.target as HTMLElement | null)?.closest("button, a")) {
        e.preventDefault();
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, options, result, onAnswer, onNext]);

  return (
    <div data-gym-card className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CategoryBadge category={question.category} />
        <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
          {question.attempts === 0
            ? "Not answered yet"
            : `Answered ${question.attempts} ${question.attempts === 1 ? "time" : "times"} · ${formatPercent(rate)} correct`}
        </p>
      </div>

      <h2 ref={heading} tabIndex={-1} className="mt-3 text-lg leading-snug font-semibold text-slate-900 outline-none sm:text-xl dark:text-slate-100">
        <RichText text={prompt.text} />
      </h2>
      {prompt.code && <CodeBlock code={prompt.code} />}

      <div className="mt-4 grid gap-2.5" role="group" aria-label="Answer options">
        {options.map((option, i) => {
          const state = optionState(option, selected, result);
          return (
            <button
              key={option}
              type="button"
              data-state={state}
              disabled={locked}
              onClick={() => onAnswer(option)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[15px] leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-default ${OPTION_CLASS[state]} ${result && state === "idle" ? "opacity-70" : ""}`}
            >
              <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold ${KEY_CLASS[state]}`}>
                {"ABCD"[i] ?? i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <RichText text={option} />
              </span>
              {TAG[state] && (
                <span className={`shrink-0 font-mono text-[11px] font-semibold ${state === "correct" ? "text-emerald-800 dark:text-emerald-300" : "text-rose-800 dark:text-rose-300"}`}>
                  {/* Phones: just a tick or cross, so the answer text keeps its width (the words stay for screen readers) */}
                  <span aria-hidden="true" className="text-base sm:hidden">
                    {state === "correct" ? "✓" : "✗"}
                  </span>
                  <span className="sr-only sm:not-sr-only">{TAG[state]}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {answerError && (
        <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-300">
          {answerError}
        </p>
      )}

      {result && (
        <div
          role="status"
          data-correct={result.correct}
          className={`mt-4 rounded-r-xl border-l-4 px-4 py-3 ${result.correct ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-rose-500 bg-rose-50 dark:bg-rose-950/30"}`}
        >
          <strong className="text-slate-900 dark:text-slate-100">{result.correct ? "Correct!" : "Not quite."}</strong>
          <p className="mt-1 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <RichText text={result.explanation} />
          </p>
        </div>
      )}

      {result ? (
        // Phones use the "Next" in the rank bar at the bottom of the screen
        <div className="mt-4 hidden flex-wrap items-center gap-3 lg:flex">
          <button
            ref={nextButton}
            type="button"
            data-gym-next
            onClick={onNext}
            className="rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Next question
            <span aria-hidden="true"> →</span>
          </button>
          <span className="hidden text-xs text-slate-600 sm:inline dark:text-slate-400">or press Enter</span>
        </div>
      ) : (
        <p className="mt-4 hidden text-xs text-slate-600 lg:block dark:text-slate-400">Tip: press 1–4 (or A–D) to answer.</p>
      )}
    </div>
  );
}
