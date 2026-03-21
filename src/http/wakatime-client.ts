import {
  WAKATIME_BULK_HEARTBEATS_PATH,
  WAKATIME_REQUEST_TIMEOUT_MS,
} from "../config/constants";
import type { WakaTimeHeartbeat } from "../types";

export class WakaTimeClient {
  constructor(private readonly requestTimeoutMs = WAKATIME_REQUEST_TIMEOUT_MS) {}

  async sendHeartbeats(
    apiBaseHost: string,
    apiKey: string,
    heartbeats: WakaTimeHeartbeat[],
  ): Promise<void> {
    const controller = new AbortController();
    const timeoutId = globalThis.setTimeout(() => {
      controller.abort();
    }, this.requestTimeoutMs);

    try {
      const response = await fetch(this.buildBulkHeartbeatsUrl(apiBaseHost), {
        method: "POST",
        headers: {
          Authorization: `Basic ${btoa(`${apiKey.trim()}:`)}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(heartbeats),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`WakaTime returned ${response.status}`);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error(`WakaTime request timed out after ${this.requestTimeoutMs}ms`);
      }

      throw error;
    } finally {
      globalThis.clearTimeout(timeoutId);
    }
  }

  private buildBulkHeartbeatsUrl(apiBaseHost: string): string {
    return `${apiBaseHost.trim().replace(/\/+$/, "")}${WAKATIME_BULK_HEARTBEATS_PATH}`;
  }
}
