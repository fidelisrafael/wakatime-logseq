import { DEFAULT_SETTINGS, SETTINGS_SCHEMA } from "../config/constants";
import type { PluginSettings } from "../types";

export function getSettings(): PluginSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...(logseq.settings ?? {}),
  };
}

export function registerSettings(onSettingsChanged: () => void): void {
  logseq.useSettingsSchema(SETTINGS_SCHEMA);
  logseq.onSettingsChanged(onSettingsChanged);
}
