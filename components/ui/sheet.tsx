"use client";

import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import { cn } from "@/lib/utils";

const SWIPE = { left: "left", right: "right", bottom: "down" } as const;

/**
 * Edge panel for small screens: the sidebar (left), the inspector (bottom). Traps focus. Esc, the
 * scrim, or a swipe back towards its edge closes it; the panel and scrim follow the finger.
 */
export function Sheet({
  open,
  onOpenChange,
  side,
  title,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side: "left" | "right" | "bottom";
  /** Accessible name; shown as a header only when `header` content is not supplied by children. */
  title: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <BaseDrawer.Root open={open} onOpenChange={onOpenChange} swipeDirection={SWIPE[side]}>
      <BaseDrawer.Portal>
        <BaseDrawer.Backdrop className="tc-scrim tc-sheet-scrim" />
        <BaseDrawer.Viewport className="tc-sheet-viewport">
          <BaseDrawer.Popup
            className={cn("tc-sheet-panel holo-border holo-subtle", className)}
            data-side={side}
            aria-label={title}
          >
            {side === "bottom" && <div className="tc-sheet-grip" aria-hidden />}
            <BaseDrawer.Content className="tc-sheet-content">{children}</BaseDrawer.Content>
          </BaseDrawer.Popup>
        </BaseDrawer.Viewport>
      </BaseDrawer.Portal>
    </BaseDrawer.Root>
  );
}
