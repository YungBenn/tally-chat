import { expect, test } from "vitest";
import { nextSendMicroUsd, nextSendReceipt } from "./nextSend";

// Sonnet 5.5 per token: input $2/MTok, output $10, read $0.10, 5m write $2.50.
const prices = {
  input: 2e-6,
  output: 1e-5,
  cacheRead: 1e-7,
  cacheWrite: 2.5e-6,
};
const base = {
  prices,
  prefixTokens: 10_000,
  draftTokens: 100,
  expectedOutputTokens: 300,
};

test("prices the history by cache state, plus the draft and a typical reply", () => {
  expect(nextSendMicroUsd({ ...base, history: "warm" })).toBe(
    10_000 * 0.1 + 100 * 2 + 300 * 10,
  ); // 4,200
  expect(nextSendMicroUsd({ ...base, history: "cold" })).toBe(
    10_000 * 2.5 + 100 * 2 + 300 * 10,
  );
  expect(nextSendMicroUsd({ ...base, history: "provider" })).toBe(
    10_000 * 2 + 100 * 2 + 300 * 10,
  );
  expect(
    nextSendMicroUsd({ ...base, history: "warm", expectedOutputTokens: null }),
  ).toBe(1_200); // no replies yet
  expect(
    nextSendMicroUsd({ ...base, history: "warm", prices: null }),
  ).toBeNull();
  expect(
    nextSendMicroUsd({
      ...base,
      history: "cold",
      prices: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    }),
  ).toBe(0);
});

const search = { tokens: 2_000, feeMicroUsd: 5_000 };

test("the receipt's lines add up to the strip's figure", () => {
  for (const history of ["warm", "cold", "provider"] as const) {
    const { lines } = nextSendReceipt({ ...base, history, search });
    const total = nextSendMicroUsd({ ...base, history, draftTokens: base.draftTokens + search.tokens });
    expect(lines.map((l) => l.kind)).toEqual(["history", "draft", "search", "reply"]);
    expect(lines.reduce((sum, l) => sum + l.microUsd!, 0)).toBeCloseTo(total! + search.feeMicroUsd);
  }
});

test("the receipt says what the history would cost with the cache the other way", () => {
  const otherwise = (a: Partial<Parameters<typeof nextSendReceipt>[0]>) =>
    nextSendReceipt({ ...base, history: "warm", search: null, ...a }).otherwise;
  expect(otherwise({})).toBeCloseTo(25_000);
  expect(otherwise({ history: "cold" })).toBeCloseTo(1_000);
  expect(otherwise({ history: "provider" })).toBeNull();
  expect(otherwise({ prefixTokens: 0 })).toBeNull();
  expect(otherwise({ prices: null })).toBeNull();
});

test("without a price or a reply to go by, a line keeps its place with no amount", () => {
  const unpriced = nextSendReceipt({ ...base, history: "warm", prices: null, search: null });
  expect(unpriced.lines.map((l) => [l.tokens, l.microUsd])).toEqual([[10_000, null], [100, null], [300, null]]);
  const first = nextSendReceipt({ ...base, history: "warm", expectedOutputTokens: null, search: null });
  expect(first.lines.at(-1)).toEqual({ kind: "reply", tokens: null, microUsd: null });
});
