// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test, vi } from "vitest";
import CostReceipt from "./CostReceipt";
import { nextSendReceipt } from "@/lib/nextSend";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const estimate = {
  prices: { input: 2e-6, output: 1e-5, cacheRead: 1e-7, cacheWrite: 2.5e-6 },
  history: "warm" as const,
  prefixTokens: 10_000,
  draftTokens: 100,
  expectedOutputTokens: 300,
  search: null,
};

async function mount(a: Partial<Parameters<typeof nextSendReceipt>[0]> = {}) {
  const el = document.createElement("div");
  document.body.append(el);
  const onToggleInspector = vi.fn();
  await act(() =>
    createRoot(el).render(
      <CostReceipt
        history={a.history ?? estimate.history}
        receipt={nextSendReceipt({ ...estimate, ...a })}
        inspectorOpen={false}
        onToggleInspector={onToggleInspector}
      >
        ~$0.0042 next
      </CostReceipt>,
    ),
  );
  const strip = el.querySelector<HTMLButtonElement>("button.tc-cost")!;
  return { el, strip, onToggleInspector, fold: document.getElementById(strip.getAttribute("aria-controls")!)! };
}

test("the strip opens its receipt, and nothing in it is reachable while it's closed", async () => {
  const { strip, fold } = await mount();
  expect(strip.getAttribute("aria-expanded")).toBe("false");
  expect(fold.hasAttribute("inert")).toBe(true);
  await act(() => strip.click());
  expect(strip.getAttribute("aria-expanded")).toBe("true");
  expect(fold.hasAttribute("inert")).toBe(false);
  await act(() => strip.click());
  expect(strip.getAttribute("aria-expanded")).toBe("false");
});

test("Escape inside the receipt closes it and returns focus to the strip", async () => {
  const { el, strip, onToggleInspector } = await mount();
  await act(() => strip.click());
  const inspector = [...el.querySelectorAll("button")].find((b) => b.textContent === "Open inspector")!;
  inspector.focus();
  await act(() => inspector.click());
  expect(onToggleInspector).toHaveBeenCalledOnce();
  await act(() => inspector.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(strip.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(strip);
});

test("each part of the send gets a line, and the history says what the cache is worth", async () => {
  const { fold } = await mount({ search: { tokens: 2_000, feeMicroUsd: 5_000 } });
  const lines = [...fold.querySelectorAll(".tc-receipt-line")].map((l) => l.textContent);
  expect(lines).toEqual([
    "History, cached~10k$0.001$0.025 with a cold cache",
    "Your message~100$0.0002",
    "Web search~2k$0.009",
    "Typical reply~300$0.003",
  ]);
});

test("a model without a price still shows its tokens", async () => {
  const { fold } = await mount({ prices: null, expectedOutputTokens: null });
  const lines = [...fold.querySelectorAll(".tc-receipt-line")].map((l) => l.textContent);
  expect(lines).toEqual(["History, cached~10k–", "Your message~100–", "Typical replyno replies yet–"]);
});
