// The cost strip's receipt under a finger (design system: CostStrip).

const FLICK = 400; // px/s: faster than this, the direction decides, not the distance

/** The height for where the finger asks it to be: 1:1 up to the full height, then it resists. */
export const trackHeight = (wanted: number, full: number) =>
  wanted <= full ? Math.max(0, wanted) : full + (wanted - full) * 0.15;

/** Where a release settles: a flick goes its own way, a slow release goes to the nearer end. */
export const shouldOpen = (a: { height: number; velocity: number; full: number }) =>
  Math.abs(a.velocity) > FLICK ? a.velocity > 0 : a.height > a.full / 2;
