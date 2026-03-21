import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PluginSettings, WakaTimeHeartbeat } from "../types";
import { HeartbeatQueue } from "./heartbeat-queue";
import { Logger } from "../utils/logger";

const SETTINGS: PluginSettings = {
  apiKey: "",
  apiBaseHost: "",
  projectName: "",
  heartbeatIntervalSeconds: 30,
  writeThrottleSeconds: 120,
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

    queue.enqueue(first);
    queue.enqueue(second);

    expect(queue.getItems()).toEqual([first, second]);
    expect(queue.getBatch(1)).toEqual([first]);

    queue.removeBatch(1);

    expect(queue.getItems()).toEqual([second]);
    expect(setItem).toHaveBeenLastCalledWith(storageKey, JSON.stringify([second]));
  });

  it("keeps only the most recent 200 heartbeats", () => {
    const queue = new HeartbeatQueue(storageKey, logger);

    for (let index = 0; index < 205; index += 1) {
      queue.enqueue({
        entity: `Pages/${index}`,
        type: "file",
        time: index,
        is_write: Boolean(index % 2),
      });
    }

    expect(queue.size).toBe(200);
    expect(queue.getItems()[0]?.entity).toBe("Pages/5");
    expect(queue.getItems()[queue.getItems().length - 1]?.entity).toBe("Pages/204");
  });
});
