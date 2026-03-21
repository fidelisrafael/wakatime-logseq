"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivityTracker = void 0;
const constants_1 = require("../config/constants");
class ActivityTracker {
    constructor(deps) {
        this.deps = deps;
        this.currentContext = null;
        this.lastNavigationEntity = "";
        this.lastWriteHeartbeatAt = 0;
        this.lastPassiveHeartbeatAt = 0;
        this.flushTimer = null;
        this.pollTimer = null;
        this.flushing = false;
    }
    initialize() {
        this.deps.queue.load();
        this.deps.ui.update({ queueSize: this.deps.queue.size });
        this.installEditorListeners();
        this.installRouteListeners();
        this.installTimers();
    }
    async syncInitialState() {
        await this.trackNavigation(true);
    }
    togglePanel() {
        this.deps.ui.setVisible(!this.deps.ui.visible);
    }
    openSettings() {
        logseq.showSettingsUI();
    }
    handleSettingsChanged() {
        this.installTimers();
        this.deps.ui.update({
            apiKeyConfigured: this.deps.getSettings().apiKey.trim().length > 0,
        });
        void this.flushQueue();
    }
    flushNow() {
        void this.flushQueue(true);
    }
    enqueueHeartbeat(heartbeat) {
        this.deps.queue.enqueue(heartbeat);
        this.deps.ui.update({
            lastHeartbeatAt: Date.now(),
            lastError: null,
            queueSize: this.deps.queue.size,
        });
        this.deps.logger.debug("Heartbeat queued", heartbeat);
    }
    toHeartbeat(context, isWrite) {
        return {
            entity: context.entity,
            type: context.type,
            time: Date.now() / 1000,
            is_write: isWrite || undefined,
            project: context.project,
            language: context.language,
            category: context.category,
            plugin: constants_1.PLUGIN_ID,
        };
    }
    async trackNavigation(force = false) {
        this.currentContext = await this.deps.resolver.resolve();
        const now = Date.now();
        const sameEntity = this.currentContext.entity === this.lastNavigationEntity;
        const passiveDue = now - this.lastPassiveHeartbeatAt >= constants_1.PASSIVE_HEARTBEAT_SECONDS * 1000;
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
    async trackWriteActivity() {
        const now = Date.now();
        const throttleMs = Math.max(10, this.deps.getSettings().writeThrottleSeconds) * 1000;
        if (now - this.lastWriteHeartbeatAt < throttleMs) {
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
    async flushQueue(force = false) {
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
        }
        catch (error) {
            this.deps.logger.warn("Failed to flush heartbeats", error);
            this.deps.ui.update({
                flushInProgress: false,
                lastError: error instanceof Error ? error.message : "Falha ao enviar heartbeats",
            });
        }
        finally {
            this.flushing = false;
            this.deps.ui.update({ flushInProgress: false, queueSize: this.deps.queue.size });
        }
    }
    installEditorListeners() {
        const docs = [document];
        try {
            if (parent?.document && parent.document !== document) {
                docs.push(parent.document);
            }
        }
        catch {
            this.deps.logger.debug("Parent document is not accessible");
        }
        for (const doc of docs) {
            doc.addEventListener("input", (event) => {
                if (this.isEditableTarget(event.target)) {
                    void this.trackWriteActivity();
                }
            }, true);
            doc.addEventListener("paste", (event) => {
                if (this.isEditableTarget(event.target)) {
                    void this.trackWriteActivity();
                }
            }, true);
        }
    }
    installRouteListeners() {
        try {
            const onRouteChanged = logseq.App.onRouteChanged;
            onRouteChanged?.(() => {
                void this.trackNavigation(true);
            });
        }
        catch (error) {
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
        }
        catch (error) {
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
    installTimers() {
        if (this.flushTimer !== null) {
            window.clearInterval(this.flushTimer);
        }
        if (this.pollTimer !== null) {
            window.clearInterval(this.pollTimer);
        }
        this.flushTimer = window.setInterval(() => {
            void this.flushQueue();
        }, Math.max(10, this.deps.getSettings().heartbeatIntervalSeconds) * 1000);
        this.pollTimer = window.setInterval(() => {
            void this.trackNavigation(false);
        }, 5000);
    }
    isEditableTarget(target) {
        if (!target || typeof target.nodeType !== "number") {
            return false;
        }
        const element = target;
        if (typeof element.closest !== "function" || typeof element.matches !== "function") {
            return false;
        }
        if (element.closest(".cp__sidebar-main-content")) {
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
exports.ActivityTracker = ActivityTracker;
