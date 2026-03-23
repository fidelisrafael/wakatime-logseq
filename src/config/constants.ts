import type { PluginSettings, SettingsSchema } from "../types";

export const PLUGIN_SLUG = "wakatime-logseq";
export const PLUGIN_NAME = "WakaTime for Logseq";
export const LOG_PREFIX = "[wakatime-logseq]";
export const STORAGE_KEY = "wakatime-logseq.pending-heartbeats";
export const PLUGIN_ID = "wakatime-logseq/0.1.0";
export const PASSIVE_HEARTBEAT_SECONDS = 120;
export const HEARTBEAT_QUEUE_MAX_SIZE = 200;
export const WAKATIME_REQUEST_TIMEOUT_MS = 15000;
export const ROOT_ELEMENT_ID = "wakatime-logseq-root";
export const TOOLBAR_ITEM_KEY = "wakatime-logseq-toolbar";
export const TOOLBAR_CLASS_NAME = "wakatime-logseq-toolbar";
export const TOOLBAR_BUTTON_LABEL = "W";
export const WAKATIME_BULK_HEARTBEATS_PATH = "/api/v1/users/current/heartbeats.bulk";

export const SETTINGS_LABELS = {
  apiKey: "WakaTime API Key",
  apiBaseHost: "WakaTime API Host",
} as const;

export const DEFAULT_SETTINGS: PluginSettings = {
  apiKey: "",
  apiBaseHost: "https://api.wakatime.com",
  projectName: "",
  heartbeatIntervalSeconds: 30,
  writeThrottleSeconds: 60,
  installTimers: false,
  debug: false,
};

export const SETTINGS_SCHEMA: SettingsSchema = [
  {
    key: "apiKey",
    type: "string",
    default: DEFAULT_SETTINGS.apiKey,
    title: SETTINGS_LABELS.apiKey,
    description: "Your WakaTime API key. Required to send heartbeats.",
  },
  {
    key: "apiBaseHost",
    type: "string",
    default: DEFAULT_SETTINGS.apiBaseHost,
    title: SETTINGS_LABELS.apiBaseHost,
    description:
      "Base host for the WakaTime API. You can point this to a self-hosted WakaTime instance.",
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
    key: "installTimers",
    type: "boolean",
    default: DEFAULT_SETTINGS.installTimers,
    title: "Install Timers",
    description: "Whether or not to install periodic timers for tracking even when the user is not actively editing or browsing.",
  },
  {
    key: "debug",
    type: "boolean",
    default: DEFAULT_SETTINGS.debug,
    title: "Debug Logging",
    description: "Write diagnostic logs to the plugin console.",
  }
];
