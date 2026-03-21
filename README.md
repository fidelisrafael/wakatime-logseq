# WakaTime for Logseq

Logseq plugin that sends WakaTime heartbeats based on:

- page navigation
- editing activity in blocks and pages

## Setup

1. Install dependencies with `npm install`
2. Build the plugin with `npm run build`
3. In Logseq, load this directory as a local plugin
4. Open the plugin settings and enter your `WakaTime API Key`

## Notes

- The plugin resolves the current page through the Logseq API and falls back to route parsing when needed
- Write heartbeats are throttled to avoid noisy traffic
- If the WakaTime API is unavailable, heartbeats remain queued locally and are retried later
