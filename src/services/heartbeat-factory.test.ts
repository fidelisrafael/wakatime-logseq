import { describe, expect, it, vi } from "vitest";

import { PLUGIN_ID } from "../config/constants";
import { HeartbeatFactory } from "./heartbeat-factory";

describe("HeartbeatFactory", () => {
  it("creates write heartbeats with notes category", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-21T12:00:00Z"));

    const factory = new HeartbeatFactory();
    const heartbeat = factory.create(
      {
        entity: "Pages/Test Page",
        type: "file",
        pageName: "Test Page",
        project: "My Graph",
        language: "Markdown",
      },
      true,
    );

    expect(heartbeat).toEqual({
      entity: "Pages/Test Page",
      type: "file",
      time: new Date("2026-03-21T12:00:00Z").getTime() / 1000,
      is_write: true,
      project: "My Graph",
      language: "Markdown",
      category: "notes",
      plugin: PLUGIN_ID,
    });

    vi.useRealTimers();
  });

  it("creates browsing heartbeats for non-write activity", () => {
    const factory = new HeartbeatFactory();
    const heartbeat = factory.create(
      {
        entity: "Workspace/Graph",
        type: "app",
        pageName: "Graph",
      },
      false,
    );

    expect(heartbeat.is_write).toBe(false);
    expect(heartbeat.category).toBe("browsing");
    expect(heartbeat.plugin).toBe(PLUGIN_ID);
  });
});
