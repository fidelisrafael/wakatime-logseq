import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ROOT_ELEMENT_ID } from "../config/constants";
import type { PluginSettings } from "../types";
import { PluginUI } from "./plugin-ui";

type ClickHandler = (event: { target: unknown }) => void;

class FakeElement {
  id = "";
  innerHTML = "";
  dataset: Record<string, string> = {};
  private classes = new Set<string>();
  private listeners = new Map<string, ClickHandler[]>();

  classList = {
    toggle: (className: string, force?: boolean) => {
      const shouldAdd = force ?? !this.classes.has(className);
      if (shouldAdd) {
        this.classes.add(className);
      } else {
        this.classes.delete(className);
      }
    },
    contains: (className: string) => this.classes.has(className),
  };

  addEventListener(type: string, handler: ClickHandler): void {
    const handlers = this.listeners.get(type) ?? [];
    handlers.push(handler);
    this.listeners.set(type, handlers);
  }

  dispatch(type: string, target: unknown): void {
    for (const handler of this.listeners.get(type) ?? []) {
      handler({ target });
    }
  }
}

class FakeButton extends FakeElement {}

const SETTINGS: PluginSettings = {
  apiKey: "",
  apiBaseHost: "https://api.wakatime.com",
  projectName: "",
  heartbeatIntervalSeconds: 30,
  writeThrottleSeconds: 60,
  installTimers: false,
  debug: false,
};

describe("PluginUI", () => {
  let container: FakeElement;
  let logger: {
    debug: ReturnType<typeof vi.fn>;
    warn: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
  };
  let logseqMock: {
    setMainUIAttrs: ReturnType<typeof vi.fn>;
    setMainUIInlineStyle: ReturnType<typeof vi.fn>;
    showMainUI: ReturnType<typeof vi.fn>;
    hideMainUI: ReturnType<typeof vi.fn>;
    isMainUIVisible: boolean;
  };
  let currentSettings: PluginSettings;

  beforeEach(() => {
    container = new FakeElement();
    container.id = ROOT_ELEMENT_ID;
    currentSettings = { ...SETTINGS };

    logger = {
      debug: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };

    logseqMock = {
      setMainUIAttrs: vi.fn(),
      setMainUIInlineStyle: vi.fn(),
      showMainUI: vi.fn(),
      hideMainUI: vi.fn(),
      isMainUIVisible: false,
    };

    vi.stubGlobal("HTMLElement", FakeElement);
    vi.stubGlobal("logseq", logseqMock);
    vi.stubGlobal("window", {
      innerWidth: 1440,
      innerHeight: 1024,
      location: {
        href: "https://logseq.local/#/page/Test",
      },
    });
    vi.stubGlobal("document", {
      readyState: "complete",
      getElementById: vi.fn((id: string) => (id === ROOT_ELEMENT_ID ? container : null)),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders the initial state and binds click handlers on init", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);

    ui.init();

    expect(container.innerHTML).toContain("Waiting for navigation");
    expect(container.innerHTML).toContain("Missing API Key");
    expect(logger.debug).toHaveBeenCalledWith(
      "Plugin UI init",
      expect.objectContaining({ rootElementId: ROOT_ELEMENT_ID, rootExists: true }),
    );
  });

  it("renders updated state and escapes dynamic values", () => {
    currentSettings = { ...currentSettings, apiKey: "secret" };
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();

    ui.update({
      pageName: '<Inbox & Today>',
      entity: 'Pages/<unsafe>',
      queueSize: 3,
      lastError: 'Boom <error>',
      flushInProgress: false,
    });

    expect(container.innerHTML).toContain("API OK");
    expect(container.innerHTML).toContain("&lt;Inbox &amp; Today&gt;");
    expect(container.innerHTML).toContain("Pages/&lt;unsafe&gt;");
    expect(container.innerHTML).toContain("3 heartbeats");
    expect(container.innerHTML).toContain("Boom &lt;error&gt;");
  });

  it("opens the host UI and applies the expected layout when becoming visible", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();

    ui.setVisible(true);

    expect(logseqMock.setMainUIAttrs).toHaveBeenCalledWith({
      draggable: true,
      resizable: false,
    });
    expect(logseqMock.setMainUIInlineStyle).toHaveBeenCalledWith(
      expect.objectContaining({
        position: "fixed",
        width: "392px",
        height: "720px",
      }),
    );
    expect(logseqMock.showMainUI).toHaveBeenCalledWith({ autoFocus: true });
    expect(container.classList.contains("visible")).toBe(true);
  });

  it("hides the host UI when toggled closed", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();
    ui.setVisible(true);

    ui.setVisible(false);

    expect(logseqMock.hideMainUI).toHaveBeenCalledWith({ restoreEditingCursor: true });
    expect(container.classList.contains("visible")).toBe(false);
  });

  it("routes flush and settings button clicks to the configured handlers", () => {
    const onFlush = vi.fn();
    const onOpenSettings = vi.fn();
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.setHandlers({ onFlush, onOpenSettings });
    ui.init();

    const flushButton = new FakeButton();
    flushButton.dataset.action = "flush";
    container.dispatch("click", flushButton);

    const settingsButton = new FakeButton();
    settingsButton.dataset.action = "settings";
    container.dispatch("click", settingsButton);

    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it("uses the default no-op handlers before custom handlers are set", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();

    const flushButton = new FakeButton();
    flushButton.dataset.action = "flush";
    container.dispatch("click", flushButton);

    const settingsButton = new FakeButton();
    settingsButton.dataset.action = "settings";
    container.dispatch("click", settingsButton);

    expect(logseqMock.showMainUI).not.toHaveBeenCalled();
    expect(logseqMock.hideMainUI).not.toHaveBeenCalled();
  });

  it("toggles panel visibility from the toggle action", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();

    const toggleButton = new FakeButton();
    toggleButton.dataset.action = "toggle";
    container.dispatch("click", toggleButton);

    expect(logseqMock.showMainUI).toHaveBeenCalledTimes(1);
    expect(ui.visible).toBe(true);

    container.dispatch("click", toggleButton);

    expect(logseqMock.hideMainUI).toHaveBeenCalledTimes(1);
    expect(ui.visible).toBe(false);
  });

  it("ignores click targets that are not HTMLElements", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();

    container.dispatch("click", { dataset: { action: "flush" } });

    expect(logseqMock.showMainUI).not.toHaveBeenCalled();
    expect(logseqMock.hideMainUI).not.toHaveBeenCalled();
  });

  it("renders the sending state and ignores unknown element actions", () => {
    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();
    ui.update({ flushInProgress: true, lastError: null });

    expect(container.innerHTML).toContain("Sending...");

    const unknownButton = new FakeButton();
    unknownButton.dataset.action = "noop";
    container.dispatch("click", unknownButton);

    expect(logseqMock.showMainUI).not.toHaveBeenCalled();
    expect(logseqMock.hideMainUI).not.toHaveBeenCalled();
  });

  it("logs an error when the root container does not exist", () => {
    vi.stubGlobal("document", {
      readyState: "complete",
      getElementById: vi.fn(() => null),
    });

    const ui = new PluginUI(() => currentSettings, logger as never);
    ui.init();
    ui.update({ pageName: "Inbox" });

    expect(logger.error).toHaveBeenCalledWith("Plugin UI container not found during render");
  });
});
