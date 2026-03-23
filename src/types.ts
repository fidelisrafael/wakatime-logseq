import type { SettingSchemaDesc } from "@logseq/libs/dist/LSPlugin.user";

export type WakaTimeHeartbeat = {
  entity: string;
  type: "file" | "app";
  time: number;
  is_write?: boolean;
  project?: string;
  language?: string;
  category?: string;
  plugin?: string;
};

export type PageContext = {
  entity: string;
  type: "file" | "app";
  pageName: string;
  project?: string;
  language?: string;
};

export type LogseqPageLike = {
  id?: number;
  name?: string;
  originalName?: string;
  "original-name"?: string;
  file?: {
    path?: string;
  };
  path?: string;
};

export type PluginSettings = {
  apiKey: string;
  apiBaseHost: string;
  projectName: string;
  heartbeatIntervalSeconds: number;
  writeThrottleSeconds: number;
  installTimers: boolean;
  debug: boolean;
};

export type GraphLike = {
  name?: string;
};

export type UiState = {
  pageName: string;
  entity: string;
  queueSize: number;
  apiKeyConfigured: boolean;
  lastHeartbeatAt: number | null;
  lastFlushAt: number | null;
  lastError: string | null;
  flushInProgress: boolean;
  visible: boolean;
};

export type SettingsSchema = SettingSchemaDesc[];

export type DatabaseChangeEvent = {
  blocks: Array<{ uuid?: string; page?: { id?: number } }>;
  txData: Array<unknown>;
  txMeta?: { outlinerOp?: string; [key: string]: unknown };
};
