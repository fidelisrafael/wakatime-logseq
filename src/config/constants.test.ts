import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, SETTINGS_LABELS, SETTINGS_SCHEMA } from "./constants";

describe("settings schema", () => {
  it("matches the current settings schema snapshot", () => {
    expect(SETTINGS_SCHEMA).toMatchInlineSnapshot(`
      [
        {
          "default": "",
          "description": "Your WakaTime API key. Required to send heartbeats.",
          "key": "apiKey",
          "title": "WakaTime API Key",
          "type": "string",
        },
        {
          "default": "https://api.wakatime.com",
          "description": "Base host for the WakaTime API. You can point this to a self-hosted WakaTime instance.",
          "key": "apiBaseHost",
          "title": "WakaTime API Host",
          "type": "string",
        },
        {
          "default": "",
          "description": "Optional. When empty, the current Logseq graph name is used.",
          "key": "projectName",
          "title": "Project Name",
          "type": "string",
        },
        {
          "default": 30,
          "description": "How often queued heartbeats are sent, in seconds.",
          "key": "heartbeatIntervalSeconds",
          "title": "Flush Interval",
          "type": "number",
        },
        {
          "default": 60,
          "description": "Minimum number of seconds between write heartbeats on the same page.",
          "key": "writeThrottleSeconds",
          "title": "Write Heartbeat Interval",
          "type": "number",
        },
        {
          "default": false,
          "description": "Whether or not to install periodic timers for tracking even when the user is not actively editing or browsing.",
          "key": "installTimers",
          "title": "Install Timers",
          "type": "boolean",
        },
        {
          "default": false,
          "description": "Write diagnostic logs to the plugin console.",
          "key": "debug",
          "title": "Debug Logging",
          "type": "boolean",
        },
      ]
    `);
  });

  it("defines all supported plugin setting keys", () => {
    expect(SETTINGS_SCHEMA.map((setting) => setting.key)).toEqual([
      "apiKey",
      "apiBaseHost",
      "projectName",
      "heartbeatIntervalSeconds",
      "writeThrottleSeconds",
      "installTimers",
      "debug"
    ]);
  });

  it("keeps schema defaults aligned with runtime defaults", () => {
    const schemaDefaults = Object.fromEntries(
      SETTINGS_SCHEMA.map((setting) => [setting.key, setting.default]),
    );

    expect(schemaDefaults).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps required setting labels aligned with schema titles", () => {
    expect(
      SETTINGS_SCHEMA.filter((setting) =>
        setting.key === "apiKey" || setting.key === "apiBaseHost",
      ).map((setting) => setting.title),
    ).toEqual([SETTINGS_LABELS.apiKey, SETTINGS_LABELS.apiBaseHost]);
  });
});
