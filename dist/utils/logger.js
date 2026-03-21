"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Logger = void 0;
class Logger {
    constructor(getSettings) {
        this.getSettings = getSettings;
    }
    debug(message, payload) {
        if (!this.getSettings().debug) {
            return;
        }
        if (payload === undefined) {
            console.log("[wakatime-logseq]", message);
            return;
        }
        console.log("[wakatime-logseq]", message, payload);
    }
    warn(message, payload) {
        if (payload === undefined) {
            console.warn("[wakatime-logseq]", message);
            return;
        }
        console.warn("[wakatime-logseq]", message, payload);
    }
    error(message, payload) {
        if (payload === undefined) {
            console.error("[wakatime-logseq]", message);
            return;
        }
        console.error("[wakatime-logseq]", message, payload);
    }
}
exports.Logger = Logger;
