"use client";

import { CATEGORIES, type Category } from "@/lib/interview/types";

/**
 * Text with `inline code` (backticks, as written in the question file) shown in a code font.
 * Everything else is plain text, so nothing in the file can inject HTML.
 */
export function RichText({ text }: { text: string }) {
  const parts = text.split(/`([^`]+)`/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <code
            key={i}
            className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-sky-800 dark:bg-slate-800 dark:text-sky-300"
          >
            {part}
          </code>
        ) : (
          part
        )
      )}
    </>
  );
}

/**
 * Splits a prompt into its question and an optional code block: everything after the first blank line
 * is code (e.g. "What is the output order?\n\nconsole.log('A')…"), shown with its line breaks.
 */
export function splitPrompt(prompt: string): { text: string; code: string | null } {
  const at = prompt.indexOf("\n\n");
  if (at === -1) return { text: prompt, code: null };
  return { text: prompt.slice(0, at), code: prompt.slice(at + 2) };
}

/** A question's code sample: monospace, line breaks kept, scrolls sideways on narrow screens. */
export function CodeBlock({ code }: { code: string }) {
  return (
    // Focusable so keyboard users can scroll a long line sideways
    <pre tabIndex={0} className="mt-3 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded-xl bg-slate-100 px-4 py-3 font-mono text-sm leading-relaxed text-slate-800 dark:bg-slate-950 dark:text-sky-200">
      <code>{code}</code>
    </pre>
  );
}

/** Small pill with the question's topic. */
export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-sky-800 ring-1 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:ring-sky-900">
      {category}
    </span>
  );
}

/** Row of topic chips; exactly one is selected ("All" = null). */
export function CategoryFilter({ value, onChange }: { value: Category | null; onChange: (category: Category | null) => void }) {
  const options: (Category | null)[] = [null, ...CATEGORIES];
  return (
    // Phones: one row that scrolls sideways (bleeding to the screen edges); wider screens: wraps
    <div
      className="-mx-8 flex gap-2 overflow-x-auto px-8 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
      role="group"
      aria-label="Filter by category"
    >
      {options.map((option) => (
        <button
          key={option ?? "all"}
          type="button"
          data-gym-chip
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-sm text-slate-700 transition-colors hover:border-sky-400 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:font-semibold aria-pressed:text-white dark:border-slate-700 dark:text-slate-300 dark:hover:border-sky-500 dark:hover:text-white dark:aria-pressed:border-sky-400 dark:aria-pressed:bg-sky-400 dark:aria-pressed:text-slate-950"
        >
          {option ?? "All"}
        </button>
      ))}
    </div>
  );
}

/** Shared card frame (Circuit gives it the glowing gradient edge, see themes.css). */
export const CARD =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900";

/** A progress bar from 0 to 1 (decorative; the numbers are always shown as text next to it). */
export function Bar({ value, className = "h-2" }: { value: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`block overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800 ${className}`}>
      <span
        data-gym-bar
        className="block h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-[width] duration-500 motion-reduce:transition-none"
        style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
      />
    </span>
  );
}
