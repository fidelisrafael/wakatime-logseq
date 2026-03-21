import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "../config/constants";
import { SettingsValidator } from "../services/settings-validator";
import { ActivityTracker } from "./activity-tracker";

function createTracker(apiKey = "") {
  const queue = {
    load: vi.fn(),
    size: 0,
    enqueue: vi.fn(),
    getBatch: vi.fn().mockReturnValue([]),
    removeBatch: vi.fn(),
  };

  const ui = {
    update: vi.fn(),
    setVisible: vi.fn(),
    visible: false,
  };

  const logger = {
    debug: vi.fn(),
    warn: vi.fn(),
  };

  const tracker = new ActivityTracker({
    getSettings: () => ({
      ...DEFAULT_SETTINGS,
      apiKey,
    }),
    queue: queue as never,
    resolver: {
      resolve: vi.fn(),
    } as never,
    client: {
      sendHeartbeats: vi.fn(),
    } as never,
    ui: ui as never,
    logger: logger as never,
    heartbeatFactory: {
      create: vi.fn(),
    } as never,
    writeChangeDetector: {
      shouldTrack: vi.fn().mockReturnValue(false),
    } as never,
    settingsValidator: new SettingsValidator() as never,
  });

  return { tracker, queue, ui };
}

describe("ActivityTracker", () => {
  let showMsg: ReturnType<typeof vi.fn>;
  let addEventListener: ReturnType<typeof vi.fn>;
  let setIntervalSpy: ReturnType<typeof vi.fn>;
  let clearIntervalSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    showMsg = vi.fn();
    addEventListener = vi.fn();
    setIntervalSpy = vi.fn().mockReturnValue(1);
    clearIntervalSpy = vi.fn();

    vi.stubGlobal("logseq", {
      DB: {},
      App: {},
      UI: {
        showMsg,
      },
    });

    vi.stubGlobal("document", {
      addEventListener,
      visibilityState: "visible",
    });

    vi.stubGlobal("window", {
      addEventListener,
      clearInterval: clearIntervalSpy,
      setInterval: setIntervalSpy,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows a warning during initialization when required settings are missing", () => {
    const { tracker, ui, queue } = createTracker("");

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
    const { tracker, ui } = createTracker("configured-key");

    tracker.initialize();

    expect(ui.update).toHaveBeenCalledWith({
      apiKeyConfigured: true,
      lastError: null,
    });
    expect(showMsg).not.toHaveBeenCalled();
  });
});
