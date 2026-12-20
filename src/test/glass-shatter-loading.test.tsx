import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { createRenderer } = vi.hoisted(() => ({
  createRenderer: vi.fn(function () {
    throw new Error("WebGL unavailable in this test");
  }),
}));

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: createRenderer,
}));

import GlassShatterTransition from "@/components/portfolio/GlassShatterTransition";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  createRenderer.mockClear();
});

describe("loading-only glass transition", () => {
  it("starts on mount and does not restart when the page rerenders", () => {
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    const view = render(<GlassShatterTransition />);
    expect(createRenderer).toHaveBeenCalledTimes(1);
    view.rerender(<GlassShatterTransition />);
    expect(createRenderer).toHaveBeenCalledTimes(1);
  });

  it("never allocates a renderer when reduced motion is requested", () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...original(query),
      matches: true,
    }));
    const frame = vi.spyOn(window, "requestAnimationFrame");
    render(<GlassShatterTransition />);
    expect(frame).not.toHaveBeenCalled();
    expect(createRenderer).not.toHaveBeenCalled();
  });
});