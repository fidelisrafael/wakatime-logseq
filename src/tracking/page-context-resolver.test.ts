import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PageContextResolver } from "./page-context-resolver";

describe("PageContextResolver", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {
      location: {
        href: "https://logseq.local/#/page/Current%20Page",
        hash: "#/page/Current%20Page",
      },
    });

    vi.stubGlobal("parent", {
      window: {
        location: {
          href: "https://logseq.local/graphs/My%20Graph",
          hash: "#/page/Current%20Page",
        },
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resolves file-backed pages into human-readable note entities", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          originalName: "  My   Page  ",
          file: { path: "pages/My%20Page.md" },
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "My Graph" }),
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Pages/My Page",
      type: "file",
      pageName: "My Page",
      project: "My Graph",
      language: "Markdown",
    });
  });

  it("resolves journal files and prefers the configured project name", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          name: "2026_03_21",
          file: { path: "journals/2026_03_21.md" },
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "Ignored Graph" }),
      },
    });

    const resolver = new PageContextResolver(() => "  Custom Project  ");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Journals/2026_03_21",
      type: "file",
      pageName: "2026_03_21",
      project: "Custom Project",
      language: "Markdown",
    });
  });

  it("falls back to virtual workspace pages parsed from the route", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue(null),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "Graph Name" }),
      },
    });

    vi.stubGlobal("parent", {
      window: {
        location: {
          href: "https://logseq.local/graphs/Graph%20Name",
          hash: "#/graph",
        },
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Workspace/Graph",
      type: "app",
      pageName: "Graph",
      project: "Graph Name",
      language: "Markdown",
    });
  });

  it("uses a graph name from the parent URL when graph lookup fails", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockRejectedValue(new Error("editor unavailable")),
      },
      App: {
        getCurrentGraph: vi.fn().mockRejectedValue(new Error("graph unavailable")),
      },
    });

    vi.stubGlobal("parent", {
      window: {
        location: {
          href: "https://logseq.local/graphs/Fallback%20Graph",
          hash: "#/all-pages",
        },
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Workspace/All Pages",
      type: "app",
      pageName: "All Pages",
      project: "Fallback Graph",
      language: "Markdown",
    });
  });
});
