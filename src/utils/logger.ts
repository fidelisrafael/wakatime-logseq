import type { PluginSettings } from "../types";

export class Logger {
  constructor(private readonly getSettings: () => PluginSettings) {}

  debug(message: string, payload?: unknown): void {
    if (!this.getSettings().debug) {
      return;
    }

    if (payload === undefined) {
      console.log("[wakatime-logseq]", message);
      return;
    }

    console.log("[wakatime-logseq]", message, payload);
  }

  warn(message: string, payload?: unknown): void {
    if (payload === undefined) {
      console.warn("[wakatime-logseq]", message);
      return;
    }

    console.warn("[wakatime-logseq]", message, payload);
  }

  error(message: string, payload?: unknown): void {
    if (payload === undefined) {
      console.error("[wakatime-logseq]", message);
      return;
    }

    console.error("[wakatime-logseq]", message, payload);
  }
}
