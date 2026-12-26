"use client";

import { IconX } from "@tabler/icons-react";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useRef, useState } from "react";
import AddProvider from "@/components/AddProvider";
import BudgetBanner, { useSendingPaused } from "@/components/BudgetBanner";
import BrandMark from "@/components/BrandMark";
import AppPage from "@/components/ChatShell";
import Composer from "@/components/Composer";
import RecentThreads from "@/components/RecentThreads";
import ModeControl from "@/components/ModeControl";
import { ToolPickerButton, useToolPicker } from "@/components/ToolPicker";
import { SearchToggle, useWebSearch } from "@/components/WebSearch";
import { defaultEffortFor, type Effort } from "@/convex/lib/effort";
import type { MessageImage } from "@/convex/lib/images";
import type { OutputMode } from "@/convex/lib/outputModes";
import { NewThreadCostStrip } from "@/components/CostStrip";
import EffortControl from "@/components/EffortControl";
import { ModelPicker, ModelPickerButton } from "@/components/ModelMenu";
import { Button as UiButton, IconButton } from "@/components/ui/button";
import { rethrowSendError } from "@/lib/sendError";
import { SHORTCUTS } from "@/lib/shortcuts";
import { useShortcut } from "@/lib/useShortcut";
import { estimateTokens, usd } from "@/lib/format";
import { looksSimple, worthSuggesting } from "@/lib/modelSuggestion";
import { nextSendMicroUsd } from "@/lib/nextSend";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

// A first message that looks simple, on a model several times the price of its provider's
// cheapest: offer the cheaper start (spec phase 7). Switch changes the picker; nothing is sent.
function StartCheaper({
  providerId,
  modelId,
  draft,
  imageCount,
  withDocuments,
  onSwitch,
}: {
  providerId: Id<"providers">;
  modelId: string;
  draft: string;
  imageCount: number;
  withDocuments: boolean; // reading documents is never "simple"
  onSwitch: (modelId: string) => void;
}) {
  const data = useQuery(api.inspector.newThread, { providerId, modelId });
  // Dismissed for this draft: it comes back once the box is cleared.
  const [dismissed, setDismissed] = useState(false);
  if (dismissed && !draft.trim()) setDismissed(false);
  const cheapest = data?.cheapest;
  if (
    dismissed ||
    !data ||
    !cheapest ||
    cheapest.modelId === modelId ||
    withDocuments ||
    !looksSimple(draft, imageCount) ||
    !worthSuggesting(data.prices, cheapest.prices)
  )
    return null;
  const firstTurn = (prices: typeof data.prices) =>
    nextSendMicroUsd({
      prices,
      history: "cold",
      prefixTokens: 0,
      draftTokens: data.systemTokens + estimateTokens(draft),
      expectedOutputTokens: null,
    });
  const cheap = firstTurn(cheapest.prices);
  const current = firstTurn(data.prices);
  return (
    <div role="status" className="tc-suggest">
      <span className="min-w-0 flex-1">
        Looks simple: start on{" "}
        <span className="font-medium text-foreground">{cheapest.name}</span>?{" "}
        <span className="tc-mono text-mono-sm">
          ~{usd(cheap ?? 0)} instead of ~{usd(current ?? 0)}
        </span>{" "}
        for this turn
      </span>
      <UiButton
        size="sm"
        variant="outline"
        onClick={() => onSwitch(cheapest.modelId)}
      >
        Switch
      </UiButton>
      <IconButton
        icon={<IconX />}
        label="Dismiss suggestion"
        size="sm"
        onClick={() => setDismissed(true)}
      />
    </div>
  );
}

