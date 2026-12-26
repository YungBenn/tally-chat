// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { ConvexError } from "convex/values";
import { LazyMotion, domAnimation } from "motion/react";
import { beforeEach, expect, test, vi } from "vitest";
import AddProvider from "./AddProvider";

const add = vi.hoisted(() => vi.fn());
vi.mock("convex/react", () => ({ useAction: () => add }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => {
  add.mockReset().mockResolvedValue(null);
});

async function mount() {
  const el = document.createElement("div");
  document.body.append(el);
  const onDone = vi.fn();
  await act(() =>
    createRoot(el).render(
      <LazyMotion features={domAnimation}>
        <AddProvider onDone={onDone} />
      </LazyMotion>,
    ),
  );
  const radio = (name: string) =>
    [...el.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((r) => r.textContent!.includes(name))!;
  const submit = () =>
    act(async () => {
      el.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
  return { el, onDone, radio, submit };
}

test("a known provider needs only its key: the preset fills in the rest", async () => {
  const { el, onDone, radio, submit } = await mount();
  expect(el.querySelector("form")).toBeNull();
  await act(() => radio("OpenRouter").click());
  expect(radio("OpenRouter").getAttribute("aria-checked")).toBe("true");
  expect(el.querySelector('[aria-expanded="false"]')?.textContent).toContain("Name and address");

  el.querySelector<HTMLInputElement>('[name="apiKey"]')!.value = "sk-or-1";
  await submit();
  expect(add).toHaveBeenCalledWith({
    name: "OpenRouter",
    apiStyle: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    apiKey: "sk-or-1",
    free: false,
  });
  expect(onDone).toHaveBeenCalledOnce();
});

test("Ollama shows its address from the start, is free, and needs no key", async () => {
  const { el, radio, submit } = await mount();
  await act(() => radio("Ollama").click());
  expect(el.querySelector('[name="baseUrl"]')!.closest("[hidden]")).toBeNull();
  expect(el.querySelector<HTMLInputElement>('[name="apiKey"]')!.required).toBe(false);
  await submit();
  expect(add).toHaveBeenCalledWith(expect.objectContaining({ apiKey: "", free: true }));
});

test("a rejected key says why and that nothing was saved", async () => {
  add.mockRejectedValue(new ConvexError("invalid x-api-key"));
  const { el, onDone, radio, submit } = await mount();
  await act(() => radio("Anthropic").click());
  await submit();
  expect(el.querySelector('[role="alert"]')?.textContent).toContain("invalid x-api-key. Nothing was saved.");
  expect(onDone).not.toHaveBeenCalled();
});

test("arrow keys move the choice and the focus, wrapping around", async () => {
  const { radio } = await mount();
  radio("Anthropic").focus();
  const press = (key: string) =>
    act(() => {
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    });
  await press("ArrowLeft");
  expect(document.activeElement).toBe(radio("Other"));
  await press("ArrowRight");
  expect(document.activeElement).toBe(radio("Anthropic"));
  expect(radio("Anthropic").getAttribute("aria-checked")).toBe("true");
});
