import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PluginSettings, WakaTimeHeartbeat } from "../types";
import { Logger } from "../utils/logger";
import { HeartbeatQueue } from "./heartbeat-queue";

const SETTINGS: PluginSettings = {
  apiKey: "",
  apiBaseHost: "",
  projectName: "",
  heartbeatIntervalSeconds: 30,
  writeThrottleSeconds: 60,
  debug: false,
};

describe("HeartbeatQueue", () => {
  const storageKey = "test.pending-heartbeats";
  let logger: Logger;
  let getItem: ReturnType<typeof vi.fn>;
  let setItem: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getItem = vi.fn();
    setItem = vi.fn();

    logger = new Logger(() => SETTINGS);

    vi.stubGlobal("window", {
      localStorage: {
        getItem,
        setItem,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("loads persisted heartbeats from localStorage", () => {
    const persisted: WakaTimeHeartbeat[] = [
      { entity: "Pages/Home", type: "file", time: 1, is_write: true },
    ];
    getItem.mockReturnValue(JSON.stringify(persisted));

    const queue = new HeartbeatQueue(storageKey, logger);

    expect(queue.load()).toEqual(persisted);
    expect(queue.size).toBe(1);
  });

  it("trims oversized persisted queues and warns about discarded heartbeats", () => {
    const warnSpy = vi.spyOn(logger, "warn");
    const persisted = Array.from({ length: 205 }, (_, index) => ({
      entity: `Pages/${index}`,
      type: "file" as const,
      time: index,
    }));
    getItem.mockReturnValue(JSON.stringify(persisted));

    const queue = new HeartbeatQueue(storageKey, logger);

    expect(queue.load()).toHaveLength(200);
    expect(queue.getItems()[0]?.entity).toBe("Pages/5");
    expect(warnSpy).toHaveBeenCalledWith(
      "Loaded 5 excess heartbeats from storage and discarded the oldest entries",
    );
  });

  it("returns an empty queue and warns when persisted data is invalid", () => {
    const warnSpy = vi.spyOn(logger, "warn");
    getItem.mockReturnValue("{invalid json");

    const queue = new HeartbeatQueue(storageKey, logger);

    expect(queue.load()).toEqual([]);
    expect(queue.size).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith("Failed to load queue", expect.any(SyntaxError));
  });

  it("persists enqueued heartbeats and removes consumed batches", () => {
    const queue = new HeartbeatQueue(storageKey, logger);
    const first: WakaTimeHeartbeat = {
      entity: "Pages/A",
      type: "file",
      time: 1,
      is_write: true,
    };
    const second: WakaTimeHeartbeat = {
      entity: "Pages/B",
      type: "file",
      time: 2,
      is_write: false,
    };

    expect(queue.enqueue(first)).toBe(0);
    expect(queue.enqueue(second)).toBe(0);

    expect(queue.getItems()).toEqual([first, second]);
    expect(queue.getBatch(1)).toEqual([first]);

    queue.removeBatch(1);

    expect(queue.getItems()).toEqual([second]);
    expect(setItem).toHaveBeenLastCalledWith(storageKey, JSON.stringify([second]));
  });

  it("keeps only the most recent 200 heartbeats and reports drops", () => {
    const queue = new HeartbeatQueue(storageKey, logger);
    const warnSpy = vi.spyOn(logger, "warn");
    let droppedCount = 0;

    for (let index = 0; index < 205; index += 1) {
      droppedCount = queue.enqueue({
        entity: `Pages/${index}`,
        type: "file",
        time: index,
        is_write: Boolean(index % 2),
      });
    }

    expect(droppedCount).toBe(1);
    expect(queue.size).toBe(200);
    expect(queue.getItems()[0]?.entity).toBe("Pages/5");
    expect(queue.getItems()[queue.getItems().length - 1]?.entity).toBe("Pages/204");
    expect(warnSpy).toHaveBeenCalledWith("Queue capacity reached; dropped 1 oldest heartbeat");
  });
});
