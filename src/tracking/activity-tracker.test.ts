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

  it("cleans up timers and listeners when disposed", () => {
    const { tracker } = createTracker({ apiKey: "configured-key" });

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
    const { tracker, client, queue } = createTracker({ apiKey: "configured-key", queueSize: 1 });

    tracker.initialize();
    await tracker.shutdown();

    expect(client.sendHeartbeats).toHaveBeenCalledTimes(1);
    expect(queue.removeBatch).toHaveBeenCalledTimes(1);
    expect(clearIntervalSpy).toHaveBeenCalledTimes(3);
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
});
