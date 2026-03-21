import { PASSIVE_HEARTBEAT_SECONDS, PLUGIN_ID } from "../config/constants";
import { WakaTimeClient } from "../http/wakatime-client";
import { HeartbeatQueue } from "../storage/heartbeat-queue";
import type { PageContext, PluginSettings, WakaTimeHeartbeat } from "../types";
import { Logger } from "../utils/logger";
import { PluginUI } from "../ui/plugin-ui";
import { PageContextResolver } from "./page-context-resolver";

type TrackerDependencies = {
  getSettings: () => PluginSettings;
  queue: HeartbeatQueue;
  resolver: PageContextResolver;
  client: WakaTimeClient;
  ui: PluginUI;
  logger: Logger;
};

export class ActivityTracker {
  private currentContext: PageContext | null = null;
  private lastNavigationEntity = "";
  private lastWriteHeartbeatAt = 0;
  private lastWriteActivityAt = 0;
  private lastPassiveHeartbeatAt = 0;
  private flushTimer: number | null = null;
  private pollTimer: number | null = null;
  private writeTimer: number | null = null;
  private flushing = false;

  constructor(private readonly deps: TrackerDependencies) {}

  initialize(): void {
    this.deps.queue.load();
    this.deps.ui.update({ queueSize: this.deps.queue.size });
    this.installWriteListeners();
    this.installRouteListeners();
    this.installTimers();
  }

  async syncInitialState(): Promise<void> {
    await this.trackNavigation(true);
  }

  togglePanel(): void {
    this.deps.ui.setVisible(!this.deps.ui.visible);
  }

  openSettings(): void {
    logseq.showSettingsUI();
  }

  handleSettingsChanged(): void {
    this.installTimers();
    this.deps.ui.update({
      apiKeyConfigured: this.deps.getSettings().apiKey.trim().length > 0,
    });
    void this.flushQueue();
  }

  flushNow(): void {
    void this.flushQueue(true);
  }

  private enqueueHeartbeat(heartbeat: WakaTimeHeartbeat): void {
    this.deps.queue.enqueue(heartbeat);
    this.deps.ui.update({
      lastHeartbeatAt: Date.now(),
      lastError: null,
      queueSize: this.deps.queue.size,
    });
    this.deps.logger.debug("Heartbeat queued", heartbeat);
  }

  private toHeartbeat(context: PageContext, isWrite: boolean): WakaTimeHeartbeat {
    return {
      entity: context.entity,
      type: context.type,
      time: Date.now() / 1000,
      is_write: isWrite,
      project: context.project,
      language: context.language,
      category: isWrite ? "notes" : "browsing",
      plugin: PLUGIN_ID,
    };
  }

  private async trackNavigation(force = false): Promise<void> {
    this.currentContext = await this.deps.resolver.resolve();
    const now = Date.now();
    const sameEntity = this.currentContext.entity === this.lastNavigationEntity;
    const passiveDue = now - this.lastPassiveHeartbeatAt >= PASSIVE_HEARTBEAT_SECONDS * 1000;

    if (!force && sameEntity && !passiveDue) {
      return;
    }

    this.lastNavigationEntity = this.currentContext.entity;
    this.lastPassiveHeartbeatAt = now;
    this.deps.ui.update({
      pageName: this.currentContext.pageName,
      entity: this.currentContext.entity,
    });
    this.enqueueHeartbeat(this.toHeartbeat(this.currentContext, false));
    void this.flushQueue();
  }

  private async trackWriteActivity(): Promise<void> {
    const now = Date.now();
    this.lastWriteActivityAt = now;
    const throttleMs = Math.max(10, this.deps.getSettings().writeThrottleSeconds) * 1000;
    if (now - this.lastWriteHeartbeatAt < throttleMs) {
      return;
    }

    await this.sendWriteHeartbeat(now);
  }

  private async flushQueue(force = false): Promise<void> {
    if (this.flushing || this.deps.queue.size === 0) {
      return;
    }

    const { apiKey, apiBaseUrl } = this.deps.getSettings();
    if (!apiKey.trim()) {
      this.deps.logger.debug("API key not configured; queue retained");
      this.deps.ui.update({ lastError: force ? "API Key nao configurada" : null });
      return;
    }

    this.flushing = true;
    this.deps.ui.update({ flushInProgress: true, lastError: null });
    const batch = this.deps.queue.getBatch(25);

    try {
      await this.deps.client.sendHeartbeats(apiBaseUrl, apiKey, batch);
      this.deps.queue.removeBatch(batch.length);
      this.deps.ui.update({
        lastFlushAt: Date.now(),
        flushInProgress: false,
        lastError: null,
        queueSize: this.deps.queue.size,
      });
      this.deps.logger.debug("Heartbeats flushed", {
        sent: batch.length,
        remaining: this.deps.queue.size,
      });
    } catch (error) {
      this.deps.logger.warn("Failed to flush heartbeats", error);
      this.deps.ui.update({
        flushInProgress: false,
        lastError: error instanceof Error ? error.message : "Falha ao enviar heartbeats",
      });
    } finally {
      this.flushing = false;
      this.deps.ui.update({ flushInProgress: false, queueSize: this.deps.queue.size });
    }
  }

