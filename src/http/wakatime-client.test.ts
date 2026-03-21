import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WAKATIME_BULK_HEARTBEATS_PATH } from "../config/constants";
import type { WakaTimeHeartbeat } from "../types";
import { WakaTimeClient } from "./wakatime-client";

describe("WakaTimeClient", () => {
  const apiBaseHost = "https://api.wakatime.com";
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

    await expect(client.sendHeartbeats(apiBaseHost, apiKey, heartbeats)).resolves.toBeUndefined();

    expect(btoa).toHaveBeenCalledWith("test-api-key:");
    expect(fetchMock).toHaveBeenCalledWith(`${apiBaseHost}${WAKATIME_BULK_HEARTBEATS_PATH}`, {
      method: "POST",
      headers: {
        Authorization: "Basic encoded-auth",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(heartbeats),
    });
  });

  it("normalizes trailing slashes on the configured host", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 202,
    } as Response);

    const client = new WakaTimeClient();

    await client.sendHeartbeats(`${apiBaseHost}/`, apiKey, heartbeats);

    expect(fetchMock).toHaveBeenCalledWith(`${apiBaseHost}${WAKATIME_BULK_HEARTBEATS_PATH}`, expect.any(Object));
  });

  it("supports self-hosted WakaTime instances while keeping the bulk endpoint fixed", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: true,
      status: 202,
    } as Response);

    const client = new WakaTimeClient();

    await client.sendHeartbeats("https://wakapi.example.com", apiKey, heartbeats);

    expect(fetchMock).toHaveBeenCalledWith(
      `https://wakapi.example.com${WAKATIME_BULK_HEARTBEATS_PATH}`,
      expect.any(Object),
    );
  });

  it("throws a readable error when WakaTime returns a non-success status", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
    } as Response);

    const client = new WakaTimeClient();

    await expect(client.sendHeartbeats(apiBaseHost, apiKey, heartbeats)).rejects.toThrow(
      "WakaTime returned 401",
    );
  });

  it("propagates network failures from fetch", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockRejectedValue(new Error("Network down"));

    const client = new WakaTimeClient();

    await expect(client.sendHeartbeats(apiBaseHost, apiKey, heartbeats)).rejects.toThrow(
      "Network down",
    );
  });
});
