import { LOG_PREFIX } from "../config/constants";
import type { PluginSettings } from "../types";

export class Logger {
  constructor(private readonly getSettings: () => PluginSettings) {}

  debug(message: string, payload?: unknown): void {
    if (!this.getSettings().debug) {
      return;
    }

    if (payload === undefined) {
      console.log(LOG_PREFIX, message);
      return;
    }

    console.log(LOG_PREFIX, message, payload);
  }

  warn(message: string, payload?: unknown): void {
    if (payload === undefined) {
      console.warn(LOG_PREFIX, message);
      return;
    }

    console.warn(LOG_PREFIX, message, payload);
  }

  error(message: string, payload?: unknown): void {
    if (payload === undefined) {
      console.error(LOG_PREFIX, message);
      return;
    }

    console.error(LOG_PREFIX, message, payload);
  }
}
