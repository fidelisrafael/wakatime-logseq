import { describe, expect, it } from "vitest";

import { WriteChangeDetector } from "./write-change-detector";

describe("WriteChangeDetector", () => {
  it("tracks events with changed blocks", () => {
    const detector = new WriteChangeDetector();

    expect(
      detector.shouldTrack({
        blocks: [{ uuid: "1" }],
        txData: [],
        txMeta: { outlinerOp: "saveBlock" },
      }),
    ).toBe(true);
  });

  it("ignores events without blocks", () => {
    const detector = new WriteChangeDetector();

    expect(
      detector.shouldTrack({
        blocks: [],
        txData: [],
      }),
    ).toBe(false);
  });

  it("ignores undo and redo operations", () => {
    const detector = new WriteChangeDetector();

    expect(
      detector.shouldTrack({
        blocks: [{ uuid: "1" }],
        txData: [],
        txMeta: { outlinerOp: "undo" },
      }),
    ).toBe(false);

    expect(
      detector.shouldTrack({
        blocks: [{ uuid: "1" }],
        txData: [],
        txMeta: { outlinerOp: "redo" },
      }),
    ).toBe(false);
  });

  it("normalizes missing operations to an empty string", () => {
    const detector = new WriteChangeDetector();

    expect(
      detector.shouldTrack({
        blocks: [{ uuid: "1" }],
        txData: [],
      }),
    ).toBe(true);
  });
});
