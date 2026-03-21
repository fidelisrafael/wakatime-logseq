import { afterEach, describe, expect, it, vi } from "vitest";

import { safeLocalStorage } from "./storage";

describe("safeLocalStorage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns window.localStorage when it is available", () => {
    const localStorageMock = {
      getItem: vi.fn(),
      setItem: vi.fn(),
    } as unknown as Storage;

    vi.stubGlobal("window", {
      localStorage: localStorageMock,
    });

    expect(safeLocalStorage()).toBe(localStorageMock);
  });

  it("returns null when localStorage access throws", () => {
    const windowMock = {} as { localStorage?: Storage };

    Object.defineProperty(windowMock, "localStorage", {
      get() {
        throw new Error("Storage unavailable");
      },
    });

    vi.stubGlobal("window", windowMock);

    expect(safeLocalStorage()).toBeNull();
  });
});
