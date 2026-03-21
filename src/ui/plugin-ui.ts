import type { PluginSettings, UiState } from "../types";
import { escapeHtml, formatTimestamp } from "../utils/format";

const INITIAL_UI_STATE: UiState = {
  pageName: "Aguardando navegacao",
  entity: "logseq://workspace",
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

  constructor(
    private readonly getSettings: () => PluginSettings,
    private readonly handlers: PluginUiHandlers,
  ) {}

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
          <p class="subtitle">Status do rastreamento no Logseq</p>
        </div>
        <span class="badge">${this.state.apiKeyConfigured ? "API OK" : "Sem API Key"}</span>
      </div>
      <div class="grid">
        <section class="card">
          <p class="label">Pagina atual</p>
          <p class="value">${escapeHtml(this.state.pageName)}</p>
        </section>
        <section class="card">
          <p class="label">Entidade WakaTime</p>
          <p class="value mono">${escapeHtml(this.state.entity)}</p>
        </section>
        <section class="card">
          <p class="label">Fila pendente</p>
          <p class="value">${this.state.queueSize} heartbeats</p>
        </section>
        <section class="card">
          <p class="label">Ultimo heartbeat</p>
          <p class="value">${escapeHtml(formatTimestamp(this.state.lastHeartbeatAt))}</p>
        </section>
        <section class="card">
          <p class="label">Ultimo envio</p>
          <p class="value">${escapeHtml(formatTimestamp(this.state.lastFlushAt))}</p>
        </section>
        <section class="card">
          <p class="label">Status do envio</p>
          <p class="value ${this.state.lastError ? "error" : ""}">
            ${escapeHtml(this.state.lastError ?? (this.state.flushInProgress ? "Enviando..." : "Operacional"))}
          </p>
        </section>
      </div>
      <div class="actions">
        <button class="primary" data-action="flush">${this.state.flushInProgress ? "Enviando..." : "Enviar agora"}</button>
        <button class="secondary" data-action="settings">Configuracoes</button>
        <button class="secondary" data-action="toggle">${this.state.visible ? "Fechar" : "Ocultar"}</button>
      </div>
      <p class="footer">Configure a API Key nas configuracoes do plugin para ativar o envio ao WakaTime.</p>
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
