import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "@/lib/interview/progressStore";
import { makeRecord, resetEnvironment, stubQuestionsFetch } from "@/lib/interview/testUtils";
import InterviewGym from "../InterviewGym";

let search = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(search) }));

// 6 React + 4 CSS = 10 questions, so "All" spans two pages of 8
const records = [...[1, 2, 3, 4, 5, 6].map((n) => makeRecord(n, "React")), ...[7, 8, 9, 10].map((n) => makeRecord(n, "CSS"))];

const activeRegion = () => screen.getByRole("region", { name: /active question/i });
const summaryRegion = () => screen.getByRole("region", { name: /your progress/i });
const list = () => screen.getByRole("list", { name: /all questions/i });
const listRows = () => within(list()).getAllByRole("listitem");
const heading = () => within(activeRegion()).getByRole("heading", { level: 2 });
/** Option texts in the order shown (the letter badge comes first, then the text). */
const optionTexts = () =>
  within(within(activeRegion()).getByRole("group", { name: /answer options/i }))
    .getAllByRole("button")
    .map((b) => b.children[1]?.textContent ?? "");

/** Minimal stand-in for user-event (not installed in this project): clicks and key presses. */
const user = {
  click: async (el: Element) => {
    await act(async () => {
      fireEvent.click(el);
    });
  },
  /** Presses one key on whatever has focus (or the page). */
  press: async (key: string) => {
    await act(async () => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key });
    });
  },
};

async function renderGym() {
  render(<InterviewGym />);
  await within(await screen.findByRole("region", { name: /active question/i })).findByRole("heading", { level: 2 });
  await screen.findByRole("region", { name: /your progress/i });
  await user.click(await screen.findByText(/Browse all \d+ questions/));
  await screen.findByRole("list", { name: /all questions/i });
  return user;
}

beforeEach(() => {
  search = "";
  resetEnvironment();
  stubQuestionsFetch(records);
});