// The new thread's model: the shared picker without prices, ⌘M opens it.
function NewThreadModelMenu({
  providers,
  selected,
  onPick,
}: {
  providers: FunctionReturnType<typeof api.providers.list>;
  selected: string;
  onPick: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  useShortcut(SHORTCUTS.modelPicker, () => setOpen((o) => !o));
  const [pid, mid] = selected.split("|");
  const name =
    providers.find((p) => p._id === pid)?.models.find((m) => m.id === mid)
      ?.displayName ?? mid;
  return (
    <ModelPicker
      title="Model for this thread"
      open={open}
      onOpenChange={setOpen}
      trigger={<ModelPickerButton name={name} aria-label={`Model: ${name}`} />}
      models={providers.flatMap((p) =>
        p.models
          .filter((m) => !m.hidden)
          .map((m) => ({
            providerId: p._id,
            modelId: m.id,
            name: m.displayName,
            provider: p.name,
            vision: m.vision === true,
            tools: m.tools,
            favorite: m.favorite,
          })),
      )}
      selected={{ providerId: pid as Id<"providers">, modelId: mid }}
      onPick={(c) => onPick(`${c.providerId}|${c.modelId}`)}
    />
  );
}

export default function NewThread() {
  const providers = useQuery(api.providers.list);
  const startThread = useMutation(api.chat.startThread);
  const webSearch = useWebSearch();
  const router = useRouter();
  const options = (providers ?? []).flatMap((p) =>
    p.models
      .filter((m) => !m.hidden)
      .map((m) => ({
        value: `${p._id}|${m.id}`,
        label: `${p.name} · ${m.displayName}`,
      })),
  );
  const firstRun = providers?.length === 0;
  // The form that had focus gives way to the composer: writing the first message comes next.
  const home = useRef<HTMLDivElement>(null);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (connected && !firstRun) home.current?.querySelector("textarea")?.focus();
  }, [connected, firstRun]);
  const settings = useQuery(api.settings.get);
  const [choice, setChoice] = useState<string | null>(null);
  const paused = useSendingPaused();
  const [draft, setDraft] = useState("");
  const [draftImages, setDraftImages] = useState<MessageImage[]>([]);
  const [draftDocTokens, setDraftDocTokens] = useState(0);
  const [mode, setMode] = useState<OutputMode>("normal");
  const [effortChoice, setEffort] = useState<Effort | null>(null);
  // The owner's default model while it's still listed, else the first one.
  const defaultModel =
    settings?.defaultModel &&
    `${settings.defaultModel.providerId}|${settings.defaultModel.modelId}`;
  const selected =
    choice ??
    options.find((o) => o.value === defaultModel)?.value ??
    options[0]?.value;
  const selectedProvider = providers?.find(
    (p) => p._id === selected?.split("|")[0],
  );
  const selectedModel = selectedProvider?.models.find(
    (m) => m.id === selected?.split("|")[1],
  );
  // Effort is for Anthropic models and compatible models flagged as reasoning (spec phase 4).
  const hasEffort =
    selectedProvider?.apiStyle === "anthropic" ||
    selectedModel?.reasoning === true;
  const effort =
    effortChoice ??
    settings?.defaultEffort ??
    defaultEffortFor(selected?.split("|")[1] ?? "");
  const vision = selectedModel?.vision === true;
  const toolPicker = useToolPicker(selectedModel?.tools === true);

  return (
    <AppPage>
      <div ref={home} className="tc-home tc-grid-bg">
        {/* The hero stays put; only what's under it changes once there is a model to talk to. */}
        <div className="tc-home-hero">
          <BrandMark size={48} draw />
          <h1 className="mt-3 text-display">Start a thread</h1>
          <p className="max-w-md text-body text-balance text-foreground-muted">
            {firstRun
              ? "First, connect a provider with your own API key. It's encrypted and stays on your server."
              : "Pick a model and effort. The estimate below updates as you type."}
          </p>
        </div>
        {firstRun && <AddProvider className="w-full max-w-composer" onDone={() => setConnected(true)} />}
        <RecentThreads hidden={firstRun || !!draft.trim()} />
        {!firstRun && (
          <Composer
            disabled={!selected}
            paused={paused}
            onDraftChange={setDraft}
            controls={
              selected &&
              providers && (
                <>
                  <NewThreadModelMenu
                    providers={providers}
                    selected={selected}
                    onPick={setChoice}
                  />
                  {hasEffort && (
                    <EffortControl value={effort} onChange={setEffort} />
                  )}
                  <ModeControl value={mode} onChange={setMode} />
                  {webSearch.available && (
                    <SearchToggle on={webSearch.on} onChange={webSearch.setOn} />
                  )}
                  {toolPicker.available && <ToolPickerButton picker={toolPicker} />}
                </>
              )
            }
            banner={
              <>
                <BudgetBanner />
                {selected && (
                  <StartCheaper
                    providerId={selected.split("|")[0] as Id<"providers">}
                    modelId={selected.split("|")[1]}
                    draft={draft}
                    imageCount={draftImages.length}
                    withDocuments={draftDocTokens > 0}
                    onSwitch={(modelId) =>
                      setChoice(`${selected.split("|")[0]}|${modelId}`)
                    }
                  />
                )}
              </>
            }
            footer={
              selected && (
                <NewThreadCostStrip
                  providerId={selected.split("|")[0] as Id<"providers">}
                  modelId={selected.split("|")[1]}
                  draft={draft}
                  draftImages={draftImages}
                  draftDocTokens={draftDocTokens}
                  draftToolTokens={toolPicker.tokens}
                />
              )
            }
            canAttach={vision}
            onImagesChange={setDraftImages}
            onDocumentsChange={setDraftDocTokens}
            onSend={async (text, images, documents) => {
              if (!selected) return;
              const [providerId, modelId] = selected.split("|");
              const threadId = await startThread({
                providerId: providerId as Id<"providers">,
                modelId,
                effort: hasEffort ? effort : undefined,
                content: text,
                mode,
                images: images.length ? images : undefined,
                search: webSearch.on || undefined,
                documents: documents.length ? documents : undefined,
                tools: toolPicker.picks,
              }).catch(rethrowSendError);
              router.push(`/t/${threadId}`);
            }}
          />
        )}
      </div>
    </AppPage>
  );
}
