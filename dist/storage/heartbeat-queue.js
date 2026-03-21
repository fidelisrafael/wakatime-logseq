"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HeartbeatQueue = void 0;
const storage_1 = require("../utils/storage");
class HeartbeatQueue {
    constructor(storageKey, logger) {
        this.storageKey = storageKey;
        this.logger = logger;
        this.queue = [];
    }
    load() {
        const storage = (0, storage_1.safeLocalStorage)();
        if (!storage) {
            return this.queue;
        }
        try {
            const raw = storage.getItem(this.storageKey);
            this.queue = raw ? JSON.parse(raw) : [];
        }
        catch (error) {
            this.logger.warn("Failed to load queue", error);
            this.queue = [];
        }
        return this.queue;
    }
    persist() {
        const storage = (0, storage_1.safeLocalStorage)();
        if (!storage) {
            return;
        }
        try {
            storage.setItem(this.storageKey, JSON.stringify(this.queue.slice(-200)));
        }
        catch (error) {
            this.logger.warn("Failed to persist queue", error);
        }
    }
    enqueue(heartbeat) {
        this.queue.push(heartbeat);
        this.queue = this.queue.slice(-200);
        this.persist();
    }
    getItems() {
        return [...this.queue];
    }
    getBatch(size) {
        return this.queue.slice(0, size);
    }
    removeBatch(size) {
        this.queue = this.queue.slice(size);
        this.persist();
    }
    get size() {
        return this.queue.length;
    }
}
exports.HeartbeatQueue = HeartbeatQueue;
