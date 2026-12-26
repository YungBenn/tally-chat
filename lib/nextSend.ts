// Roughly what the next send costs, in micro-dollars (spec phase 3, cost strip): the repeated
// history at the cache read price when warm, the cache write price when cold, or the input
// price where the provider caches on its own; plus the draft at the input price and a
// typical reply's output. null when the model has no price.
export type NextSendPrices = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
} | null;

export type NextSend = {
  prices: NextSendPrices;
  history: "warm" | "cold" | "provider";
  prefixTokens: number;
  draftTokens: number;
  expectedOutputTokens: number | null;
};

const historyPrice = (p: NonNullable<NextSendPrices>, history: NextSend["history"]) =>
  history === "warm" ? p.cacheRead : history === "cold" ? p.cacheWrite : p.input;

export function nextSendMicroUsd(a: NextSend): number | null {
  const p = a.prices;
  if (!p) return null;
  const usd =
    a.prefixTokens * historyPrice(p, a.history) +
    a.draftTokens * p.input +
    (a.expectedOutputTokens ?? 0) * p.output;
  return Math.round(usd * 1e6);
}

export type ReceiptLine = {
  kind: "history" | "draft" | "search" | "reply";
  tokens: number | null; // null: no replies yet to expect a length from
  microUsd: number | null; // null when the model has no price
};

export type NextSendReceipt = { lines: ReceiptLine[]; otherwise: number | null };

/**
 * The same estimate as line items, for the cost strip's receipt. Unrounded, so the lines add up
 * to the strip's figure. `otherwise` is what the history would cost with the cache in the
 * opposite state; null where the provider caches on its own, or without history or a price.
 */
export function nextSendReceipt(
  a: NextSend & { search: { tokens: number; feeMicroUsd: number } | null }, // on top of the draft
): NextSendReceipt {
  const p = a.prices;
  const line = (kind: ReceiptLine["kind"], tokens: number | null, price?: number, fee = 0): ReceiptLine => ({
    kind,
    tokens,
    microUsd: price === undefined || tokens === null ? null : tokens * price * 1e6 + fee,
  });
  return {
    lines: [
      line("history", a.prefixTokens, p ? historyPrice(p, a.history) : undefined),
      line("draft", a.draftTokens, p?.input),
      ...(a.search ? [line("search", a.search.tokens, p?.input, a.search.feeMicroUsd)] : []),
      line("reply", a.expectedOutputTokens, p?.output),
    ],
    otherwise:
      p && a.prefixTokens > 0 && a.history !== "provider"
        ? a.prefixTokens * historyPrice(p, a.history === "warm" ? "cold" : "warm") * 1e6
        : null,
  };
}
