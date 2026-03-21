import type { PluginSettings } from "../types";

export class SettingsValidator {
  getMissingRequiredSettings(settings: PluginSettings): string[] {
    const missing: string[] = [];

    if (!settings.apiKey.trim()) {
      missing.push("WakaTime API Key");
    }

    if (!settings.apiBaseUrl.trim()) {
      missing.push("WakaTime API URL");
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
