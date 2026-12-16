"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { SanityLink } from "@/lib/types";
import { useAnimation } from "./context/AnimationContext";
import { useContact } from "./contact/ContactProvider";
import CommandMenu, { Icon, Kbd, iconForUrl, isExternalUrl, type MenuItem } from "./command-menu";
import ThemePicker from "./theme/ThemePicker";
import { setTheme, useTheme } from "./theme/useTheme";
import { availableThemes } from "@/lib/themes";
import { RESUME_PATH } from "@/lib/site";

// Pages that show the same full menu as the homepage
const FULL_MENU_PATHS = ["/", "/tests", "/performance", "/adventure", "/services", "/posts", "/site-log", "/read-listen", "/scope", "/ai-cost-case", "/interview"];

/** Subscribe function for useSyncExternalStore when the value never changes after load. */
const noopSubscribe = () => () => {};

/**
 * False during the server render and hydration, true afterwards. Anything that depends on the
 * current URL must wait for this: the server-rendered layout doesn't always know the pathname,
 * and rendering different menu items on the client causes a hydration error (React #418).
 */
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** ⌘K on Apple devices, Ctrl K elsewhere (server render assumes Ctrl K). */
function useShortcutLabel() {
  return useSyncExternalStore(
    noopSubscribe,
    () => (/Mac|iPhone|iPad/i.test(navigator.userAgent) ? "⌘K" : "Ctrl K"),
    () => "Ctrl K"
  );
}

/**
 * Sticky site header: the <EP/> logo, the fun mode timer, the theme picker and the button that opens the
 * command menu (which also lists the themes).
 * Builds the menu items from the Sanity links and handles the ⌘K, Ctrl+K and "/" shortcuts.
 * @param props.links - Sanity links shown in the menu (internal ones only on FULL_MENU_PATHS pages).
 * @param props.name - Owner's name; used for the logo initials and the home link label.
 */