describe("Tech interview gym", () => {
  it("shows one question, the rank card at Brainless Slug, and the list of questions", async () => {
    await renderGym();
    expect(heading()).toHaveTextContent("Question 1");
    expect(within(activeRegion()).getByText("Not answered yet")).toBeInTheDocument();
    expect(within(summaryRegion()).getByTestId("rank-name")).toHaveTextContent("Brainless Slug");
    expect(summaryRegion()).toHaveTextContent(/1 more right answer → .*Primordial Bug/);
    expect(listRows()).toHaveLength(8);
    expect(screen.getByText("Page 1 of 2")).toBeInTheDocument();
  });

  it("grades a right answer, explains it, updates the numbers and celebrates the new rank", async () => {
    const user = await renderGym();
    await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));

    expect(await within(activeRegion()).findByText("Correct!")).toBeInTheDocument();
    expect(within(activeRegion()).getByText("Because B is right for 1.")).toBeInTheDocument();
    expect(within(activeRegion()).getByText(/Answered 1 time · 100% correct/)).toBeInTheDocument();
    await waitFor(() => expect(within(summaryRegion()).getByTestId("rank-name")).toHaveTextContent("Primordial Bug"));
    expect(summaryRegion()).toHaveTextContent(/Right\s*1/);
    expect(summaryRegion()).toHaveTextContent(/1\/10/);

    // 1 of 10 right = 10%: up from Brainless Slug
    expect(await screen.findByText("You're now a Primordial Bug")).toBeInTheDocument();
    expect(screen.getByText(/Goodbye, Brainless Slug/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Keep going" }));
    expect(screen.queryByText("You're now a Primordial Bug")).toBeNull();
  });

  it("copies a link to share the new rank", async () => {
    const user = await renderGym();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
    await user.click(await screen.findByRole("button", { name: "Share my rank" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/interview?rank=bug`);
    expect(await screen.findByText("Link copied. Go brag.")).toBeInTheDocument();
  });

  it("marks the right option when the answer is wrong, locks the options, and doesn't celebrate", async () => {
    const user = await renderGym();
    await user.click(within(activeRegion()).getByRole("button", { name: "Option A" }));

    expect(await within(activeRegion()).findByText("Not quite.")).toBeInTheDocument();
    expect(within(activeRegion()).getByRole("button", { name: /Option B.*Correct answer/ })).toBeDisabled();
    expect(within(activeRegion()).getByRole("button", { name: /Option A.*Your answer/ })).toBeDisabled();
    await waitFor(() => expect(summaryRegion()).toHaveTextContent(/Wrong\s*1/));
    expect(screen.queryByText(/Rank up!/i)).toBeNull();
  });

  it("answers with the number keys and moves on with Enter", async () => {
    const user = await renderGym();
    const index = optionTexts().indexOf("Option B");
    await user.press(String(index + 1));
    expect(await within(activeRegion()).findByText("Correct!")).toBeInTheDocument();
    // Focus moves to "Next question" (Enter clicks it natively); Enter elsewhere on the page also moves on
    expect(within(activeRegion()).getByRole("button", { name: /next question/i })).toHaveFocus();
    (document.activeElement as HTMLElement).blur();
    await user.press("Enter");
    await waitFor(() => expect(heading()).toHaveTextContent("Question 2"));
    expect(heading()).toHaveFocus();
  });

  it('"Next question" loads another one and the answered one drops down the list', async () => {
    const user = await renderGym();
    await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
    await user.click(await within(activeRegion()).findByRole("button", { name: /next question/i }));

    await waitFor(() => expect(heading()).toHaveTextContent("Question 2"));
    await waitFor(() => expect(listRows()[0]).toHaveTextContent("Question 2"));
    expect(within(list()).queryByText("Question 1")).toBeNull();
  });

  it("shows the options in a different order each time a question is shown", async () => {
    const user = await renderGym();
    const orders = new Set<string>();
    const rightPositions = new Set<number>();
    for (let i = 0; i < 15; i++) {
      await user.click(within(list()).getByRole("button", { name: /Question 2(?!\d)/ }));
      await user.click(within(list()).getByRole("button", { name: /Question 1(?!\d)/ }));
      const texts = optionTexts();
      orders.add(texts.join("|"));
      rightPositions.add(texts.indexOf("Option B"));
    }
    expect(orders.size).toBeGreaterThan(1);
    expect(rightPositions.size).toBeGreaterThan(1);
  });

  it("keeps the option order stable when the result appears, and grades by text", async () => {
    const user = await renderGym();
    const before = optionTexts();
    await user.click(within(activeRegion()).getByRole("button", { name: "Option C" }));
    await within(activeRegion()).findByText("Not quite.");
    expect(optionTexts()).toEqual(before);
  });

  it("lets you pick a question from the list, paginate and filter by topic", async () => {
    const user = await renderGym();
    await user.click(within(list()).getByRole("button", { name: /Question 5(?!\d)/ }));
    expect(heading()).toHaveTextContent("Question 5");

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(listRows()).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "CSS" }));
    await waitFor(() => expect(listRows()).toHaveLength(4));
    expect(screen.queryByText(/Page \d of/)).toBeNull();
    expect(screen.getByRole("button", { name: "CSS" })).toHaveAttribute("aria-pressed", "true");
  });

  it('scopes "Next question" to the selected topic', async () => {
    const user = await renderGym();
    await user.click(screen.getByRole("button", { name: "CSS" }));
    await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
    await user.click(await within(activeRegion()).findByRole("button", { name: /next question/i }));
    await waitFor(() => expect(heading()).toHaveTextContent("Question 7"));
  });

  it("remembers progress after a reload", async () => {
    const user = await renderGym();
    await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
    await waitFor(() => expect(summaryRegion()).toHaveTextContent(/Right\s*1/));

    document.body.innerHTML = "";
    render(<InterviewGym />);
    await screen.findByRole("region", { name: /your progress/i });
    await waitFor(() => expect(summaryRegion()).toHaveTextContent(/Right\s*1/));
    expect(within(summaryRegion()).getByTestId("rank-name")).toHaveTextContent("Primordial Bug");
  });

  it("resets everything after confirmation, back to Brainless Slug", async () => {
    const user = await renderGym();
    const resetButton = () => within(summaryRegion()).getByRole("button", { name: /reset my progress/i });
    expect(resetButton()).toBeDisabled(); // nothing to reset yet

    await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
    await waitFor(() => expect(resetButton()).toBeEnabled());

    await user.click(resetButton());
    await user.click(within(summaryRegion()).getByRole("button", { name: "Keep it" }));
    expect(summaryRegion()).toHaveTextContent(/Right\s*1/);

    await user.click(resetButton());
    await user.click(within(summaryRegion()).getByRole("button", { name: "Erase my progress" }));
    await waitFor(() => expect(summaryRegion()).toHaveTextContent(/Right\s*0/));
    expect(within(summaryRegion()).getByTestId("rank-name")).toHaveTextContent("Brainless Slug");
    await waitFor(() => expect(heading()).toHaveTextContent("Question 1"));
    expect(screen.queryByText(/Rank up!/i)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("shows a shared rank from the link, and lets you hide it", async () => {
    search = "rank=fox";
    const user = await renderGym();
    expect(screen.getByText(/Someone shared their rank/)).toHaveTextContent("Senior Fox");
    await user.click(screen.getByRole("button", { name: "Hide the shared rank" }));
    expect(screen.queryByText(/Someone shared their rank/)).toBeNull();
  });

  it("ignores a shared link with an unknown rank", async () => {
    search = "rank=<script>";
    await renderGym();
    expect(screen.queryByText(/Someone shared their rank/)).toBeNull();
  });

  it("shows `code` in questions in a code font", async () => {
    stubQuestionsFetch([{ ...makeRecord(1), prompt: "What does `useMemo` return?" }]);
    render(<InterviewGym />);
    // In the active question (and in the list of all questions)
    const code = await within(await screen.findByRole("region", { name: /active question/i })).findByText("useMemo");
    expect(code.tagName).toBe("CODE");
    expect(code.parentElement).toHaveTextContent("What does useMemo return?");
  });

  it("shows a code sample after a blank line as a code block with its line breaks", async () => {
    stubQuestionsFetch([{ ...makeRecord(1), prompt: "What is the output order?\n\nconsole.log('A')\nconsole.log('B')" }]);
    render(<InterviewGym />);
    const h = await within(await screen.findByRole("region", { name: /active question/i })).findByRole("heading", { level: 2 });
    expect(h).toHaveTextContent(/^What is the output order\?$/);
    const code = within(activeRegion()).getByText(/console\.log\('A'\)/);
    expect(code.closest("pre")?.textContent).toBe("console.log('A')\nconsole.log('B')");
  });

  it("shows an error with a retry when the questions can't load", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("", { status: 500 }))));
    render(<InterviewGym />);
    const alerts = await screen.findAllByRole("alert");
    expect(alerts[0]).toHaveTextContent(/HTTP 500/);
    expect(screen.getAllByRole("button", { name: /try again/i }).length).toBeGreaterThan(0);
  });
  describe("rank bar on phones", () => {
    const dockButton = () => screen.getByRole("button", { name: /show your progress/i });
    const sheet = () => screen.getByRole("dialog", { name: /your rank and progress/i });

    it("shows the rank and the next goal, and opens the full rank panel", async () => {
      const user = await renderGym();
      expect(dockButton()).toHaveTextContent("Brainless Slug");
      expect(dockButton()).toHaveTextContent("0/10");
      expect(dockButton()).toHaveTextContent(/1 more → .*Primordial Bug/);
      await user.click(dockButton());
      const details = within(sheet()).getByRole("region", { name: /rank details/i });
      expect(within(details).getByTestId("rank-name")).toHaveTextContent("Brainless Slug");
      expect(details).toHaveTextContent(/React/);
      await user.click(within(sheet()).getByRole("button", { name: "Close" }));
      expect(screen.queryByRole("region", { name: /rank details/i })).toBeNull();
    });

    it('shows "Next" in the bar once the question is graded, and it moves on', async () => {
      const user = await renderGym();
      const dock = () => document.querySelector("[data-gym-dock]") as HTMLElement;
      expect(within(dock()).queryByRole("button", { name: /next question/i })).toBeNull();
      await user.click(within(activeRegion()).getByRole("button", { name: "Option A" }));
      await user.click(await within(dock()).findByRole("button", { name: /next question/i }));
      await waitFor(() => expect(heading()).toHaveTextContent("Question 2"));
      expect(within(dock()).queryByRole("button", { name: /next question/i })).toBeNull();
    });

    it('"Browse all questions" in the panel opens the list', async () => {
      render(<InterviewGym />);
      await within(await screen.findByRole("region", { name: /active question/i })).findByRole("heading", { level: 2 });
      const browser = document.getElementById("all-questions") as HTMLDetailsElement;
      expect(browser.open).toBe(false);
      await user.click(await screen.findByRole("button", { name: /show your progress/i }));
      await user.click(within(sheet()).getByRole("button", { name: "Browse all questions" }));
      expect(browser.open).toBe(true);
      expect(screen.queryByRole("region", { name: /rank details/i })).toBeNull();
    });
  });

  describe("runs", () => {
    it("shows the run progress and finishes the run with a score", async () => {
      stubQuestionsFetch([1, 2].map((n) => makeRecord(n)));
      const user = await renderGym();
      expect(screen.getByText("Run").parentElement).toHaveTextContent(/Run 0\/2 · , 0 right/);
      expect(screen.getByRole("button", { name: "New run" })).toBeDisabled();

      await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
      await waitFor(() => expect(screen.getByText("Run").parentElement).toHaveTextContent(/Run 1\/2 · , 1 right/));
      await user.click(within(activeRegion()).getByRole("button", { name: /next question/i }));
      await user.click(await within(activeRegion()).findByRole("button", { name: "Option A" }));
      await user.click(within(activeRegion()).getByRole("button", { name: /next question/i }));

      expect(await within(activeRegion()).findByText(/Run complete/)).toBeInTheDocument();
      expect(activeRegion()).toHaveTextContent("2 questions, 1 right (50%)");
      await user.click(within(activeRegion()).getByRole("button", { name: "Start a new run" }));
      await waitFor(() => expect(heading()).toHaveTextContent(/Question \d/));
      await waitFor(() => expect(screen.getByText("Run").parentElement).toHaveTextContent(/Run 0\/2 · , 0 right/));
    });

    it("says when a topic's part of the run is done and lets you switch topics", async () => {
      stubQuestionsFetch([makeRecord(1, "React"), makeRecord(2, "CSS"), makeRecord(3, "React")]);
      const user = await renderGym();
      expect(heading()).toHaveTextContent("Question 1");
      await user.click(screen.getByRole("button", { name: "CSS" }));
      // The React question on screen stays; answer it, then the only CSS one
      await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
      await user.click(within(activeRegion()).getByRole("button", { name: /next question/i }));
      await waitFor(() => expect(heading()).toHaveTextContent("Question 2"));
      await user.click(within(activeRegion()).getByRole("button", { name: "Option B" }));
      await user.click(within(activeRegion()).getByRole("button", { name: /next question/i }));

      expect(await within(activeRegion()).findByText("No CSS questions left in this run. Pick another topic, or start a new run.")).toBeInTheDocument();
      await user.click(within(activeRegion()).getByRole("button", { name: "Show all topics" }));
      await waitFor(() => expect(heading()).toHaveTextContent("Question 3"));
      expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    });
  });
});
