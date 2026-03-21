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
    description: "Sua API key do WakaTime. Necessária para envio dos heartbeats.",
  },
  {
    key: "apiBaseUrl",
    type: "string",
    default: DEFAULT_SETTINGS.apiBaseUrl,
    title: "WakaTime API URL",
    description: "Endpoint de heartbeats do WakaTime.",
  },
  {
    key: "projectName",
    type: "string",
    default: DEFAULT_SETTINGS.projectName,
    title: "Nome do projeto",
    description: "Opcional. Se vazio, o nome do grafo do Logseq será usado.",
  },
  {
    key: "heartbeatIntervalSeconds",
    type: "number",
    default: DEFAULT_SETTINGS.heartbeatIntervalSeconds,
    title: "Intervalo de flush",
    description: "Intervalo em segundos para enviar os heartbeats acumulados.",
  },
  {
    key: "writeThrottleSeconds",
    type: "number",
    default: DEFAULT_SETTINGS.writeThrottleSeconds,
    title: "Throttle de escrita",
    description: "Tempo mínimo em segundos entre heartbeats de edição na mesma página.",
  },
  {
    key: "debug",
    type: "boolean",
    default: DEFAULT_SETTINGS.debug,
    title: "Debug",
    description: "Escreve logs no console do plugin.",
  },
];
