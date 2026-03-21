import type { GraphLike, LogseqPageLike, PageContext } from "../types";
import { normalizePageName } from "../utils/format";

export class PageContextResolver {
  constructor(private readonly getConfiguredProjectName: () => string) {}

  async resolve(): Promise<PageContext> {
    let pageName = "Logseq";
    let entity = "Workspace/Logseq";
    let type: "file" | "app" = "app";
    let filePath: string | undefined;

    try {
      const page = (await logseq.Editor.getCurrentPage()) as LogseqPageLike | null;
      if (page) {
        pageName = normalizePageName(
          page.originalName ?? page["original-name"] ?? page.name ?? pageName,
        );
        filePath = page.file?.path ?? page.path;

        if (filePath) {
          entity = this.toHumanReadableEntity(filePath, pageName);
          type = "file";
        } else {
          entity = this.toVirtualPageEntity(pageName);
        }
      }
    } catch {
      // fallback below
    }

    if (entity === "Workspace/Logseq") {
      const routePage = this.parseCurrentRoutePageName();
      if (routePage) {
        pageName = routePage;
        entity = this.toVirtualPageEntity(routePage);
      }
    }

    return {
      entity,
      type,
      pageName,
      project: await this.resolveProjectName(),
      language: this.inferLanguage(pageName, filePath ?? entity),
      category: "browsing",
    };
  }

  private async resolveProjectName(): Promise<string | undefined> {
    const configured = normalizePageName(this.getConfiguredProjectName());
    if (configured) {
      return configured;
    }

    try {
      const getCurrentGraph = (logseq.App as unknown as {
        getCurrentGraph?: () => Promise<GraphLike | null>;
      }).getCurrentGraph;
      const graph = await getCurrentGraph?.();
      if (graph?.name) {
        return normalizePageName(graph.name);
      }
    } catch {
      // fallback below
    }

    try {
      const href = parent?.window?.location?.href ?? window.location.href;
      const candidate = href.split("/").filter(Boolean).pop();
      return candidate ? decodeURIComponent(candidate) : undefined;
    } catch {
      return undefined;
    }
  }

  private parseCurrentRoutePageName(): string | null {
    try {
      const hash = parent?.window?.location?.hash ?? window.location.hash;
      return this.parseRoutePageName(hash);
    } catch {
      return null;
    }
  }

  private parseRoutePageName(hash: string): string | null {
    const cleaned = hash.replace(/^#/, "");
    const match = cleaned.match(/\/page\/([^/?]+)/i);
    if (match?.[1]) {
      return normalizePageName(decodeURIComponent(match[1]));
    }

    if (/\/journals/i.test(cleaned)) {
      return "Journals";
    }

    if (/\/all-pages/i.test(cleaned)) {
      return "All Pages";
    }

    if (/\/graph/i.test(cleaned)) {
      return "Graph";
    }

    return null;
  }

  private toHumanReadableEntity(filePath: string, pageName: string): string {
    const normalizedPath = filePath.replace(/\\/g, "/");
    const segments = normalizedPath.split("/").filter(Boolean);
    const topLevelDir = segments.length > 1 ? segments[segments.length - 2]?.toLowerCase() : undefined;
    const rawFileName = segments.length > 0 ? segments[segments.length - 1] : pageName;
    const decodedFileName = this.stripExtension(this.safeDecode(rawFileName));

    if (topLevelDir === "journals") {
      return `Journals/${decodedFileName}`;
    }

    if (topLevelDir === "pages") {
      return `Pages/${decodedFileName}`;
    }

    return segments.slice(-2).map((segment) => this.safeDecode(segment)).join("/");
  }

  private toVirtualPageEntity(pageName: string): string {
    if (pageName === "Journals" || pageName === "All Pages" || pageName === "Graph") {
      return `Workspace/${pageName}`;
    }

    return `Pages/${pageName}`;
  }

  private safeDecode(value: string): string {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  private stripExtension(value: string): string {
    return value.replace(/\.(md|org|txt)$/i, "");
  }

  private inferLanguage(pageName: string, entity: string): string | undefined {
    const target = entity || pageName;
    const extension = target.split(".").pop()?.toLowerCase();

    switch (extension) {
      case "md":
        return "Markdown";
      case "org":
        return "Org";
      case "txt":
        return "Text";
      default:
        return "Markdown";
    }
  }
}