export default function Header({
  links,
  name = "Esteban Payret",
}: {
  links: SanityLink[];
  name?: string;
}) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  // Pathname used for rendering: null until hydrated so server and client markup match
  const currentPath = hydrated ? pathname : null;
  const { getNextAnimation, effect, timeLeft, stop, reducedMotion, secretFound } = useAnimation();
  const contact = useContact();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shortcut = useShortcutLabel();
  const [prevPathname, setPrevPathname] = useState(pathname);

  const animationsRunning = effect !== null;
  const { theme } = useTheme();

  // Close the menu when the route changes (adjusting state during render, no effect needed)
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  // ⌘K / Ctrl+K toggles the menu; "/" opens it when you're not typing
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, [contenteditable]");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCopied(false);
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Menu entries: contact action, home, one per link, plus a "copy email" action for mailto: links
  const items = useMemo<MenuItem[]>(() => {
    // Internal links are only shown on pages that use the full global menu
    const visibleLinks = currentPath !== null && FULL_MENU_PATHS.includes(currentPath)
      ? links
      : links.filter((l) => l.category !== "internal");

    const result: MenuItem[] = [];
    if (contact) {
      result.push({
        id: "contact",
        label: "Let’s work together",
        group: "Actions",
        icon: "send",
        hint: "Consulting or full-time",
        keywords: "contact hire email consulting freelance job full-time work",
        run: () => contact.open(),
      });
    }
    if (!links.some((l) => l.url === "/")) {
      result.push({ id: "home", label: "Home", group: "Pages", icon: "home", href: "/", current: currentPath === "/" });
    }

    for (const link of visibleLinks) {
      if (link.class?.includes("funky")) {
        result.push({
          id: link._id,
          label: animationsRunning && effect ? `Next effect (${effect.name} · ${timeLeft}s)` : link.title,
          group: "Actions",
          icon: "sparkles",
          keywords: `${link.title} fun animation party`,
          run: getNextAnimation,
        });
        continue;
      }

      const external = Boolean(link.external) || isExternalUrl(link.url);
      result.push({
        id: link._id,
        label: link.title,
        group: external ? "Elsewhere" : "Pages",
        icon: iconForUrl(link.url, link.title),
        href: link.url,
        external,
        current: !external && currentPath === link.url,
        hint: external ? undefined : currentPath === link.url ? "Current page" : undefined,
        keywords: link.url,
      });

      if (link.url.startsWith("mailto:")) {
        const email = link.url.slice(7).split("?")[0];
        result.push({
          id: `${link._id}-copy`,
          label: copied ? "Copied to clipboard" : "Copy email address",
          group: "Actions",
          icon: copied ? "check" : "copy",
          hint: email,
          keywords: "email contact",
          run: async () => {
            try {
              await navigator.clipboard.writeText(email);
              setCopied(true);
            } catch {
              window.location.href = link.url;
            }
          },
        });
      }
    }
    // The resume PDF, on every page (unless a Sanity link already points to it)
    if (!links.some((l) => /resume|\bcv\b/i.test(`${l.url} ${l.title}`))) {
      result.push({
        id: "resume",
        label: "Resume",
        group: "Pages",
        icon: "resume",
        href: RESUME_PATH,
        external: true,
        hint: "PDF",
        keywords: "resume cv curriculum vitae pdf experience work history download",
      });
    }
    // Themes (after hydration, so seasonal ones match today's date)
    if (hydrated) {
      for (const t of availableThemes(new Date())) {
        result.push({
          id: `theme-${t.id}`,
          label: `Theme: ${t.name}`,
          group: "Actions",
          icon: "palette",
          hint: t.id === theme ? "Current" : undefined,
          keywords: `theme colours colors look appearance ${t.description}`,
          run: () => setTheme(t.id),
        });
      }
    }
    return result;
  }, [links, currentPath, animationsRunning, effect, timeLeft, getNextAnimation, copied, contact, hydrated, theme]);

  // Reset the "Copied" label whenever the menu closes
  const onOpenChange = useCallback((o: boolean) => {
    setOpen(o);
    if (!o) setCopied(false);
  }, []);

  return (
    <header className="print:hidden sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-md dark:border-slate-800/70 dark:bg-[#0a0a0a]/80">
      <nav aria-label="Main" className="container mx-auto flex max-w-3xl xl:max-w-6xl items-center gap-3 px-8 py-4">
        <Link href="/" aria-label={`${name} — home`} title={name} className="group flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
          {/* Code-tag logo: <EP/> with a blinking cursor */}
          <span
            aria-hidden="true"
            className="flex h-8 shrink-0 items-center rounded-lg bg-slate-900 px-2 font-mono text-xs font-bold text-white shadow-sm transition-shadow group-hover:shadow-md dark:bg-white dark:text-slate-900"
          >
            <span className="text-sky-400 transition-transform duration-200 group-hover:-translate-x-0.5 dark:text-sky-600">&lt;</span>
            <span>
              {name
                .split(/\s+/)
                .map((w) => w[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </span>
            <span className="text-sky-400 transition-transform duration-200 group-hover:translate-x-0.5 dark:text-sky-600">/&gt;</span>
            <span className="animate-caret ml-0.5 h-3.5 w-[2px] rounded-full bg-emerald-400 dark:bg-emerald-500" />
          </span>
        </Link>

        <span className="flex-1" />

        {/* Fun mode pill: which effect is playing, seconds left, Next and Stop */}
        {effect && (
          <span className="funky inline-flex shrink-0 items-center gap-1 rounded-full py-1 pr-1 pl-3 text-xs tabular-nums">
            <span aria-hidden="true">{effect.emoji}</span>
            <span className="hidden sm:inline">
              {effect.name}
              {reducedMotion && " (calm)"}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span>{timeLeft}s</span>
            <button
              type="button"
              onClick={getNextAnimation}
              aria-label={`Fun mode: ${effect.name}, ${timeLeft} seconds left. Next effect`}
              className="ml-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
            >
              Next ›
            </button>
            <button
              type="button"
              onClick={stop}
              aria-label="Stop fun mode"
              className="rounded-full border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
            >
              ✕
            </button>
          </span>
        )}
        {/* Announces each new effect once (not every second) */}
        <span className="sr-only" aria-live="polite">
          {effect ? `Fun mode: ${effect.name}${reducedMotion ? ", calm version" : ""}` : ""}
        </span>
        {secretFound && (
          <span
            role="status"
            className="fixed top-16 left-1/2 z-[70] inline-flex -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-sm text-white shadow-xl"
          >
            <span aria-hidden="true">🕹️</span>
            Secret unlocked: <b>Deep Drop mode</b>
            <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px]">↑↑↓↓←→←→EP</kbd>
          </span>
        )}

        <ThemePicker />

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-keyshortcuts="Meta+K Control+K"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-white"
        >
          <Icon name="search" className="hidden h-4 w-4 sm:block" />
          <Icon name="menu" className="h-4 w-4 sm:hidden" />
          <span className="sm:hidden">Menu</span>
          <span className="hidden sm:inline">Jump to…</span>
          <span className="hidden sm:inline">
            <Kbd>{shortcut}</Kbd>
          </span>
        </button>

        <CommandMenu items={items} open={open} onOpenChange={onOpenChange} />
      </nav>
    </header>
  );
}
