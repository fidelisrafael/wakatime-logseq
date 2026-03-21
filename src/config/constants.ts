import type { PluginSettings, SettingsSchema } from "../types";

export const STORAGE_KEY = "wakatime-logseq.pending-heartbeats";
export const PLUGIN_ID = "wakatime-logseq/0.1.0";
export const PASSIVE_HEARTBEAT_SECONDS = 120;

export const DEFAULT_SETTINGS: PluginSettings = {
  apiKey: "",
  apiBaseUrl: "https://api.wakatime.com/api/v1/users/current/heartbeats.bulk",
  projectName: "",
  heartbeatIntervalSeconds: 30,
  writeThrottleSeconds: 120,
  debug: false,
};

export const SETTINGS_SCHEMA: SettingsSchema = [
  {
    key: "apiKey",
    type: "string",
    default: DEFAULT_SETTINGS.apiKey,
    title: "WakaTime API Key",
    description: "Your WakaTime API key. Required to send heartbeats.",
  },
  {
    key: "apiBaseUrl",
    type: "string",
    default: DEFAULT_SETTINGS.apiBaseUrl,
    title: "WakaTime API URL",
    description: "WakaTime heartbeats endpoint.",
  },
  {
    key: "projectName",
    type: "string",
    default: DEFAULT_SETTINGS.projectName,
    title: "Project Name",
    description: "Optional. When empty, the current Logseq graph name is used.",
  },
  {
    key: "heartbeatIntervalSeconds",
    type: "number",
    default: DEFAULT_SETTINGS.heartbeatIntervalSeconds,
    title: "Flush Interval",
    description: "How often queued heartbeats are sent, in seconds.",
  },
  {
    key: "writeThrottleSeconds",
    type: "number",
    default: DEFAULT_SETTINGS.writeThrottleSeconds,
    title: "Write Heartbeat Interval",
    description: "Minimum number of seconds between write heartbeats on the same page.",
  },
  {
    key: "debug",
    type: "boolean",
    default: DEFAULT_SETTINGS.debug,
    title: "Debug Logging",
    description: "Write diagnostic logs to the plugin console.",
  },
];
