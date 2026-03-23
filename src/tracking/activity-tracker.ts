import { PASSIVE_HEARTBEAT_SECONDS } from "../config/constants";
import type { WakaTimeClient } from "../http/wakatime-client";
import type { HeartbeatFactory } from "../services/heartbeat-factory";
import type { SettingsValidator } from "../services/settings-validator";
import type { HeartbeatQueue } from "../storage/heartbeat-queue";
import type { DatabaseChangeEvent, PageContext, PluginSettings, WakaTimeHeartbeat } from "../types";
import type { PluginUI } from "../ui/plugin-ui";
import type { Logger } from "../utils/logger";
import type { PageContextResolver } from "./page-context-resolver";
import type { WriteChangeDetector } from "./write-change-detector";

type TrackerDependencies = {
  getSettings: () => PluginSettings;
  queue: HeartbeatQueue;
  resolver: PageContextResolver;
  client: WakaTimeClient;
  ui: PluginUI;
  logger: Logger;
  heartbeatFactory: HeartbeatFactory;
  writeChangeDetector: WriteChangeDetector;
  settingsValidator: SettingsValidator;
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
  private disposed = false;
  private lastValidationMessage: string | null = null;
  private lastQueueWarningMessage: string | null = null;
  private cleanupCallbacks: Array<() => void> = [];

  constructor(private readonly deps: TrackerDependencies) {}

  initialize(): void {
    this.disposed = false;
    this.deps.queue.load();
    this.deps.ui.update({ queueSize: this.deps.queue.size });
    // Surface missing required settings as soon as the plugin starts so the
    // user gets immediate feedback that setup is still incomplete.
    this.syncSettingsValidation(true);
    // Prefer DB-level change hooks for real persisted edits; fall back to DOM
    // listeners only when the host API is unavailable.
    this.installWriteListeners();
    this.installRouteListeners();
    this.installTimers();
  }

  async syncInitialState(): Promise<void> {
    await this.trackNavigation(true);
  }

  async shutdown(): Promise<void> {
    await this.flushQueue(true);
    this.dispose();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;

    if (this.flushTimer !== null) {
      window.clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }

    if (this.writeTimer !== null) {
      window.clearInterval(this.writeTimer);
      this.writeTimer = null;
    }

    for (const cleanup of this.cleanupCallbacks.splice(0)) {
      try {
        cleanup();
      } catch (error) {
        this.deps.logger.debug("Listener cleanup failed", error);
      }
    }
  }

  togglePanel(): void {
    this.deps.logger.debug("Tracker togglePanel", {
      currentPanelVisible: this.deps.ui.visible,
      mainUIVisible: logseq.isMainUIVisible,
    });
    this.syncSettingsValidation(true, true);
    this.deps.ui.setVisible(!this.deps.ui.visible);
  }

  openSettings(): void {
    this.syncSettingsValidation(true);
    logseq.showSettingsUI();
  }

  handleSettingsChanged(): void {
    this.installTimers();
    this.syncSettingsValidation(false);
    void this.flushQueue();
  }

  flushNow(): void {
    void this.flushQueue(true);
  }

  private enqueueHeartbeat(heartbeat: WakaTimeHeartbeat): void {
    const droppedCount = this.deps.queue.enqueue(heartbeat);
    const queueWarning =
      droppedCount > 0
        ? `Queue capacity reached; dropped ${droppedCount} oldest heartbeat${droppedCount === 1 ? "" : "s"}`
        : null;

    if (queueWarning && queueWarning !== this.lastQueueWarningMessage) {
      this.lastQueueWarningMessage = queueWarning;
      void logseq.UI.showMsg(queueWarning, "warning");
    }

    this.deps.ui.update({
      lastHeartbeatAt: Date.now(),
      lastError: queueWarning,
      queueSize: this.deps.queue.size,
    });
    this.deps.logger.debug("Heartbeat queued", heartbeat);
  }

  private toHeartbeat(context: PageContext, isWrite: boolean): WakaTimeHeartbeat {
    return this.deps.heartbeatFactory.create(context, isWrite);
  }

  private async trackNavigation(force = false): Promise<void> {
    if (this.disposed) {
      return;
    }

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
    if (this.disposed) {
      return;
    }

    const now = Date.now();
    this.lastWriteActivityAt = now;
    const throttleMs = Math.max(10, this.deps.getSettings().writeThrottleSeconds) * 1000;
    if (now - this.lastWriteHeartbeatAt < throttleMs) {
      return;
    }

    await this.sendWriteHeartbeat(now);
  }

  private async flushQueue(force = false): Promise<void> {
    if (this.disposed || this.flushing || this.deps.queue.size === 0) {
      return;
    }

    const settings = this.deps.getSettings();
    const validationError = this.deps.settingsValidator.getErrorMessage(settings);
    if (validationError) {
      this.deps.logger.debug("Required settings are missing; queue retained");
      this.syncSettingsValidation(force);
      return;
    }
    const { apiKey, apiBaseHost } = settings;

    this.flushing = true;
    this.deps.ui.update({ flushInProgress: true, lastError: null });
    const batch = this.deps.queue.getBatch(25);

    try {
      await this.deps.client.sendHeartbeats(apiBaseHost, apiKey, batch);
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
      const message =
        error instanceof Error ? error.message : "Failed to communicate with the WakaTime API";
      this.deps.ui.update({
        flushInProgress: false,
        lastError: message,
      });
      void logseq.UI.showMsg(`WakaTime error: ${message}`, "error");
    } finally {
      this.flushing = false;
      this.deps.ui.update({ flushInProgress: false, queueSize: this.deps.queue.size });
    }
  }

  private installWriteListeners(): void {
    const onChanged = (logseq.DB as unknown as {
      onChanged?: (callback: (event: DatabaseChangeEvent) => void) => void | (() => void);
    }).onChanged;

    if (onChanged) {
      const unsubscribe = onChanged((event) => {
        if (!this.deps.writeChangeDetector.shouldTrack(event)) {
          return;
        }

        void this.trackWriteActivity();
      });

      if (typeof unsubscribe === "function") {
        this.cleanupCallbacks.push(unsubscribe);
      }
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
      const inputHandler = (event: Event) => {
        if (this.isEditableTarget(event.target)) {
          void this.trackWriteActivity();
        }
      };
      const pasteHandler = (event: Event) => {
        if (this.isEditableTarget(event.target)) {
          void this.trackWriteActivity();
        }
      };

      doc.addEventListener("input", inputHandler, true);
      doc.addEventListener("paste", pasteHandler, true);
      this.cleanupCallbacks.push(() => {
        doc.removeEventListener("input", inputHandler, true);
        doc.removeEventListener("paste", pasteHandler, true);
      });
    }
  }

  private installRouteListeners(): void {
    // Route changes are the primary source for browsing heartbeats.
    try {
      const onRouteChanged = (logseq.App as unknown as {
        onRouteChanged?: (callback: () => void) => void | (() => void);
      }).onRouteChanged;
      const unsubscribe = onRouteChanged?.(() => {
        void this.trackNavigation(true);
      });

      if (typeof unsubscribe === "function") {
        this.cleanupCallbacks.push(unsubscribe);
      }
    } catch (error) {
      this.deps.logger.debug("Logseq route hook unavailable", error);
    }

    try {
      const routeWindow = parent?.window ?? window;
      const hashChangeHandler = () => {
        void this.trackNavigation(true);
      };
      const beforeUnloadHandler = () => {
        void this.flushQueue();
      };

      routeWindow.addEventListener("hashchange", hashChangeHandler);
      routeWindow.addEventListener("beforeunload", beforeUnloadHandler);
      this.cleanupCallbacks.push(() => {
        routeWindow.removeEventListener("hashchange", hashChangeHandler);
        routeWindow.removeEventListener("beforeunload", beforeUnloadHandler);
      });
    } catch (error) {
      this.deps.logger.debug("Window route listeners unavailable", error);
    }

    const visibilityChangeHandler = () => {
      if (document.visibilityState === "hidden") {
        void this.flushQueue();
        return;
      }

      void this.trackNavigation(false);
    };

    document.addEventListener("visibilitychange", visibilityChangeHandler);
    this.cleanupCallbacks.push(() => {
      document.removeEventListener("visibilitychange", visibilityChangeHandler);
    });
  }

  private installTimers(): void {
    const shouldInstallTimers = this.deps.getSettings().installTimers;

    if (this.flushTimer !== null) {
      window.clearInterval(this.flushTimer);
    }

    this.flushTimer = window.setInterval(() => {
      void this.flushQueue();
    }, Math.max(10, this.deps.getSettings().heartbeatIntervalSeconds) * 1000);


    if (!shouldInstallTimers) {
      return;
    }

    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
    }

    if (this.writeTimer !== null) {
      window.clearInterval(this.writeTimer);
    }

    this.pollTimer = window.setInterval(() => {
      // Polling is a safety net for route changes that are not surfaced by the
      // host hook in some Logseq states.
      void this.trackNavigation(false);
    }, 5000);

    this.writeTimer = window.setInterval(() => {
      // Keep write heartbeats flowing while the user is continuously editing.
      void this.trackContinuousWriteActivity();
    }, 1000);
  }

  private async trackContinuousWriteActivity(): Promise<void> {
    if (this.disposed) {
      return;
    }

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
    if (this.disposed) {
      return;
    }

    this.currentContext = await this.deps.resolver.resolve();
    this.lastWriteHeartbeatAt = now;
    this.deps.ui.update({
      pageName: this.currentContext.pageName,
      entity: this.currentContext.entity,
    });
    this.enqueueHeartbeat(this.toHeartbeat(this.currentContext, true));
    void this.flushQueue();
  }

  private syncSettingsValidation(showAlert: boolean, forceAlert = false): void {
    const validationError = this.deps.settingsValidator.getErrorMessage(this.deps.getSettings());
    this.deps.ui.update({
      apiKeyConfigured: !validationError,
      lastError: validationError,
    });

    if (!validationError) {
      this.lastValidationMessage = null;
      return;
    }

    if (!showAlert || (!forceAlert && validationError === this.lastValidationMessage)) {
      return;
    }

    this.lastValidationMessage = validationError;
    void logseq.UI.showMsg(validationError, "warning");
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
