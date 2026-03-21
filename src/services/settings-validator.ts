import { SETTINGS_LABELS } from "../config/constants";
import type { PluginSettings } from "../types";

export class SettingsValidator {
  getMissingRequiredSettings(settings: PluginSettings): string[] {
    const missing: string[] = [];

    if (!settings.apiKey.trim()) {
      missing.push(SETTINGS_LABELS.apiKey);
    }

    if (!settings.apiBaseHost.trim()) {
      missing.push(SETTINGS_LABELS.apiBaseHost);
    }

    return missing;
  }

  getErrorMessage(settings: PluginSettings): string | null {
    const missing = this.getMissingRequiredSettings(settings);
    if (missing.length === 0) {
      return null;
    }

    return `Missing required settings: ${missing.join(", ")}`;
  }
}
