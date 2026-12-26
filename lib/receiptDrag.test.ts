import { expect, test } from "vitest";
import { shouldOpen, trackHeight } from "./receiptDrag";

test("the receipt follows the finger, then resists past its full height", () => {
  expect(trackHeight(80, 200)).toBe(80);
  expect(trackHeight(-30, 200)).toBe(0);
  expect(trackHeight(300, 200)).toBeCloseTo(215);
});

test("a flick settles the way it was going; a slow release goes to the nearer end", () => {
  const at = (height: number, velocity: number) => shouldOpen({ height, velocity, full: 200 });
  expect(at(120, 0)).toBe(true);
  expect(at(80, 0)).toBe(false);
  expect(at(20, 900)).toBe(true);
  expect(at(190, -900)).toBe(false);
  expect(at(190, -100)).toBe(true);
});
