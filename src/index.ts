import "@logseq/libs";

import { STORAGE_KEY } from "./config/constants";
import { WakaTimeClient } from "./http/wakatime-client";
import { HeartbeatFactory } from "./services/heartbeat-factory";
import { SettingsValidator } from "./services/settings-validator";
import { registerSettings, getSettings } from "./settings/runtime";
import { HeartbeatQueue } from "./storage/heartbeat-queue";
import { ActivityTracker } from "./tracking/activity-tracker";
import { PageContextResolver } from "./tracking/page-context-resolver";
import { WriteChangeDetector } from "./tracking/write-change-detector";
import { PluginUI } from "./ui/plugin-ui";
import { Logger } from "./utils/logger";

function registerUi(tracker: ActivityTracker, ui: PluginUI, logger: Logger): void {
  ui.init();
  logger.debug("Registering toolbar UI item");

  logseq.provideStyle(`
    .wakatime-logseq-toolbar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--ls-primary-text-color);
      font-size: 18px;
      padding: 0 6px;
      cursor: pointer;
      border: 0;
      background: transparent;
    }
  `);

  logseq.provideModel({
    toggleWakaTimePanel() {
      logger.debug("Toolbar icon clicked", {
        mainUIVisible: logseq.isMainUIVisible,
      });
      tracker.togglePanel();
    },
  });

  logseq.App.registerUIItem("toolbar", {
    key: "wakatime-logseq-toolbar",
    template:
      '<button type="button" class="button wakatime-logseq-toolbar" data-on-click="toggleWakaTimePanel" title="WakaTime status" aria-label="WakaTime status">W</button>',
  });
}

async function main(): Promise<void> {
  const logger = new Logger(getSettings);
  const queue = new HeartbeatQueue(STORAGE_KEY, logger);
  const ui = new PluginUI(getSettings, logger);
  const resolver = new PageContextResolver(() => getSettings().projectName);
  const client = new WakaTimeClient();
  const heartbeatFactory = new HeartbeatFactory();
  const settingsValidator = new SettingsValidator();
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
    settingsValidator,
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
  registerUi(tracker, ui, logger);
  tracker.initialize();
  await tracker.syncInitialState();

  console.log("[wakatime-logseq] plugin loaded");
}

logseq.ready(main).catch((error) => {
  console.error("[wakatime-logseq] failed to initialize", error);
});
