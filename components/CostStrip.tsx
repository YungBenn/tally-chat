"use client";

import { useQuery } from "convex/react";
import { CacheGlyph, useCacheTemp } from "@/components/CacheStatus";
import { Kbd } from "@/components/ui/feedback";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { Effort } from "@/convex/lib/effort";
import { outputCeiling, type OutputMode } from "@/convex/lib/outputModes";
import { imageTokens } from "@/convex/lib/images";
import { estimateTokens, usd } from "@/lib/format";
import CostReceipt from "@/components/CostReceipt";
import { nextSendMicroUsd, nextSendReceipt } from "@/lib/nextSend";
import { rollCells } from "@/lib/rolling";
import { useThreadCache } from "@/lib/useCacheState";
import { useWebSearch } from "@/components/WebSearch";
import { DATE_TAG_TOKENS_ESTIMATE } from "@/convex/lib/dateTag";
import { SEARCH_FEE_MICRO_USD_ESTIMATE, SEARCH_TOKENS_ESTIMATE } from "@/convex/lib/webSearch";

const NO_CACHE = { expiresAt: null, keepaliveScheduled: false, lastActiveAt: null };

const imagesTokens = (images?: { width: number; height: number }[]) =>
  (images ?? []).reduce((sum, i) => sum + imageTokens(i), 0);

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Each digit rolls to its value in a fixed-width column (tabular figures), so nothing jitters. */
export function RollingNumber({ value }: { value: string }) {
  return (
    <span className="tc-roll" role="text" aria-label={value}>
      {rollCells(value).map((c) =>
        "digit" in c ? (
          <span key={c.key} className="tc-roll-d" aria-hidden>
            <span style={{ transform: `translateY(${-c.digit * 1.5}em)` }}>
              {DIGITS.map((d) => (
                <b key={d}>{d}</b>
              ))}
            </span>
          </span>
        ) : (
          <span key={c.key} aria-hidden>
            {c.char}
          </span>
        ),
      )}
    </span>
  );
}

function StripBody({
  cost,
  cache,
  hit,
}: {
  cost: number | null;
  cache: React.ReactNode;
  hit?: number | null;
}) {
  return (
    <>
      <span className="tc-cost-left">
        {cost === null ? (
          <span>cost unknown</span>
        ) : (
          <>
            <strong>
              ~<RollingNumber value={usd(cost)} />
            </strong>
            <span className="next">next</span>
          </>
        )}
        <span className="sep">·</span>
        {cache}
        {hit != null && (
          <>
            <span className="sep">·</span>
            <span className={hit > 0 ? "hit" : undefined}>{Math.round(hit * 100)}% hit</span>
          </>
        )}
      </span>
      <span className="tc-cost-keys">
        <Kbd>↵</Kbd> send <Kbd>⇧↵</Kbd> newline
      </span>
    </>
  );
}

function CacheLabel({
  cache,
}: {
  cache: { managed: boolean; expiresAt: number | null; keepaliveScheduled: boolean; lastActiveAt: number | null };
}) {
  const { temp, remaining, keptAlive } = useCacheTemp(cache.managed ? cache : NO_CACHE);
  if (!cache.managed) return <span>provider caches</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <CacheGlyph temp={temp} remaining={remaining} />
      {keptAlive ? "cache kept alive" : `cache ${temp}`}
    </span>
  );
}

// One line under the composer: roughly what the next send costs, the cache status and the
// thread's hit rate (spec phase 3). Opening it unfolds the receipt: the same estimate by line.
export default function CostStrip({
  threadId,
  draft,
  draftImages,
  draftDocTokens = 0,
  mode,
  effort,
  inspectorOpen,
  onToggleInspector,
}: {
  threadId: Id<"threads">;
  draft: string;
  draftImages?: { width: number; height: number }[];
  draftDocTokens?: number; // attached documents' text
  mode: OutputMode;
  effort?: Effort; // a per-message change waiting for the send; else the level in force
  inspectorOpen: boolean;
  onToggleInspector: () => void;
}) {
  const data = useQuery(api.inspector.get, { threadId });
  const timing = useThreadCache(threadId);
  const { temp } = useCacheTemp(timing);
  const search = useWebSearch().on;
  if (!data) return <div className="tc-cost" aria-hidden />;
  const { cache, next, thread } = data;
  const estimate = {
    prices: next.prices,
    history: !cache.managed ? ("provider" as const) : temp === "cold" ? ("cold" as const) : ("warm" as const),
    prefixTokens: next.prefixTokens,
    draftTokens: estimateTokens(draft) + imagesTokens(draftImages) + draftDocTokens + DATE_TAG_TOKENS_ESTIMATE,
    // A reply can't run past the chosen mode's limit.
    expectedOutputTokens:
      next.expectedOutputTokens === null ? null : Math.min(next.expectedOutputTokens, outputCeiling(mode, effort ?? data.effort ?? undefined)),
  };
  const cost = nextSendMicroUsd({ ...estimate, draftTokens: estimate.draftTokens + (search ? SEARCH_TOKENS_ESTIMATE : 0) });
  return (
    <CostReceipt
      history={estimate.history}
      receipt={nextSendReceipt({
        ...estimate,
        search: search ? { tokens: SEARCH_TOKENS_ESTIMATE, feeMicroUsd: SEARCH_FEE_MICRO_USD_ESTIMATE } : null,
      })}
      inspectorOpen={inspectorOpen}
      onToggleInspector={onToggleInspector}
    >
      <StripBody cost={withSearchFee(cost, search)} cache={<CacheLabel cache={{ ...timing, managed: cache.managed }} />} hit={thread.hitRate} />
    </CostReceipt>
  );
}

// On a new thread there's no history yet: the system prompt and the draft go out as fresh input.
export function NewThreadCostStrip({
  providerId,
  modelId,
  draft,
  draftImages,
  draftDocTokens = 0,
  draftToolTokens = 0,
}: {
  providerId: Id<"providers">;
  modelId: string;
  draft: string;
  draftImages?: { width: number; height: number }[];
  draftDocTokens?: number; // attached documents' text
  draftToolTokens?: number; // the tool definitions the first send freezes
}) {
  const data = useQuery(api.inspector.newThread, { providerId, modelId });
  const search = useWebSearch().on;
  if (!data) return <div className="tc-cost" aria-hidden />;
  const cost = nextSendMicroUsd({
    prices: data.prices,
    history: "cold",
    prefixTokens: 0,
    draftTokens:
      data.systemTokens + estimateTokens(draft) + imagesTokens(draftImages) + draftDocTokens + draftToolTokens + (search ? SEARCH_TOKENS_ESTIMATE : 0),
    expectedOutputTokens: null,
  });
  return (
    <div className="tc-cost" aria-live="polite">
      <StripBody cost={withSearchFee(cost, search)} cache={<span>new thread</span>} />
    </div>
  );
}

// Exa's fee for the search, on top of the tokens its results add. null stays unknown.
const withSearchFee = (cost: number | null, search: boolean) =>
  cost === null || !search ? cost : cost + SEARCH_FEE_MICRO_USD_ESTIMATE;
