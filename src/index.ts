import "@logseq/libs";

import { STORAGE_KEY } from "./config/constants";
import { WakaTimeClient } from "./http/wakatime-client";
import { HeartbeatFactory } from "./services/heartbeat-factory";
import { registerSettings, getSettings } from "./settings/runtime";
import { HeartbeatQueue } from "./storage/heartbeat-queue";
import { ActivityTracker } from "./tracking/activity-tracker";
import { PageContextResolver } from "./tracking/page-context-resolver";
import { WriteChangeDetector } from "./tracking/write-change-detector";
import { PluginUI } from "./ui/plugin-ui";
import { Logger } from "./utils/logger";

function registerUi(tracker: ActivityTracker, ui: PluginUI): void {
  ui.init();

  logseq.provideStyle(`
    .wakatime-logseq-toolbar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--ls-primary-text-color);
      font-size: 18px;
      padding: 0 6px;
    }
  `);

  logseq.provideModel({
    toggleWakaTimePanel() {
      tracker.togglePanel();
    },
    openWakaTimeSettings() {
      tracker.openSettings();
    },
  });

  logseq.App.registerUIItem("toolbar", {
    key: "wakatime-logseq-toolbar",
    template:
      '<a class="button wakatime-logseq-toolbar" data-on-click="toggleWakaTimePanel" title="WakaTime status">W</a>',
  });

  logseq.App.registerUIItem("pagebar", {
    key: "wakatime-logseq-settings",
    template:
      '<a class="button wakatime-logseq-toolbar" data-on-click="openWakaTimeSettings" title="WakaTime settings">WK</a>',
  });
}

async function main(): Promise<void> {
  const logger = new Logger(getSettings);
  const queue = new HeartbeatQueue(STORAGE_KEY, logger);
  const ui = new PluginUI(getSettings);
  const resolver = new PageContextResolver(() => getSettings().projectName);
  const client = new WakaTimeClient();
  const heartbeatFactory = new HeartbeatFactory();
  const writeChangeDetector = new WriteChangeDetector();
  const tracker = new ActivityTracker({
    getSettings,
    queue,
    resolver,
    client,
    ui,
    logger,
    heartbeatFactory,
    writeChangeDetector,
  });
  ui.setHandlers({
    onFlush: () => {
      tracker.flushNow();
    },
    onOpenSettings: () => {
      tracker.openSettings();
    },
  });

  registerSettings(() => {
    tracker.handleSettingsChanged();
  });
  registerUi(tracker, ui);
  tracker.initialize();
  await tracker.syncInitialState();

  console.log("[wakatime-logseq] plugin loaded");
}

logseq.ready(main).catch((error) => {
  console.error("[wakatime-logseq] failed to initialize", error);
});
