# CostStrip

One mono line under the composer that updates while you type: `~$0.004 next · cache warm · 87% hit`.

- The estimate rolls digit by digit (`spring.snappy`) with tabular figures so nothing jitters.
- Cache state uses CacheStatus in compact form. Hit rate in `cached`; drops to plain when cold.
- On a thread it is a button that unfolds its receipt: one line each for the history, your message, web search (when on) and a typical reply. The history line says what it would cost with the cache in the opposite state.
- The strip is the anchor. It is the receipt's total, so it never moves; the composer lifts to make room and typing keeps repricing the open receipt. Amounts in the receipt swap, they don't roll.
- Tap, click, Enter or Space toggles it. On touch the receipt also follows a vertical swipe 1:1, resists past its full height, and settles with `spring.smooth` by flick direction, or to the nearer end. Contents fade in last and out first. Catch it mid-flight and it follows again.
- Escape inside it closes it and returns focus to the strip. Reduced motion: the height swaps at once and the contents fade; a swipe acts on release.
- "Open inspector" in the receipt, ⌘I and the header button open the inspector.
- Right side: key hints, or a warning in `warning` ("Edit breaks cache").
