"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PluginUI = void 0;
const format_1 = require("../utils/format");
const INITIAL_UI_STATE = {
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
class PluginUI {
    constructor(getSettings, handlers) {
        this.getSettings = getSettings;
        this.handlers = handlers;
        this.appContainer = null;
        this.state = INITIAL_UI_STATE;
    }
    init() {
        this.render();
        this.attachEvents();
    }
    update(patch) {
        this.state = {
            ...this.state,
            ...patch,
            apiKeyConfigured: this.getSettings().apiKey.trim().length > 0,
        };
        this.render();
    }
    get visible() {
        return this.state.visible;
    }
    render() {
        this.appContainer ?? (this.appContainer = document.getElementById("app"));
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
          <p class="value">${(0, format_1.escapeHtml)(this.state.pageName)}</p>
        </section>
        <section class="card">
          <p class="label">Entidade WakaTime</p>
          <p class="value mono">${(0, format_1.escapeHtml)(this.state.entity)}</p>
        </section>
        <section class="card">
          <p class="label">Fila pendente</p>
          <p class="value">${this.state.queueSize} heartbeats</p>
        </section>
        <section class="card">
          <p class="label">Ultimo heartbeat</p>
          <p class="value">${(0, format_1.escapeHtml)((0, format_1.formatTimestamp)(this.state.lastHeartbeatAt))}</p>
        </section>
        <section class="card">
          <p class="label">Ultimo envio</p>
          <p class="value">${(0, format_1.escapeHtml)((0, format_1.formatTimestamp)(this.state.lastFlushAt))}</p>
        </section>
        <section class="card">
          <p class="label">Status do envio</p>
          <p class="value ${this.state.lastError ? "error" : ""}">
            ${(0, format_1.escapeHtml)(this.state.lastError ?? (this.state.flushInProgress ? "Enviando..." : "Operacional"))}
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
    attachEvents() {
        this.appContainer ?? (this.appContainer = document.getElementById("app"));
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
    setVisible(visible) {
        this.update({ visible });
        logseq.showMainUI({ autoFocus: visible });
        logseq.setMainUIInlineStyle({
            zIndex: 11,
            right: "1rem",
            top: "4.25rem",
        });
    }
}
exports.PluginUI = PluginUI;
