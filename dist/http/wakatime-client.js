"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WakaTimeClient = void 0;
class WakaTimeClient {
    async sendHeartbeats(apiBaseUrl, apiKey, heartbeats) {
        const response = await fetch(apiBaseUrl, {
            method: "POST",
            headers: {
                Authorization: `Basic ${btoa(`${apiKey.trim()}:`)}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify(heartbeats),
        });
        if (!response.ok) {
            throw new Error(`WakaTime returned ${response.status}`);
        }
    }
}
exports.WakaTimeClient = WakaTimeClient;
