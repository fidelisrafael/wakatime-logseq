"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeHtml = escapeHtml;
exports.formatTimestamp = formatTimestamp;
exports.normalizePageName = normalizePageName;
function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function formatTimestamp(timestamp) {
    if (!timestamp) {
        return "Ainda nao";
    }
    return new Date(timestamp).toLocaleString();
}
function normalizePageName(input) {
    return input.trim().replace(/\s+/g, " ");
}
