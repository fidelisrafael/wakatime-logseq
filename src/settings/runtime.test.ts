import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS, SETTINGS_SCHEMA } from "../config/constants";
import { getSettings, registerSettings } from "./runtime";

type LogseqSettingsMock = {
  settings?: Partial<(typeof DEFAULT_SETTINGS)> | null;
  useSettingsSchema: ReturnType<typeof vi.fn>;
  onSettingsChanged: ReturnType<typeof vi.fn>;
};

describe("settings runtime", () => {
  let logseqMock: LogseqSettingsMock;

  beforeEach(() => {
    logseqMock = {
      settings: null,
      useSettingsSchema: vi.fn(),
      onSettingsChanged: vi.fn(),
    };

    vi.stubGlobal("logseq", logseqMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns defaults when Logseq has no saved settings", () => {
    expect(getSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("merges saved settings on top of defaults", () => {
    logseqMock.settings = {
      apiKey: "api-key",
      projectName: "Graph Project",
      debug: true,
    };

    expect(getSettings()).toEqual({
      ...DEFAULT_SETTINGS,
      apiKey: "api-key",
      projectName: "Graph Project",
      debug: true,
    });
  });

  it("registers the schema and change listener with Logseq", () => {
    const onSettingsChanged = vi.fn();

    registerSettings(onSettingsChanged);

    expect(logseqMock.useSettingsSchema).toHaveBeenCalledWith(SETTINGS_SCHEMA);
    expect(logseqMock.onSettingsChanged).toHaveBeenCalledWith(onSettingsChanged);
  });
});
