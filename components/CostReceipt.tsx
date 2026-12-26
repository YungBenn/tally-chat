"use client";

import { IconChevronUp } from "@tabler/icons-react";
import { useMotionValue, useReducedMotion, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { tokens, usd } from "@/lib/format";
import { spring } from "@/lib/motion";
import type { NextSend, NextSendReceipt, ReceiptLine } from "@/lib/nextSend";
import { shouldOpen, trackHeight } from "@/lib/receiptDrag";

// The animation engine comes with LazyMotion's features, after first paint; until then the height swaps.
const engine = () => import("@/lib/motionFeatures").then((f) => f.animate);
type Animate = Awaited<ReturnType<typeof engine>>;

const SWATCH = { warm: "cached", cold: "write", provider: "fresh" } as const;

const HISTORY = {
  warm: "History, cached",
  cold: "History, to be written",
  provider: "History",
} as const;

const LABEL = { draft: "Your message", search: "Web search", reply: "Typical reply" } as const;

function Line({ line, history, otherwise }: { line: ReceiptLine; history: NextSend["history"]; otherwise: number | null }) {
  return (
    <div className="tc-receipt-line">
      <dt>
        {line.kind === "history" ? (
          <>
            <i className="tc-swatch" data-state={SWATCH[history]} aria-hidden />
            {HISTORY[history]}
          </>
        ) : (
          <>
            <i className="tc-swatch" data-state={line.kind === "reply" ? "reply" : "fresh"} aria-hidden />
            {LABEL[line.kind]}
          </>
        )}
      </dt>
      <dd>{line.tokens === null ? "no replies yet" : `~${tokens(line.tokens)}`}</dd>
      <dd className="amount">{line.microUsd === null ? "–" : usd(Math.round(line.microUsd))}</dd>
      {line.kind === "history" && otherwise !== null && (
        <dd className="tc-receipt-note">
          {usd(Math.round(otherwise))} with a {history === "warm" ? "cold" : "warm"} cache
        </dd>
      )}
    </div>
  );
}

/**
 * The cost strip on a thread, and the receipt that unfolds above it (design system: CostStrip).
 * The strip is the anchor: it never moves, because it is the receipt's total. The composer lifts to
 * make room. Tap, click, Enter or Space toggles it; on touch it also follows a vertical swipe.
 * One motion value, the panel's height, drives everything, so it can be caught mid-flight.
 */
export default function CostReceipt({
  receipt,
  history,
  inspectorOpen,
  onToggleInspector,
  children,
}: {
  receipt: NextSendReceipt;
  history: NextSend["history"];
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  children: React.ReactNode; // the strip's line
}) {
  const id = useId();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const strip = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; from: number; pointer: number; active: boolean } | null>(null);
  const swiped = useRef(false); // the click that ends a swipe is not a tap
  const animate = useRef<Animate | null>(null);
  useEffect(() => {
    void engine().then((run) => {
      animate.current = run;
    });
  }, []);
  const height = useMotionValue(0);
  const full = useMotionValue(1); // the receipt's own height
  const shown = useTransform(() => Math.max(0, height.get()));
  // The contents arrive last and leave first, wherever the height is and whatever moved it there.
  const opacity = useTransform(() => Math.min(1, Math.max(0, (height.get() / full.get() - 0.35) / 0.5)));
  const turn = useTransform(() => Math.min(1, Math.max(0, height.get() / full.get())) * 180);

  const settle = (next: boolean, velocity = 0) => {
    const target = next ? full.get() : 0;
    setOpen(next);
    if (reduced || !animate.current) height.jump(target);
    else animate.current(height, target, { ...spring.smooth, velocity });
  };

  // A line added while it's open (search switched on) resizes it from where it is.
  useEffect(() => {
    const el = sheet.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      full.set(el.offsetHeight || 1);
      if (!open || drag.current?.active) return;
      if (reduced || !animate.current) height.jump(full.get());
      else animate.current(height, full.get(), spring.smooth);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, reduced, height, full]);

  const release = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    drag.current = null;
    if (!d.active) return;
    const cancelled = e.type === "pointercancel";
    const velocity = reduced ? 0 : height.getVelocity();
    const at = reduced ? d.from + d.y - e.clientY : height.get();
    settle(cancelled ? open : shouldOpen({ height: at, velocity, full: full.get() }), velocity);
  };

  return (
    <div
      className="tc-receipt"
      data-open={open ? "true" : undefined}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.preventDefault();
        e.stopPropagation();
        settle(false);
        strip.current?.focus();
      }}
      onPointerDown={(e) => {
        swiped.current = false;
        if (e.pointerType === "mouse" || !e.isPrimary) return;
        drag.current = { y: e.clientY, from: Math.max(0, height.get()), pointer: e.pointerId, active: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || e.pointerId !== d.pointer) return;
        if (!d.active) {
          if (Math.abs(e.clientY - d.y) < 6) return;
          // From here on the receipt follows the finger, starting where it is now.
          d.active = swiped.current = true;
          d.y = e.clientY;
          d.from = Math.max(0, height.get());
          height.stop();
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (!reduced) height.set(trackHeight(d.from + d.y - e.clientY, full.get()));
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClickCapture={(e) => {
        if (!swiped.current) return;
        swiped.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <m.div id={id} className="tc-receipt-fold" style={{ height: shown }} inert={!open}>
        <m.div ref={sheet} className="tc-receipt-sheet" style={{ opacity }}>
          <div className="tc-receipt-head">
            <span>Next send, estimated</span>
            <Button size="sm" variant="ghost" onClick={onToggleInspector}>
              {inspectorOpen ? "Close inspector" : "Open inspector"}
            </Button>
          </div>
          <dl>
            {receipt.lines.map((line) => (
              <Line key={line.kind} line={line} history={history} otherwise={receipt.otherwise} />
            ))}
          </dl>
        </m.div>
      </m.div>
      <button
        ref={strip}
        type="button"
        className="tc-cost"
        aria-live="polite"
        aria-expanded={open}
        aria-controls={id}
        title={open ? "Hide the estimate's lines" : "Show what the next send pays for"}
        onClick={() => settle(!open)}
      >
        {children}
        <m.span className="tc-cost-chevron" style={{ rotate: turn }} aria-hidden>
          <IconChevronUp size={14} stroke={1.75} />
        </m.span>
      </button>
    </div>
  );
}
