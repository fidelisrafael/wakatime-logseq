import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { WakaTimeHeartbeat } from "../types";
import { WakaTimeClient } from "./wakatime-client";

describe("WakaTimeClient", () => {
  const apiBaseUrl = "https://api.wakatime.com/api/v1/users/current/heartbeats.bulk";
  const apiKey = " test-api-key ";
  const heartbeats: WakaTimeHeartbeat[] = [
    {
      entity: "Pages/Home",
      type: "file",
      time: 1_742_582_400,
      is_write: true,
      category: "notes",
      language: "Markdown",
      project: "My Graph",
      plugin: "wakatime-logseq/0.1.0",
    },
  ];

  beforeEach(() => {
    vi.stubGlobal("btoa", vi.fn().mockReturnValue("encoded-auth"));
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("sends heartbeats with the expected request payload", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 202,
    } as Response);

    const client = new WakaTimeClient();

    await expect(client.sendHeartbeats(apiBaseUrl, apiKey, heartbeats)).resolves.toBeUndefined();

    expect(btoa).toHaveBeenCalledWith("test-api-key:");
    expect(fetchMock).toHaveBeenCalledWith(apiBaseUrl, {
      method: "POST",
      headers: {
        Authorization: "Basic encoded-auth",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(heartbeats),
    });
  });

  it("throws a readable error when WakaTime returns a non-success status", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
    } as Response);

    const client = new WakaTimeClient();

    await expect(client.sendHeartbeats(apiBaseUrl, apiKey, heartbeats)).rejects.toThrow(
      "WakaTime returned 401",
    );
  });

  it("propagates network failures from fetch", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockRejectedValue(new Error("Network down"));

    const client = new WakaTimeClient();

    await expect(client.sendHeartbeats(apiBaseUrl, apiKey, heartbeats)).rejects.toThrow(
      "Network down",
    );
  });
});
