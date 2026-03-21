"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SETTINGS_SCHEMA = exports.DEFAULT_SETTINGS = exports.PASSIVE_HEARTBEAT_SECONDS = exports.PLUGIN_ID = exports.STORAGE_KEY = void 0;
exports.STORAGE_KEY = "wakatime-logseq.pending-heartbeats";
exports.PLUGIN_ID = "wakatime-logseq/0.1.0";
exports.PASSIVE_HEARTBEAT_SECONDS = 120;
exports.DEFAULT_SETTINGS = {
    apiKey: "",
    apiBaseUrl: "https://api.wakatime.com/api/v1/users/current/heartbeats.bulk",
    projectName: "",
    heartbeatIntervalSeconds: 30,
    writeThrottleSeconds: 120,
    debug: false,
};
exports.SETTINGS_SCHEMA = [
    {
        key: "apiKey",
        type: "string",
        default: exports.DEFAULT_SETTINGS.apiKey,
        title: "WakaTime API Key",
        description: "Sua API key do WakaTime. Necessária para envio dos heartbeats.",
    },
    {
        key: "apiBaseUrl",
        type: "string",
        default: exports.DEFAULT_SETTINGS.apiBaseUrl,
        title: "WakaTime API URL",
        description: "Endpoint de heartbeats do WakaTime.",
    },
    {
        key: "projectName",
        type: "string",
        default: exports.DEFAULT_SETTINGS.projectName,
        title: "Nome do projeto",
        description: "Opcional. Se vazio, o nome do grafo do Logseq será usado.",
    },
    {
        key: "heartbeatIntervalSeconds",
        type: "number",
        default: exports.DEFAULT_SETTINGS.heartbeatIntervalSeconds,
        title: "Intervalo de flush",
        description: "Intervalo em segundos para enviar os heartbeats acumulados.",
    },
    {
        key: "writeThrottleSeconds",
        type: "number",
        default: exports.DEFAULT_SETTINGS.writeThrottleSeconds,
        title: "Throttle de escrita",
        description: "Tempo mínimo em segundos entre heartbeats de edição na mesma página.",
    },
    {
        key: "debug",
        type: "boolean",
        default: exports.DEFAULT_SETTINGS.debug,
        title: "Debug",
        description: "Escreve logs no console do plugin.",
    },
];
