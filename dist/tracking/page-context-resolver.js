"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PageContextResolver = void 0;
const format_1 = require("../utils/format");
class PageContextResolver {
    constructor(getConfiguredProjectName) {
        this.getConfiguredProjectName = getConfiguredProjectName;
    }
    async resolve() {
        let pageName = "Logseq";
        let entity = "logseq://workspace";
        let type = "app";
        try {
            const page = (await logseq.Editor.getCurrentPage());
            if (page) {
                pageName = (0, format_1.normalizePageName)(page.originalName ?? page["original-name"] ?? page.name ?? pageName);
                const filePath = page.file?.path ?? page.path;
                if (filePath) {
                    entity = filePath;
                    type = "file";
                }
                else {
                    entity = `logseq://page/${encodeURIComponent(pageName)}`;
                }
            }
        }
        catch {
            // fallback below
        }
        if (entity === "logseq://workspace") {
            const routePage = this.parseCurrentRoutePageName();
            if (routePage) {
                pageName = routePage;
                entity = `logseq://page/${encodeURIComponent(routePage)}`;
            }
        }
        return {
            entity,
            type,
            pageName,
            project: await this.resolveProjectName(),
            language: this.inferLanguage(pageName, entity),
            category: "coding",
        };
    }
    async resolveProjectName() {
        const configured = (0, format_1.normalizePageName)(this.getConfiguredProjectName());
        if (configured) {
            return configured;
        }
        try {
            const getCurrentGraph = logseq.App.getCurrentGraph;
            const graph = await getCurrentGraph?.();
            if (graph?.name) {
                return (0, format_1.normalizePageName)(graph.name);
            }
        }
        catch {
            // fallback below
        }
        try {
            const href = parent?.window?.location?.href ?? window.location.href;
            const candidate = href.split("/").filter(Boolean).pop();
            return candidate ? decodeURIComponent(candidate) : undefined;
        }
        catch {
            return undefined;
        }
    }
    parseCurrentRoutePageName() {
        try {
            const hash = parent?.window?.location?.hash ?? window.location.hash;
            return this.parseRoutePageName(hash);
        }
        catch {
            return null;
        }
    }
    parseRoutePageName(hash) {
        const cleaned = hash.replace(/^#/, "");
        const match = cleaned.match(/\/page\/([^/?]+)/i);
        if (match?.[1]) {
            return (0, format_1.normalizePageName)(decodeURIComponent(match[1]));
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
    inferLanguage(pageName, entity) {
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
exports.PageContextResolver = PageContextResolver;
