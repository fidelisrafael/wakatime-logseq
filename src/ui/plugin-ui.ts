import { ROOT_ELEMENT_ID } from "../config/constants";
import type { PluginSettings, UiState } from "../types";
import { escapeHtml, formatTimestamp } from "../utils/format";
import type { Logger } from "../utils/logger";

const PANEL_WIDTH = 392;
const PANEL_HEIGHT = 720;
const PANEL_MIN_OFFSET = 24;

const INITIAL_UI_STATE: UiState = {
  pageName: "Waiting for navigation",
  entity: "Workspace/Logseq",
  queueSize: 0,
  apiKeyConfigured: false,
  lastHeartbeatAt: null,
  lastFlushAt: null,
  lastError: null,
  flushInProgress: false,
  visible: false,
};

type PluginUiHandlers = {
  onFlush: () => void;
  onOpenSettings: () => void;
};

export class PluginUI {
  private appContainer: HTMLElement | null = null;
  private state: UiState = INITIAL_UI_STATE;
  private handlers: PluginUiHandlers = {
    onFlush: () => undefined,
    onOpenSettings: () => undefined,
  };

  constructor(
    private readonly getSettings: () => PluginSettings,
    private readonly logger: Logger,
  ) {}

  setHandlers(handlers: PluginUiHandlers): void {
    this.handlers = handlers;
  }

  init(): void {
    this.logger.debug("Plugin UI init", {
      locationHref: window.location.href,
      readyState: document.readyState,
      rootElementId: ROOT_ELEMENT_ID,
      rootExists: Boolean(document.getElementById(ROOT_ELEMENT_ID)),
    });

    this.render();
    this.attachEvents();
  }

  update(patch: Partial<UiState>): void {
    this.state = {
      ...this.state,
      ...patch,
      apiKeyConfigured: this.getSettings().apiKey.trim().length > 0,
    };

    this.logger.debug("Plugin UI state updated", this.state);
    this.render();
  }

  get visible(): boolean {
    return this.state.visible;
  }

  private applyHostLayout(): void {
    const left = Math.max(PANEL_MIN_OFFSET, Math.floor((window.innerWidth - PANEL_WIDTH) / 2));
    const top = Math.max(PANEL_MIN_OFFSET, Math.floor((window.innerHeight - PANEL_HEIGHT) / 2));

    logseq.setMainUIAttrs({
      draggable: true,
      resizable: false,
    });

    // Logseq hosts the plugin UI inside an iframe-like sandbox that does not
    // naturally size to its contents, so we keep the host dimensions explicit.
    logseq.setMainUIInlineStyle({
      position: "fixed",
      zIndex: 11,
      left: `${left}px`,
      top: `${top}px`,
      width: `${PANEL_WIDTH}px`,
      minWidth: `${PANEL_WIDTH}px`,
      maxWidth: `${PANEL_WIDTH}px`,
      height: `${PANEL_HEIGHT}px`,
      minHeight: `${PANEL_HEIGHT}px`,
      maxHeight: `${PANEL_HEIGHT}px`,
      background: "transparent",
      overflow: "hidden",
    });

    this.logger.debug("Plugin UI host layout applied", {
      panelHeight: PANEL_HEIGHT,
      panelWidth: PANEL_WIDTH,
      left,
      top,
    });
  }

  private render(): void {
    this.appContainer ??= document.getElementById(ROOT_ELEMENT_ID);

    if (!this.appContainer) {
      this.logger.error("Plugin UI container not found during render");
      return;
    }

    this.logger.debug("Plugin UI render", {
      visible: this.state.visible,
      hasContainer: Boolean(this.appContainer),
    });
    this.appContainer.classList.toggle("visible", this.state.visible);

    this.appContainer.innerHTML = `
      <div class="header">
        <div>
          <h1 class="title">WakaTime</h1>
          <p class="subtitle">Tracking status for this Logseq graph</p>
        </div>
        <span class="badge">${this.state.apiKeyConfigured ? "API OK" : "Missing API Key"}</span>
      </div>
      <div class="grid">
        <section class="card">
          <p class="label">Current Page</p>
          <p class="value">${escapeHtml(this.state.pageName)}</p>
        </section>
        <section class="card">
          <p class="label">WakaTime Entity</p>
          <p class="value mono">${escapeHtml(this.state.entity)}</p>
        </section>
        <section class="card">
          <p class="label">Pending Queue</p>
          <p class="value">${this.state.queueSize} heartbeats</p>
        </section>
        <section class="card">
          <p class="label">Last Heartbeat</p>
          <p class="value">${escapeHtml(formatTimestamp(this.state.lastHeartbeatAt))}</p>
        </section>
        <section class="card">
          <p class="label">Last Flush</p>
          <p class="value">${escapeHtml(formatTimestamp(this.state.lastFlushAt))}</p>
        </section>
        <section class="card">
          <p class="label">Delivery Status</p>
          <p class="value ${this.state.lastError ? "error" : ""}">
            ${escapeHtml(this.state.lastError ?? (this.state.flushInProgress ? "Sending..." : "Operational"))}
          </p>
        </section>
      </div>
      <div class="actions">
        <button class="primary" data-action="flush">${this.state.flushInProgress ? "Sending..." : "Flush Now"}</button>
        <button class="secondary" data-action="settings">Settings</button>
        <button class="secondary" data-action="toggle">${this.state.visible ? "Close" : "Hide"}</button>
      </div>
      <p class="footer">Configure your API key in plugin settings to enable WakaTime delivery.</p>
    `;

    if (this.state.visible) {
      // Re-apply host layout after each render because the Logseq host may
      // discard inline sizing when reopening the panel.
      this.applyHostLayout();
    }
  }

  private attachEvents(): void {
    this.appContainer ??= document.getElementById(ROOT_ELEMENT_ID);
    if (!this.appContainer) {
      this.logger.debug("Plugin UI container not found during event binding");
      return;
    }

    this.appContainer?.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }

      const action = target.dataset.action;
      this.logger.debug("Plugin UI action clicked", {
        action,
        visible: this.state.visible,
        mainUIVisible: logseq.isMainUIVisible,
      });
      if (action === "flush") {
        this.handlers.onFlush();
        return;
      }

      if (action === "settings") {
        this.handlers.onOpenSettings();
        return;
      }

      if (action === "toggle") {
        this.setVisible(!this.visible);
      }
    });
  }

  setVisible(visible: boolean): void {
    this.logger.debug("Plugin UI setVisible start", {
      requestedVisible: visible,
      currentVisible: this.state.visible,
      mainUIVisible: logseq.isMainUIVisible,
    });
    this.update({ visible });

    if (visible) {
      // Layout must be applied before opening the host so the panel appears in
      // the expected position and size on first paint.
      this.applyHostLayout();
      logseq.showMainUI({ autoFocus: true });

      this.logger.debug("Plugin UI showMainUI called", {
        mainUIVisible: logseq.isMainUIVisible,
      });
      return;
    }

    logseq.hideMainUI({ restoreEditingCursor: true });

    this.logger.debug("Plugin UI hideMainUI called", {
      mainUIVisible: logseq.isMainUIVisible,
    });
  }
}
