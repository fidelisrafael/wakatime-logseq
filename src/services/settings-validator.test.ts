import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, SETTINGS_LABELS } from "../config/constants";
import { SettingsValidator } from "./settings-validator";

describe("SettingsValidator", () => {
  it("returns missing required settings", () => {
    const validator = new SettingsValidator();

    expect(
      validator.getMissingRequiredSettings({
        ...DEFAULT_SETTINGS,
      }),
    ).toEqual([SETTINGS_LABELS.apiKey]);
  });

  it("returns null when all required settings are configured", () => {
    const validator = new SettingsValidator();

    expect(
      validator.getErrorMessage({
        ...DEFAULT_SETTINGS,
        apiKey: "test-key",
      }),
    ).toBeNull();
  });

  it("builds a readable validation message", () => {
    const validator = new SettingsValidator();

    expect(
      validator.getErrorMessage({
        ...DEFAULT_SETTINGS,
        apiKey: "",
        apiBaseHost: "",
      }),
    ).toBe(`Missing required settings: ${SETTINGS_LABELS.apiKey}, ${SETTINGS_LABELS.apiBaseHost}`);
  });
});
