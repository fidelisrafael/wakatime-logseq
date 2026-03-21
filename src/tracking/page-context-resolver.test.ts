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

  it("honors the legacy original-name field", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          "original-name": " Legacy   Name ",
          file: { path: "pages/Legacy%20Name.md" },
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "My Graph" }),
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Pages/Legacy Name",
      type: "file",
      pageName: "Legacy Name",
      project: "My Graph",
      language: "Markdown",
    });
  });

  it("falls back to the default page name when the page object has no names", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          originalName: undefined,
          "original-name": undefined,
          name: undefined,
          file: { path: "pages/Untitled.md" },
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "My Graph" }),
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Pages/Untitled",
      type: "file",
      pageName: "Logseq",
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

  it("uses the last two path segments for non-page files and infers org language", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          originalName: "Roadmap",
          file: { path: "assets/teams/roadmap.org" },
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "My Graph" }),
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "teams/roadmap.org",
      type: "file",
      pageName: "Roadmap",
      project: "My Graph",
      language: "Org",
    });
  });

  it("keeps malformed encoded filenames readable and infers text language", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          originalName: "Broken",
          file: { path: "pages/Broken%ZZ.txt" },
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "My Graph" }),
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Pages/Broken%ZZ",
      type: "file",
      pageName: "Broken",
      project: "My Graph",
      language: "Text",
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

  it("parses encoded route page names when no current page is available", async () => {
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
          hash: "#/page/Encoded%20Page",
        },
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Pages/Encoded Page",
      type: "app",
      pageName: "Encoded Page",
      project: "Graph Name",
      language: "Markdown",
    });
  });

  it("uses page entities for non-special virtual pages", async () => {
    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue({
          originalName: "Daily Notes",
        }),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue({ name: "Graph Name" }),
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Pages/Daily Notes",
      type: "app",
      pageName: "Daily Notes",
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

  it("returns an undefined project when all graph fallbacks fail", async () => {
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
          get href() {
            throw new Error("parent href blocked");
          },
          hash: "#/journals",
        },
      },
    });

    vi.stubGlobal("window", {
      location: {
        get href() {
          throw new Error("window blocked");
        },
        hash: "#/journals",
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Workspace/Journals",
      type: "app",
      pageName: "Journals",
      project: undefined,
      language: "Markdown",
    });
  });

  it("keeps the default workspace entity when the route is unrecognized", async () => {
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
          hash: "#/settings/preferences",
        },
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Workspace/Logseq",
      type: "app",
      pageName: "Logseq",
      project: "Graph Name",
      language: "Markdown",
    });
  });

  it("keeps the default workspace entity when route lookup throws", async () => {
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
          get hash() {
            throw new Error("hash blocked");
          },
        },
      },
    });

    vi.stubGlobal("window", {
      location: {
        href: "https://logseq.local/#/page/Fallback",
        get hash() {
          throw new Error("window hash blocked");
        },
      },
    });

    const resolver = new PageContextResolver(() => "");

    await expect(resolver.resolve()).resolves.toEqual({
      entity: "Workspace/Logseq",
      type: "app",
      pageName: "Logseq",
      project: "Graph Name",
      language: "Markdown",
    });
  });

  it("falls back to the window hash when the parent hash is undefined", () => {
    vi.stubGlobal("parent", {
      window: {
        location: {
          href: "https://logseq.local/graphs/Graph%20Name",
          hash: undefined,
        },
      },
    });

    vi.stubGlobal("window", {
      location: {
        href: "https://logseq.local/#/page/Fallback%20Page",
        hash: "#/page/Fallback%20Page",
      },
    });

    const resolver = new PageContextResolver(() => "") as unknown as {
      parseCurrentRoutePageName: () => string | null;
    };

    expect(resolver.parseCurrentRoutePageName()).toBe("Fallback Page");
  });

  it("uses the page name when a file path has no directory segments", () => {
    const resolver = new PageContextResolver(() => "") as unknown as {
      toHumanReadableEntity: (filePath: string, pageName: string) => string;
      inferLanguage: (pageName: string, entity: string) => string | undefined;
    };

    expect(resolver.toHumanReadableEntity("", "Loose Page")).toBe("");
    expect(resolver.inferLanguage("Loose Page", "")).toBe("Markdown");
  });

  it("resolves project names from the window URL when the parent URL is unavailable", async () => {
    vi.stubGlobal("parent", {
      window: {
        location: {
          href: undefined,
          hash: "#/page/Current%20Page",
        },
      },
    });

    vi.stubGlobal("window", {
      location: {
        href: "https://logseq.local/graphs/Window%20Graph",
        hash: "#/page/Current%20Page",
      },
    });

    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue(null),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue(null),
      },
    });

    const resolver = new PageContextResolver(() => "") as unknown as {
      resolveProjectName: () => Promise<string | undefined>;
    };

    await expect(resolver.resolveProjectName()).resolves.toBe("Window Graph");
  });

  it("returns an undefined project name when the fallback URL has no graph segment", async () => {
    vi.stubGlobal("parent", {
      window: {
        location: {
          href: undefined,
          hash: "#/page/Current%20Page",
        },
      },
    });

    vi.stubGlobal("window", {
      location: {
        href: "",
        hash: "#/page/Current%20Page",
      },
    });

    vi.stubGlobal("logseq", {
      Editor: {
        getCurrentPage: vi.fn().mockResolvedValue(null),
      },
      App: {
        getCurrentGraph: vi.fn().mockResolvedValue(null),
      },
    });

    const resolver = new PageContextResolver(() => "") as unknown as {
      resolveProjectName: () => Promise<string | undefined>;
    };

    await expect(resolver.resolveProjectName()).resolves.toBeUndefined();
  });
});
