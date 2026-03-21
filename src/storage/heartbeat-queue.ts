import { HEARTBEAT_QUEUE_MAX_SIZE } from "../config/constants";
import type { WakaTimeHeartbeat } from "../types";
import type { Logger } from "../utils/logger";
import { safeLocalStorage } from "../utils/storage";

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
      const parsed = raw ? (JSON.parse(raw) as WakaTimeHeartbeat[]) : [];
      this.queue = parsed.slice(-HEARTBEAT_QUEUE_MAX_SIZE);

      if (parsed.length > HEARTBEAT_QUEUE_MAX_SIZE) {
        this.logger.warn(
          `Loaded ${parsed.length - HEARTBEAT_QUEUE_MAX_SIZE} excess heartbeats from storage and discarded the oldest entries`,
        );
      }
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
      storage.setItem(this.storageKey, JSON.stringify(this.queue));
    } catch (error) {
      this.logger.warn("Failed to persist queue", error);
    }
  }

  enqueue(heartbeat: WakaTimeHeartbeat): number {
    this.queue.push(heartbeat);

    const droppedCount = Math.max(0, this.queue.length - HEARTBEAT_QUEUE_MAX_SIZE);
    if (droppedCount > 0) {
      this.queue = this.queue.slice(-HEARTBEAT_QUEUE_MAX_SIZE);
      this.logger.warn(
        `Queue capacity reached; dropped ${droppedCount} oldest heartbeat${droppedCount === 1 ? "" : "s"}`,
      );
    }

    this.persist();
    return droppedCount;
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
