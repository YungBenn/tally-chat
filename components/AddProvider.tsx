"use client";

import { IconAlertTriangle, IconChevronDown } from "@tabler/icons-react";
import { useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input } from "@/components/ui/fields";
import { toast } from "@/components/ui/toast";
import { api } from "@/convex/_generated/api";
import { useMotionVariants } from "@/lib/motion";
import { PROVIDER_PRESETS, type ProviderPreset } from "@/lib/providerPresets";
import { cn } from "@/lib/utils";

/**
 * Add a provider (design system: ProviderForm). Pick one and its form unfolds under the choices,
 * which stay where they are; a known provider asks only for its key. The key is tested with one
 * free call before it is saved; a rejected key says the provider's reason and that nothing was saved.
 */
export default function AddProvider({
  onDone,
  onCancel,
  className,
}: {
  onDone?: () => void;
  onCancel?: () => void;
  className?: string;
}) {
  const [preset, setPreset] = useState<ProviderPreset | null>(null);
  const unfold = useMotionVariants("banner");
  const form = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + PROVIDER_PRESETS.length) % PROVIDER_PRESETS.length;
    setPreset(PROVIDER_PRESETS[next]);
    refs.current[next]?.focus();
  };

  return (
    <section className={cn("tc-card p-5", className)} aria-label="Add a provider">
      <div className="tc-presets" role="radiogroup" aria-label="Provider">
        {PROVIDER_PRESETS.map((p, i) => {
          const on = p.id === preset?.id;
          return (
            <button
              key={p.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on || (!preset && i === 0) ? 0 : -1}
              className="tc-preset"
              onClick={() => {
                setPreset(p);
                // The form mounts with the choice; go straight to its first empty field.
                requestAnimationFrame(() => {
                  const fields = [...(form.current?.querySelectorAll<HTMLInputElement>("input:not([type=checkbox])") ?? [])];
                  (fields.find((f) => !f.value && f.offsetParent) ?? fields[0])?.focus({ preventScroll: true });
                });
              }}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <span className="tc-provider-logo" aria-hidden>
                {p.id === "other" ? "+" : p.label[0]}
              </span>
              <span className="min-w-0">
                <span className="tc-preset-name">{p.label}</span>
                <span className="tc-preset-hint">{p.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
      <AnimatePresence initial={false}>
        {preset && (
          <m.div key="form" ref={form} className="tc-unfold" variants={unfold} initial="initial" animate="animate" exit="exit">
            <ProviderForm key={preset.id} preset={preset} onDone={onDone} onCancel={onCancel} />
          </m.div>
        )}
      </AnimatePresence>
      {!preset && onCancel && (
        <Button variant="ghost" className="mt-3" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </section>
  );
}

const errorText = (err: unknown) => (err instanceof ConvexError ? String(err.data) : "The server did not answer.");

// Provider errors arrive with or without a final period.
const sentence = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

function ProviderForm({
  preset,
  onDone,
  onCancel,
}: {
  preset: ProviderPreset;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const add = useAction(api.providerActions.add);
  const more = useId();
  const [showMore, setShowMore] = useState(!!preset.open);
  const [free, setFree] = useState(!!preset.free);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const openai = preset.apiStyle === "openai-compatible";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSaving(true);
    setError(null);
    const failed = await add({
      name: String(data.get("name")),
      apiStyle: preset.apiStyle,
      baseUrl: String(data.get("baseUrl")),
      apiKey: String(data.get("apiKey")),
      free,
    }).then(() => null, errorText);
    setSaving(false);
    if (failed) return setError(failed);
    toast({ title: "Provider added", body: "The key works; its models are ready to pick." });
    onDone?.();
  }

  const key = (
    <Input
      label="API key"
      fieldClassName="sm:col-span-2"
      mono
      name="apiKey"
      type="password"
      autoComplete="off"
      required={!preset.open}
      help={
        preset.open
          ? "Leave empty for a local server that needs none. Encrypted at rest and never shown again."
          : "Tested with one free call, then encrypted at rest. It is never shown again."
      }
    />
  );
  return (
    <form
      className="grid gap-3 pt-5 sm:grid-cols-2"
      onSubmit={onSubmit}
      // A required field folded away can't show its message: unfold it.
      onInvalidCapture={() => setShowMore(true)}
    >
      {!preset.open && key}
      {!preset.open && (
        <p className="text-caption text-foreground-muted sm:col-span-2">
          {preset.keyUrl && (
            <>
              <a href={preset.keyUrl} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
                Get a key from {preset.label}
              </a>
              .{" "}
            </>
          )}
          API usage is billed by the provider, apart from any ChatGPT or Claude subscription.
        </p>
      )}
      {!preset.open && (
        <button
          type="button"
          className="tc-more sm:col-span-2"
          aria-expanded={showMore}
          aria-controls={more}
          onClick={() => setShowMore(!showMore)}
        >
          Name and address
          <IconChevronDown size={14} stroke={1.5} aria-hidden />
        </button>
      )}
      <div id={more} hidden={!showMore} className="sm:col-span-2">
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Name" name="name" defaultValue={preset.name} placeholder="My provider" required />
          <Input
            label="Base URL"
            mono
            name="baseUrl"
            defaultValue={preset.baseUrl}
            placeholder="https://api.example.com/v1"
            required
            help={openai ? "Include the version path, like /v1." : undefined}
          />
          {preset.open && key}
          <Checkbox
            className="sm:col-span-2"
            checked={free}
            onCheckedChange={setFree}
            label="Free provider (local models): record every reply as $0"
          />
          <p className="text-caption text-foreground-subtle sm:col-span-2">
            Private or http addresses, like Ollama on your network, must be on the{" "}
            <a href="#settings/network" className="text-accent underline underline-offset-2">
              private host allowlist
            </a>{" "}
            first. In Docker, localhost is the container itself: use your computer&apos;s address.
          </p>
        </div>
      </div>
      {error && (
        <div role="alert" className="tc-fade-in tc-inline-error sm:col-span-2">
          <IconAlertTriangle size={16} stroke={1.5} className="mt-0.5 shrink-0" />
          <span>
            <strong>Could not add the provider.</strong> {sentence(error)} Nothing was saved.
          </span>
        </div>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" variant="primary" loading={saving}>
          {saving ? "Testing…" : "Test and save"}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
