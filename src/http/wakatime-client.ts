import { WAKATIME_BULK_HEARTBEATS_PATH } from "../config/constants";
import type { WakaTimeHeartbeat } from "../types";

export class WakaTimeClient {
  async sendHeartbeats(
    apiBaseHost: string,
    apiKey: string,
    heartbeats: WakaTimeHeartbeat[],
  ): Promise<void> {
    const response = await fetch(this.buildBulkHeartbeatsUrl(apiBaseHost), {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${apiKey.trim()}:`)}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(heartbeats),
    });

    if (!response.ok) {
      throw new Error(`WakaTime returned ${response.status}`);
    }
  }

  private buildBulkHeartbeatsUrl(apiBaseHost: string): string {
    return `${apiBaseHost.trim().replace(/\/+$/, "")}${WAKATIME_BULK_HEARTBEATS_PATH}`;
  }
}