  private installWriteListeners(): void {
    const onChanged = (logseq.DB as unknown as {
      onChanged?: (
        callback: (event: {
          blocks: Array<{ uuid?: string; page?: { id?: number } }>;
          txData: Array<unknown>;
          txMeta?: { outlinerOp?: string; [key: string]: unknown };
        }) => void,
      ) => void;
    }).onChanged;

    if (onChanged) {
      onChanged((event) => {
        if (!this.isWriteDatabaseChange(event)) {
          return;
        }

        void this.trackWriteActivity();
      });
      return;
    }

    this.installEditorFallbackListeners();
  }

  private installEditorFallbackListeners(): void {
    const docs: Document[] = [document];

    try {
      if (parent?.document && parent.document !== document) {
        docs.push(parent.document);
      }
    } catch {
      this.deps.logger.debug("Parent document is not accessible");
    }

    for (const doc of docs) {
      doc.addEventListener(
        "input",
        (event) => {
          if (this.isEditableTarget(event.target)) {
            void this.trackWriteActivity();
          }
        },
        true,
      );

      doc.addEventListener(
        "paste",
        (event) => {
          if (this.isEditableTarget(event.target)) {
            void this.trackWriteActivity();
          }
        },
        true,
      );
    }
  }

  private isWriteDatabaseChange(event: {
    blocks: Array<{ uuid?: string; page?: { id?: number } }>;
    txData: Array<unknown>;
    txMeta?: { outlinerOp?: string; [key: string]: unknown };
  }): boolean {
    if (!Array.isArray(event.blocks) || event.blocks.length === 0) {
      return false;
    }

    const op = String(event.txMeta?.outlinerOp ?? "").toLowerCase();
    const ignoredOps = ["undo", "redo"];
    if (ignoredOps.includes(op)) {
      return false;
    }

    return true;
  }

  private installRouteListeners(): void {
    try {
      const onRouteChanged = (logseq.App as unknown as {
        onRouteChanged?: (callback: () => void) => void;
      }).onRouteChanged;
      onRouteChanged?.(() => {
        void this.trackNavigation(true);
      });
    } catch (error) {
      this.deps.logger.debug("Logseq route hook unavailable", error);
    }

    try {
      const routeWindow = parent?.window ?? window;
      routeWindow.addEventListener("hashchange", () => {
        void this.trackNavigation(true);
      });
      routeWindow.addEventListener("beforeunload", () => {
        void this.flushQueue();
      });
    } catch (error) {
      this.deps.logger.debug("Window route listeners unavailable", error);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        void this.flushQueue();
        return;
      }

      void this.trackNavigation(false);
    });
  }

  private installTimers(): void {
    if (this.flushTimer !== null) {
      window.clearInterval(this.flushTimer);
    }

    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
    }

    if (this.writeTimer !== null) {
      window.clearInterval(this.writeTimer);
    }

    this.flushTimer = window.setInterval(() => {
      void this.flushQueue();
    }, Math.max(10, this.deps.getSettings().heartbeatIntervalSeconds) * 1000);

    this.pollTimer = window.setInterval(() => {
      void this.trackNavigation(false);
    }, 5000);

    this.writeTimer = window.setInterval(() => {
      void this.trackContinuousWriteActivity();
    }, 1000);
  }

  private async trackContinuousWriteActivity(): Promise<void> {
    const now = Date.now();
    const throttleMs = Math.max(10, this.deps.getSettings().writeThrottleSeconds) * 1000;
    const recentlyActive = now - this.lastWriteActivityAt <= throttleMs;
    const writeDue = now - this.lastWriteHeartbeatAt >= throttleMs;

    if (!recentlyActive || !writeDue) {
      return;
    }

    await this.sendWriteHeartbeat(now);
  }

  private async sendWriteHeartbeat(now = Date.now()): Promise<void> {
    this.currentContext = await this.deps.resolver.resolve();
    this.lastWriteHeartbeatAt = now;
    this.deps.ui.update({
      pageName: this.currentContext.pageName,
      entity: this.currentContext.entity,
    });
    this.enqueueHeartbeat(this.toHeartbeat(this.currentContext, true));
    void this.flushQueue();
  }

  private isEditableTarget(target: EventTarget | null): target is Element {
    if (!target || typeof (target as Node).nodeType !== "number") {
      return false;
    }

    const element = target as Element;
    if (typeof element.closest !== "function" || typeof element.matches !== "function") {
      return false;
    }

    if (element.closest(".sidebar-item-list")) {
      return false;
    }

    const editableSelector = [
      "textarea",
      "[contenteditable='true']",
      ".editor-inner",
      ".block-editor",
      ".ls-block",
    ].join(",");

    return Boolean(element.matches(editableSelector) || element.closest(editableSelector));
  }
}
