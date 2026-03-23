import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOG_PREFIX } from "../config/constants";
import type { PluginSettings } from "../types";
import { Logger } from "./logger";

const BASE_SETTINGS: PluginSettings = {
  apiKey: "",
  apiBaseHost: "",
  projectName: "",
  heartbeatIntervalSeconds: 30,
  writeThrottleSeconds: 120,
  installTimers: false,
  debug: false,
};

describe("Logger", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;
  let warnSpy: ReturnType<typeof vi.spyOn>;
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("does not log debug messages when debug mode is disabled", () => {
    const logger = new Logger(() => BASE_SETTINGS);

    logger.debug("Hidden message");

    expect(logSpy).not.toHaveBeenCalled();
  });

  it("logs debug messages when debug mode is enabled", () => {
    const logger = new Logger(() => ({
      ...BASE_SETTINGS,
      debug: true,
    }));

    logger.debug("Visible message", { value: 1 });

    expect(logSpy).toHaveBeenCalledWith(LOG_PREFIX, "Visible message", { value: 1 });
  });

  it("logs debug messages without payloads when debug mode is enabled", () => {
    const logger = new Logger(() => ({
      ...BASE_SETTINGS,
      debug: true,
    }));

    logger.debug("Visible message");

    expect(logSpy).toHaveBeenCalledWith(LOG_PREFIX, "Visible message");
  });

  it("logs warnings with and without payloads", () => {
    const logger = new Logger(() => BASE_SETTINGS);

    logger.warn("Warn only");
    logger.warn("Warn with payload", { value: 2 });

    expect(warnSpy).toHaveBeenNthCalledWith(1, LOG_PREFIX, "Warn only");
    expect(warnSpy).toHaveBeenNthCalledWith(2, LOG_PREFIX, "Warn with payload", { value: 2 });
  });

  it("logs errors with and without payloads", () => {
    const logger = new Logger(() => BASE_SETTINGS);

    logger.error("Error only");
    logger.error("Error with payload", new Error("boom"));

    expect(errorSpy).toHaveBeenNthCalledWith(1, LOG_PREFIX, "Error only");
    expect(errorSpy).toHaveBeenNthCalledWith(
      2,
      LOG_PREFIX,
      "Error with payload",
      expect.any(Error),
    );
  });
});
