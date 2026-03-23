import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "../config/constants";
import { SettingsValidator } from "../services/settings-validator";
import type { DatabaseChangeEvent, PageContext, WakaTimeHeartbeat } from "../types";
import { ActivityTracker } from "./activity-tracker";

type TrackerOptions = {
  apiKey?: string;
  queueSize?: number;
  droppedCount?: number;
  batch?: WakaTimeHeartbeat[];
  resolvedContext?: PageContext;
  shouldTrack?: boolean;
  clientError?: Error | null;
  routeHookAvailable?: boolean;
  installTimers?: boolean;
  dbHookAvailable?: boolean;
};

type EventTargetMock = {
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  listeners: Map<string, Array<(event: Event) => void>>;
};

function createEventTargetMock(): EventTargetMock {
  const listeners = new Map<string, Array<(event: Event) => void>>();

  return {
    listeners,
    addEventListener: vi.fn((type: string, handler: (event: Event) => void) => {
      const handlers = listeners.get(type) ?? [];
      handlers.push(handler);
      listeners.set(type, handlers);
    }),
    removeEventListener: vi.fn((type: string, handler: (event: Event) => void) => {
      const handlers = listeners.get(type) ?? [];
      listeners.set(
        type,
        handlers.filter((current) => current !== handler),
      );
    }),
  };
}

