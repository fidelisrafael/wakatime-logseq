import { safeLocalStorage } from "../utils/storage";
import type { WakaTimeHeartbeat } from "../types";
import type { Logger } from "../utils/logger";

export class HeartbeatQueue {
  private queue: WakaTimeHeartbeat[] = [];

  constructor(
    private readonly storageKey: string,
    private readonly logger: Logger,
  ) {}

  load(): WakaTimeHeartbeat[] {
    const storage = safeLocalStorage();
    if (!storage) {
      return this.queue;
    }

    try {
      const raw = storage.getItem(this.storageKey);
      this.queue = raw ? (JSON.parse(raw) as WakaTimeHeartbeat[]) : [];
    } catch (error) {
      this.logger.warn("Failed to load queue", error);
      this.queue = [];
    }

    return this.queue;
  }

  persist(): void {
    const storage = safeLocalStorage();
    if (!storage) {
      return;
    }

    try {
      storage.setItem(this.storageKey, JSON.stringify(this.queue.slice(-200)));
    } catch (error) {
      this.logger.warn("Failed to persist queue", error);
    }
  }

  enqueue(heartbeat: WakaTimeHeartbeat): void {
    this.queue.push(heartbeat);
    this.queue = this.queue.slice(-200);
    this.persist();
  }

  getItems(): WakaTimeHeartbeat[] {
    return [...this.queue];
  }

  getBatch(size: number): WakaTimeHeartbeat[] {
    return this.queue.slice(0, size);
  }

  removeBatch(size: number): void {
    this.queue = this.queue.slice(size);
    this.persist();
  }

  get size(): number {
    return this.queue.length;
  }
}
