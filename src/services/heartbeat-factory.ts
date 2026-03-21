import { PLUGIN_ID } from "../config/constants";
import type { PageContext, WakaTimeHeartbeat } from "../types";

export class HeartbeatFactory {
  create(context: PageContext, isWrite: boolean): WakaTimeHeartbeat {
    return {
      entity: context.entity,
      type: context.type,
      time: Date.now() / 1000,
      is_write: isWrite,
      project: context.project,
      language: context.language,
      category: isWrite ? "notes" : "browsing",
      plugin: PLUGIN_ID,
    };
  }
}