describe("ActivityTracker", () => {
  let showMsg: ReturnType<typeof vi.fn>;
  let setIntervalSpy: ReturnType<typeof vi.fn>;
  let clearIntervalSpy: ReturnType<typeof vi.fn>;
  let showSettingsUI: ReturnType<typeof vi.fn>;
  let dbUnsubscribe: ReturnType<typeof vi.fn>;
  let routeUnsubscribe: ReturnType<typeof vi.fn>;
  let dbChangeHandler: ((event: DatabaseChangeEvent) => void) | undefined;
  let routeChangeHandler: (() => void) | undefined;
  let documentEvents: EventTargetMock;
  let windowEvents: EventTargetMock;
  let parentDocumentEvents: EventTargetMock;
  let parentWindowEvents: EventTargetMock;
  let documentMock: {
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
    visibilityState: string;
  };
  let parentDocumentMock: {
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
  };

  function createTracker(options: TrackerOptions = {}) {
    let queueSize = options.queueSize ?? 0;
    const resolvedContext: PageContext =
      options.resolvedContext ?? {
        entity: "Pages/Test Page",
        type: "file",
        pageName: "Test Page",
        language: "Markdown",
        project: "Graph",
      };

    const queue = {
      load: vi.fn(),
      enqueue: vi.fn().mockImplementation(() => {
        queueSize += 1;
        return options.droppedCount ?? 0;
      }),
      getBatch: vi.fn().mockImplementation(() => {
        if (options.batch) {
          return options.batch;
        }

        return [
          {
            entity: resolvedContext.entity,
            type: resolvedContext.type,
            time: 123,
            is_write: false,
          },
        ];
      }),
      removeBatch: vi.fn().mockImplementation((size: number) => {
        queueSize = Math.max(0, queueSize - size);
      }),
      getItems: vi.fn().mockReturnValue([]),
      get size() {
        return queueSize;
      },
    };

    const resolver = {
      resolve: vi.fn().mockResolvedValue(resolvedContext),
    };

    const client = {
      sendHeartbeats:
        options.clientError === null
          ? vi.fn().mockResolvedValue(undefined)
          : options.clientError
            ? vi.fn().mockRejectedValue(options.clientError)
            : vi.fn().mockResolvedValue(undefined),
    };

    const ui = {
      update: vi.fn(),
      setVisible: vi.fn(),
      visible: false,
    };

    const logger = {
      debug: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };

    const heartbeatFactory = {
      create: vi.fn().mockImplementation((context: PageContext, isWrite: boolean) => ({
        entity: context.entity,
        type: context.type,
        time: isWrite ? 456 : 123,
        is_write: isWrite,
      })),
    };

    const writeChangeDetector = {
      shouldTrack: vi.fn().mockReturnValue(options.shouldTrack ?? false),
    };

    const tracker = new ActivityTracker({
      getSettings: () => ({
        ...DEFAULT_SETTINGS,
        apiKey: options.apiKey ?? "",
        installTimers: options.installTimers ?? false
      }),
      queue: queue as never,
      resolver: resolver as never,
      client: client as never,
      ui: ui as never,
      logger: logger as never,
      heartbeatFactory: heartbeatFactory as never,
      writeChangeDetector: writeChangeDetector as never,
      settingsValidator: new SettingsValidator() as never,
    });

    return { tracker, queue, resolver, client, ui, logger, heartbeatFactory, writeChangeDetector };
  }

  beforeEach(() => {
    showMsg = vi.fn();
    showSettingsUI = vi.fn();
    setIntervalSpy = vi.fn().mockImplementation((callback: () => void) => callback);
    clearIntervalSpy = vi.fn();
    dbUnsubscribe = vi.fn();
    routeUnsubscribe = vi.fn();
    dbChangeHandler = undefined;
    routeChangeHandler = undefined;
    documentEvents = createEventTargetMock();
    windowEvents = createEventTargetMock();
    parentDocumentEvents = createEventTargetMock();
    parentWindowEvents = createEventTargetMock();

    documentMock = {
      addEventListener: documentEvents.addEventListener,
      removeEventListener: documentEvents.removeEventListener,
      visibilityState: "visible",
    };

    parentDocumentMock = {
      addEventListener: parentDocumentEvents.addEventListener,
      removeEventListener: parentDocumentEvents.removeEventListener,
    };

    vi.stubGlobal("logseq", {
      DB: {
        onChanged: vi.fn((callback: (event: DatabaseChangeEvent) => void) => {
          dbChangeHandler = callback;
          return dbUnsubscribe;
        }),
      },
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
      UI: {
        showMsg,
      },
      showSettingsUI,
      isMainUIVisible: false,
    });

    vi.stubGlobal("document", documentMock);
    vi.stubGlobal("window", {
      addEventListener: windowEvents.addEventListener,
      removeEventListener: windowEvents.removeEventListener,
      clearInterval: clearIntervalSpy,
      setInterval: setIntervalSpy,
    });
    vi.stubGlobal("parent", {
      document: parentDocumentMock,
      window: {
        addEventListener: parentWindowEvents.addEventListener,
        removeEventListener: parentWindowEvents.removeEventListener,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows a warning during initialization when required settings are missing", () => {
    const { tracker, ui, queue } = createTracker({ apiKey: "" });

    tracker.initialize();

    expect(queue.load).toHaveBeenCalled();
    expect(ui.update).toHaveBeenCalledWith({
      apiKeyConfigured: false,
      lastError: "Missing required settings: WakaTime API Key",
    });
    expect(showMsg).toHaveBeenCalledWith(
      "Missing required settings: WakaTime API Key",
      "warning",
    );
  });

  it("does not show a warning during initialization when settings are configured", () => {
    const { tracker, ui } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    expect(ui.update).toHaveBeenCalledWith({
      apiKeyConfigured: true,
      lastError: null,
    });
    expect(showMsg).not.toHaveBeenCalled();
  });

  it("opens the settings UI on demand", () => {
    const { tracker } = createTracker({ apiKey: "configured-key" });

    tracker.openSettings();

    expect(showSettingsUI).toHaveBeenCalledTimes(1);
  });


  it("shows a warning and still opens settings when required settings are missing", () => {
    const { tracker } = createTracker({ apiKey: "" });

    tracker.openSettings();

    expect(showMsg).toHaveBeenCalledWith(
      "Missing required settings: WakaTime API Key",
      "warning",
    );
    expect(showSettingsUI).toHaveBeenCalledTimes(1);
  });

  it("retains the queue when flush is blocked by missing settings", async () => {
    const { tracker, client, queue, logger } = createTracker({ apiKey: "", queueSize: 1 });

    tracker.flushNow();
    await Promise.resolve();

    expect(client.sendHeartbeats).not.toHaveBeenCalled();
    expect(queue.removeBatch).not.toHaveBeenCalled();
    expect(logger.debug).toHaveBeenCalledWith("Required settings are missing; queue retained");
  });

  it("does not emit duplicate validation warnings when settings stay invalid", async () => {
    const { tracker } = createTracker({ apiKey: "", queueSize: 1 });

    tracker.initialize();
    showMsg.mockClear();

    tracker.flushNow();
    await Promise.resolve();

    expect(showMsg).not.toHaveBeenCalled();
  });

  it("tracks navigation when the document becomes visible again", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    queue.enqueue.mockClear();
    documentMock.visibilityState = "visible";

    const visibilityHandler = documentEvents.listeners.get("visibilitychange")?.[0];
    visibilityHandler?.(new Event("visibilitychange"));
    await Promise.resolve();

    expect(queue.enqueue).toHaveBeenCalledTimes(1);
  });

  it("logs when route hooks are unavailable", () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      App: {
        onRouteChanged: vi.fn(() => {
          throw new Error("route unavailable");
        }),
      },
    });
    vi.stubGlobal("parent", {
      document: parentDocumentMock,
      get window() {
        throw new Error("window unavailable");
      },
    });

    const { tracker, logger } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    expect(logger.debug).toHaveBeenCalledWith(
      "Logseq route hook unavailable",
      expect.any(Error),
    );
    expect(logger.debug).toHaveBeenCalledWith(
      "Window route listeners unavailable",
      expect.any(Error),
    );
  });

  it("logs cleanup failures without crashing disposal", () => {
    dbUnsubscribe = vi.fn(() => {
      throw new Error("unsubscribe failed");
    });

    const { tracker, logger } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    tracker.dispose();

    expect(logger.debug).toHaveBeenCalledWith("Listener cleanup failed", expect.any(Error));
  });

  it("ignores fallback input events from non-node targets", async () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    const inputHandler = parentDocumentEvents.listeners.get("input")?.[0];
    inputHandler?.({ target: {} } as unknown as Event);
    await Promise.resolve();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("ignores fallback input events from targets without selector helpers", async () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    const inputHandler = parentDocumentEvents.listeners.get("input")?.[0];
    inputHandler?.({ target: { nodeType: 1 } } as unknown as Event);
    await Promise.resolve();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("ignores fallback input events from sidebar editors", async () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    const inputHandler = parentDocumentEvents.listeners.get("input")?.[0];
    inputHandler?.({
      target: {
        nodeType: 1,
        closest: (selector: string) => (selector === ".sidebar-item-list" ? {} : null),
        matches: () => false,
      },
    } as unknown as Event);
    await Promise.resolve();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("flushes on the periodic queue timer", async () => {
    const { tracker, client } = createTracker({ apiKey: "configured-key", queueSize: 1 });

    tracker.initialize();
    client.sendHeartbeats.mockClear();

    const flushTimer = setIntervalSpy.mock.calls[0]?.[0] as (() => void) | undefined;
    flushTimer?.();
    await Promise.resolve();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
  });

  describe("timers", () => {
    describe("when enabled", () => {
      it("polls navigation on the periodic safety timer", async () => {
        const { tracker, queue } = createTracker({ apiKey: "configured-key", installTimers: true });

        tracker.initialize();
        queue.enqueue.mockClear();

        const pollTimer = setIntervalSpy.mock.calls[1]?.[0] as (() => void) | undefined;
        pollTimer?.();
        await Promise.resolve();

        expect(queue.enqueue).toHaveBeenCalledTimes(1);
      });

      it("emits periodic write heartbeats while editing continues", async () => {
        const { tracker, queue } = createTracker({ apiKey: "configured-key", shouldTrack: true, installTimers: true });
        const nowSpy = vi.spyOn(Date, "now");
        nowSpy.mockReturnValue(100_000);

        tracker.initialize();
        dbChangeHandler?.({ blocks: [], txData: [] });
        await Promise.resolve();

        queue.enqueue.mockClear();
        nowSpy.mockReturnValue(160_000);
        const writeTimer = setIntervalSpy.mock.calls[2]?.[0] as (() => void) | undefined;

        writeTimer?.();
        await Promise.resolve();

        expect(queue.enqueue).toHaveBeenCalledTimes(1);
        nowSpy.mockRestore();
      });

      it("clear timers", async () => {
        const { tracker } = createTracker({ apiKey: "configured-key", installTimers: true });

        tracker.initialize();
        tracker.initialize();
      });
    });

    describe("when disabled", () => {
      it("do not polls navigation on the periodic safety timer", async () => {
        const { tracker, queue } = createTracker({ apiKey: "configured-key", installTimers: false });

        tracker.initialize();
        queue.enqueue.mockClear();

        const pollTimer = setIntervalSpy.mock.calls[1]?.[0] as (() => void) | undefined;
        pollTimer?.();
        await Promise.resolve();

        expect(queue.enqueue).not.toHaveBeenCalled();
      });

      it("do not emits periodic write heartbeats while editing continues", async () => {
        const { tracker, queue } = createTracker({ apiKey: "configured-key", shouldTrack: true, installTimers: false });
        const nowSpy = vi.spyOn(Date, "now");
        nowSpy.mockReturnValue(100_000);

        tracker.initialize();
        dbChangeHandler?.({ blocks: [], txData: [] });
        await Promise.resolve();

        queue.enqueue.mockClear();
        nowSpy.mockReturnValue(160_000);
        const writeTimer = setIntervalSpy.mock.calls[2]?.[0] as (() => void) | undefined;

        writeTimer?.();
        await Promise.resolve();

        expect(queue.enqueue).not.toHaveBeenCalled();
        nowSpy.mockRestore();
      });
    });

  })

  it("returns early from continuous write tracking when recently inactive", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });
    const nowSpy = vi.spyOn(Date, "now");

    tracker.initialize();
    nowSpy.mockReturnValue(500_000);

    const trackerInternal = tracker as unknown as {
      trackContinuousWriteActivity: () => Promise<void>;
      lastWriteActivityAt: number;
      lastWriteHeartbeatAt: number;
    };
    trackerInternal.lastWriteActivityAt = 100_000;
    trackerInternal.lastWriteHeartbeatAt = 100_000;

    await trackerInternal.trackContinuousWriteActivity();

    expect(queue.enqueue).not.toHaveBeenCalled();
    nowSpy.mockRestore();
  });

  it("returns early from continuous write tracking when disposed", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });
    const trackerInternal = tracker as unknown as {
      trackContinuousWriteActivity: () => Promise<void>;
    };

    tracker.dispose();
    await trackerInternal.trackContinuousWriteActivity();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("returns early from write heartbeats when disposed", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });
    const trackerInternal = tracker as unknown as {
      sendWriteHeartbeat: (now?: number) => Promise<void>;
    };

    tracker.dispose();
    await trackerInternal.sendWriteHeartbeat(123);

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("toggles the panel and forces a validation warning when settings are missing", () => {
    const { tracker, ui } = createTracker({ apiKey: "" });

    tracker.togglePanel();

    expect(ui.setVisible).toHaveBeenCalledWith(true);
    expect(showMsg).toHaveBeenCalledWith(
      "Missing required settings: WakaTime API Key",
      "warning",
    );
  });

  it("tracks navigation and flushes browsing heartbeats", async () => {
    const { tracker, client, queue, heartbeatFactory, ui } = createTracker({
      apiKey: "configured-key",
    });

    await tracker.syncInitialState();
    await Promise.resolve();

    expect(queue.enqueue).toHaveBeenCalledTimes(1);
    expect(heartbeatFactory.create).toHaveBeenCalledWith(
      expect.objectContaining({ entity: "Pages/Test Page" }),
      false,
    );
    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
    expect(ui.update).toHaveBeenCalledWith(
      expect.objectContaining({ pageName: "Test Page", entity: "Pages/Test Page" }),
    );
  });

  it("does not track navigation again before the passive heartbeat window elapses", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });
    const nowSpy = vi.spyOn(Date, "now");
    nowSpy.mockReturnValue(100_000);

    await tracker.syncInitialState();
    queue.enqueue.mockClear();
    nowSpy.mockReturnValue(101_000);

    const trackerInternal = tracker as unknown as {
      trackNavigation: (force?: boolean) => Promise<void>;
    };
    await trackerInternal.trackNavigation(false);

    expect(queue.enqueue).not.toHaveBeenCalled();
    nowSpy.mockRestore();
  });

  it("flushes queued heartbeats after settings change", async () => {
    const { tracker, client } = createTracker({ apiKey: "configured-key", queueSize: 1 });

    tracker.initialize();
    client.sendHeartbeats.mockClear();

    tracker.handleSettingsChanged();
    await Promise.resolve();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
  });

  it("shows an API error when flushing fails", async () => {
    const { tracker, client, ui } = createTracker({
      apiKey: "configured-key",
      queueSize: 1,
      clientError: new Error("Server unavailable"),
    });

    tracker.flushNow();
    await Promise.resolve();
    await Promise.resolve();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
    expect(showMsg).toHaveBeenCalledWith("WakaTime error: Server unavailable", "error");
    expect(ui.update).toHaveBeenCalledWith(
      expect.objectContaining({ lastError: "Server unavailable" }),
    );
  });

  it("uses the generic API message when flush fails with a non-Error value", async () => {
    const { tracker, client, ui } = createTracker({
      apiKey: "configured-key",
      queueSize: 1,
    });

    client.sendHeartbeats.mockRejectedValueOnce("network down");

    tracker.flushNow();
    await Promise.resolve();
    await Promise.resolve();

    expect(showMsg).toHaveBeenCalledWith(
      "WakaTime error: Failed to communicate with the WakaTime API",
      "error",
    );
    expect(ui.update).toHaveBeenCalledWith(
      expect.objectContaining({ lastError: "Failed to communicate with the WakaTime API" }),
    );
  });

  it("tracks write activity from the DB hook when changes should be recorded", async () => {
    const { tracker, queue, heartbeatFactory, writeChangeDetector } = createTracker({
      apiKey: "configured-key",
      shouldTrack: true,
    });

    tracker.initialize();
    dbChangeHandler?.({ blocks: [], txData: [] });
    await Promise.resolve();

    expect(writeChangeDetector.shouldTrack).toHaveBeenCalled();
    expect(queue.enqueue).toHaveBeenCalledTimes(1);
    expect(heartbeatFactory.create).toHaveBeenCalledWith(
      expect.objectContaining({ entity: "Pages/Test Page" }),
      true,
    );
  });

  it("ignores DB changes that should not be tracked", async () => {
    const { tracker, queue, writeChangeDetector } = createTracker({
      apiKey: "configured-key",
      shouldTrack: false,
    });

    tracker.initialize();
    dbChangeHandler?.({ blocks: [], txData: [] });
    await Promise.resolve();

    expect(writeChangeDetector.shouldTrack).toHaveBeenCalled();
    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("does not emit a write heartbeat before the throttle window elapses", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key", shouldTrack: true });
    const nowSpy = vi.spyOn(Date, "now");
    nowSpy.mockReturnValue(100_000);

    tracker.initialize();
    dbChangeHandler?.({ blocks: [], txData: [] });
    await Promise.resolve();

    queue.enqueue.mockClear();
    nowSpy.mockReturnValue(120_000);
    dbChangeHandler?.({ blocks: [], txData: [] });
    await Promise.resolve();

    expect(queue.enqueue).not.toHaveBeenCalled();
    nowSpy.mockRestore();
  });

  it("returns early from write activity tracking when disposed", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });
    const trackerInternal = tracker as unknown as {
      trackWriteActivity: () => Promise<void>;
    };

    tracker.dispose();
    await trackerInternal.trackWriteActivity();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("uses DOM fallback listeners when the DB hook is unavailable", async () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    const inputHandler = parentDocumentEvents.listeners.get("input")?.[0];
    inputHandler?.({
      target: {
        nodeType: 1,
        closest: (selector: string) => (selector.includes(".editor-inner") ? {} : null),
        matches: () => false,
      },
    } as unknown as Event);
    await Promise.resolve();
    await Promise.resolve();

    expect(parentDocumentEvents.addEventListener).toHaveBeenCalledWith(
      "input",
      expect.any(Function),
      true,
    );
    expect(queue.enqueue).toHaveBeenCalledTimes(1);
  });

  it("logs when the parent document is inaccessible during fallback listener setup", () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });
    vi.stubGlobal("parent", {
      get document() {
        throw new Error("blocked");
      },
      window: {
        addEventListener: parentWindowEvents.addEventListener,
        removeEventListener: parentWindowEvents.removeEventListener,
      },
    });

    const { tracker, logger } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    expect(logger.debug).toHaveBeenCalledWith("Parent document is not accessible");
  });

  it("supports DB hooks that do not return an unsubscribe callback", () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {
        onChanged: vi.fn((callback: (event: DatabaseChangeEvent) => void) => {
          dbChangeHandler = callback;
          return undefined;
        }),
      },
    });

    const { tracker } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    tracker.dispose();

    expect(dbChangeHandler).toBeTypeOf("function");
  });

  it("tracks write activity from fallback paste events", async () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    const pasteHandler = parentDocumentEvents.listeners.get("paste")?.[0];
    pasteHandler?.({
      target: {
        nodeType: 1,
        closest: (selector: string) => (selector.includes(".editor-inner") ? {} : null),
        matches: () => false,
      },
    } as unknown as Event);
    await Promise.resolve();
    await Promise.resolve();

    expect(queue.enqueue).toHaveBeenCalledTimes(1);
  });

  it("ignores fallback paste events for non-editable targets", async () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();

    const pasteHandler = parentDocumentEvents.listeners.get("paste")?.[0];
    pasteHandler?.({
      target: {
        nodeType: 1,
        closest: () => null,
        matches: () => false,
      },
    } as unknown as Event);
    await Promise.resolve();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("flushes when the document becomes hidden", async () => {
    const { tracker, client } = createTracker({ apiKey: "configured-key", queueSize: 1 });

    tracker.initialize();
    client.sendHeartbeats.mockClear();
    documentMock.visibilityState = "hidden";

    const visibilityHandler = documentEvents.listeners.get("visibilitychange")?.[0];
    visibilityHandler?.(new Event("visibilitychange"));
    await Promise.resolve();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
  });

  it("tracks navigation from the route hook", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    queue.enqueue.mockClear();

    routeChangeHandler?.();
    await Promise.resolve();

    expect(queue.enqueue).toHaveBeenCalledTimes(1);
  });

  it("tracks navigation when the host hash changes", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    queue.enqueue.mockClear();

    const hashHandler = parentWindowEvents.listeners.get("hashchange")?.[0];
    hashHandler?.(new Event("hashchange"));
    await Promise.resolve();

    expect(queue.enqueue).toHaveBeenCalledTimes(1);
  });

  it("falls back to the local window when the parent window is unavailable", async () => {
    vi.stubGlobal("parent", {
      document: parentDocumentMock,
    });

    const { tracker, queue, client } = createTracker({ apiKey: "configured-key", queueSize: 1 });

    tracker.initialize();
    queue.enqueue.mockClear();
    client.sendHeartbeats.mockClear();

    const hashHandler = windowEvents.listeners.get("hashchange")?.[0];
    hashHandler?.(new Event("hashchange"));
    await Promise.resolve();

    const beforeUnloadHandler = windowEvents.listeners.get("beforeunload")?.[0];
    beforeUnloadHandler?.(new Event("beforeunload"));
    await Promise.resolve();

    expect(queue.enqueue).toHaveBeenCalledTimes(1);
    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
  });

  it("flushes when the host beforeunload handler fires", async () => {
    const { tracker, client } = createTracker({ apiKey: "configured-key", queueSize: 1 });

    tracker.initialize();
    client.sendHeartbeats.mockClear();

    const beforeUnloadHandler = parentWindowEvents.listeners.get("beforeunload")?.[0];
    beforeUnloadHandler?.(new Event("beforeunload"));
    await Promise.resolve();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
  });

  it("cleans up timers and listeners when disposed", () => {
    const { tracker } = createTracker({ apiKey: "configured-key", installTimers: true });

    tracker.initialize();
    tracker.dispose();

    expect(clearIntervalSpy).toHaveBeenCalledTimes(3);
    expect(dbUnsubscribe).toHaveBeenCalledTimes(1);
    expect(routeUnsubscribe).toHaveBeenCalledTimes(1);
    expect(parentWindowEvents.removeEventListener).toHaveBeenCalledWith(
      "hashchange",
      expect.any(Function),
    );
    expect(parentWindowEvents.removeEventListener).toHaveBeenCalledWith(
      "beforeunload",
      expect.any(Function),
    );
    expect(documentEvents.removeEventListener).toHaveBeenCalledWith(
      "visibilitychange",
      expect.any(Function),
    );
  });

  it("returns immediately when dispose is called twice", () => {
    const { tracker } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    tracker.dispose();
    clearIntervalSpy.mockClear();

    tracker.dispose();

    expect(clearIntervalSpy).not.toHaveBeenCalled();
  });

  it("removes fallback editor listeners on dispose", () => {
    vi.stubGlobal("logseq", {
      ...(globalThis.logseq as object),
      DB: {},
      App: {
        onRouteChanged: vi.fn((callback: () => void) => {
          routeChangeHandler = callback;
          return routeUnsubscribe;
        }),
      },
    });

    const { tracker } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    tracker.dispose();

    expect(parentDocumentEvents.removeEventListener).toHaveBeenCalledWith(
      "input",
      expect.any(Function),
      true,
    );
    expect(parentDocumentEvents.removeEventListener).toHaveBeenCalledWith(
      "paste",
      expect.any(Function),
      true,
    );
  });

  it("stops reacting to route changes after disposal", async () => {
    const { tracker, queue } = createTracker({ apiKey: "configured-key" });

    tracker.initialize();
    tracker.dispose();
    queue.enqueue.mockClear();

    routeChangeHandler?.();
    await Promise.resolve();

    expect(queue.enqueue).not.toHaveBeenCalled();
  });

  it("flushes queued heartbeats during shutdown before disposing", async () => {
    const { tracker, client, queue } = createTracker({ apiKey: "configured-key", queueSize: 1, installTimers: true });

    tracker.initialize();
    await tracker.shutdown();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
    expect(queue.removeBatch).toHaveBeenCalledTimes(1);
    expect(clearIntervalSpy).toHaveBeenCalledTimes(3);
  });

  it("returns early when there is nothing to flush", async () => {
    const { tracker, client } = createTracker({ apiKey: "configured-key", queueSize: 0 });
    const trackerInternal = tracker as unknown as {
      flushQueue: (force?: boolean) => Promise<void>;
    };

    await trackerInternal.flushQueue();

    expect(client.sendHeartbeats).not.toHaveBeenCalled();
  });

  it("surfaces queue overflow warnings to the user", async () => {
    const { tracker, logger, ui } = createTracker({
      apiKey: "configured-key",
      droppedCount: 1,
    });

    await tracker.syncInitialState();

    expect(logger.debug).toHaveBeenCalledWith(
      "Heartbeat queued",
      expect.objectContaining({ entity: "Pages/Test Page" }),
    );
    expect(ui.update).toHaveBeenCalledWith(
      expect.objectContaining({
        lastError: "Queue capacity reached; dropped 1 oldest heartbeat",
      }),
    );
    expect(showMsg).toHaveBeenCalledWith(
      "Queue capacity reached; dropped 1 oldest heartbeat",
      "warning",
    );
  });

  it("surfaces plural queue overflow warnings to the user", async () => {
    const { tracker, ui } = createTracker({
      apiKey: "configured-key",
      droppedCount: 2,
    });

    await tracker.syncInitialState();

    expect(ui.update).toHaveBeenCalledWith(
      expect.objectContaining({
        lastError: "Queue capacity reached; dropped 2 oldest heartbeats",
      }),
    );
    expect(showMsg).toHaveBeenCalledWith(
      "Queue capacity reached; dropped 2 oldest heartbeats",
      "warning",
    );
  });
});
