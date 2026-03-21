"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.safeLocalStorage = safeLocalStorage;
function safeLocalStorage() {
    try {
        return window.localStorage;
    }
    catch {
        return null;
    }
}
