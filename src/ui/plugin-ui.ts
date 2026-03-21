import type { PluginSettings, UiState } from "../types";
import { escapeHtml, formatTimestamp } from "../utils/format";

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

  constructor(private readonly getSettings: () => PluginSettings) {}

  setHandlers(handlers: PluginUiHandlers): void {
    this.handlers = handlers;
  }

  init(): void {
    this.render();
    this.attachEvents();
  }

  update(patch: Partial<UiState>): void {
    this.state = {
      ...this.state,
      ...patch,
      apiKeyConfigured: this.getSettings().apiKey.trim().length > 0,
    };

    this.render();
  }

  get visible(): boolean {
    return this.state.visible;
  }

  private render(): void {
    this.appContainer ??= document.getElementById("app");
    if (!this.appContainer) {
      return;
    }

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
  }

  private attachEvents(): void {
    this.appContainer ??= document.getElementById("app");
    this.appContainer?.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }

      const action = target.dataset.action;
      if (action === "flush") {
        this.handlers.onFlush();
        return;
      }

      if (action === "settings") {
        this.handlers.onOpenSettings();
        return;
      }

      if (action === "toggle") {
        this.setVisible(false);
      }
    });
  }

  setVisible(visible: boolean): void {
    this.update({ visible });
    logseq.showMainUI({ autoFocus: visible });
    logseq.setMainUIInlineStyle({
      zIndex: 11,
      right: "1rem",
      top: "4.25rem",
    });
  }
}
