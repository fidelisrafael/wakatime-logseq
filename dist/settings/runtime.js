"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSettings = getSettings;
exports.registerSettings = registerSettings;
const constants_1 = require("../config/constants");
function getSettings() {
    return {
        ...constants_1.DEFAULT_SETTINGS,
        ...(logseq.settings ?? {}),
    };
}
function registerSettings(onSettingsChanged) {
    logseq.useSettingsSchema(constants_1.SETTINGS_SCHEMA);
    logseq.onSettingsChanged(onSettingsChanged);
}
