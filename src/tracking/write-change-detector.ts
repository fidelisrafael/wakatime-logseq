import type { DatabaseChangeEvent } from "../types";

export class WriteChangeDetector {
  private static readonly ignoredOperations = new Set(["undo", "redo"]);

  shouldTrack(event: DatabaseChangeEvent): boolean {
    if (!Array.isArray(event.blocks) || event.blocks.length === 0) {
      return false;
    }

    const operation = String(event.txMeta?.outlinerOp ?? "").toLowerCase();
    if (WriteChangeDetector.ignoredOperations.has(operation)) {
      return false;
    }

    return true;
  }
}
