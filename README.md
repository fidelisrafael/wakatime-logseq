# WakaTime for Logseq

[![CI](https://github.com/fidelisrafael/wakatime-logseq/actions/workflows/ci.yml/badge.svg)](https://github.com/fidelisrafael/wakatime-logseq/actions/workflows/ci.yml)
[![Coverage](docs/badges/coverage.svg)](docs/badges/coverage.svg)
[![Tests](docs/badges/tests.svg)](docs/badges/tests.svg)
[![License](https://img.shields.io/github/license/fidelisrafael/wakatime-logseq)](https://github.com/fidelisrafael/wakatime-logseq/blob/main/LICENSE)

WakaTime for Logseq is a plugin that sends WakaTime heartbeats while you browse and edit notes inside Logseq.

It tracks:
- page navigation and workspace browsing
- note editing activity in blocks and pages
- queued heartbeats when the WakaTime API is temporarily unavailable

The goal is simple: make Logseq show up in WakaTime with entities and categories that are readable and useful. It helps you understand how much time you spend actively editing notes versus simply browsing your graph.

![Wakatime categories](docs/screenshots/wakatime-categories.png)

## Why use it

- Track Logseq as part of your daily coding and writing activity in WakaTime
- Distinguish passive browsing from real note editing
- See how much time you spend editing notes versus navigating through Logseq
- Use human-friendly entities such as `Pages/My Project Notes` and `Journals/2026_03_21`
- Keep heartbeats in a local queue when the network or API is unavailable
- Inspect plugin state from an in-app status panel

## Features

- `browsing` heartbeats for page and workspace navigation
- `notes` heartbeats for editing activity
- native Logseq settings integration
- startup validation for required settings
- toolbar status entry with a draggable stats panel
- local queue with retry support
- debug logging for development and troubleshooting

## Screenshots


![Stats panel](docs/screenshots/panel.png)


## Installation

### Use as a local plugin

1. Install dependencies:

```bash
npm install
```

2. Build the plugin:

```bash
npm run build
```

3. Open Logseq and enable developer mode if needed.
4. Go to `Plugins` -> `Load unpacked plugin`.
5. Select the folder where you cloned this repository:

```text
<path-to-your-cloned-repository>
```

6. Open the plugin settings and configure your WakaTime API key.

## Configuration

The plugin uses the native Logseq settings UI.

### Required settings

| Setting | Description |
| --- | --- |
| `WakaTime API Key` | Your WakaTime API key used to authenticate heartbeat requests |
| `WakaTime API Host` | The base host used by the plugin. The plugin always appends the fixed bulk heartbeats endpoint and can also point to a self-hosted WakaTime-compatible server |

### Optional settings

| Setting | Description | Default |
| --- | --- | --- |
| `Project Name` | Overrides the Logseq graph name sent to WakaTime | Empty |
| `Flush Interval` | How often queued heartbeats are sent | `30` seconds |
| `Write Heartbeat Interval` | Minimum interval between write heartbeats on the same page | `60` seconds |
| `Install Timers` | Enable this to send periodic heartbeats to Wakatime when the editor is in an idle state (user is not editing or browsing) | `false` |
| `Debug Logging` | Enables diagnostic logging in the plugin console | `false` |

## How it works

### Activity categories

- `browsing`: emitted when you navigate across pages or workspace views
- `notes`: emitted when you edit blocks or pages

This lets WakaTime reflect two different kinds of Logseq activity: time spent editing content and time spent navigating or exploring your knowledge graph.

### Entities

The plugin tries to generate readable WakaTime entities:

- `Pages/My Page`
- `Journals/2026_03_21`
- `Workspace/Graph`
- `Workspace/All Pages`

### Queue and retries

If the WakaTime API request fails:
- heartbeats remain in a local queue
- the plugin retries on the next flush cycle
- the panel shows the latest error and queue size

## Status panel

The toolbar button opens a draggable panel with:
- current page
- current WakaTime entity
- pending queue size
- last heartbeat timestamp
- last successful flush timestamp
- latest error state

The panel also provides direct access to:
- force a flush
- open plugin settings

## Development

### Scripts

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks the project, bundles the plugin, and prepares the `dist` assets |
| `npm run dev` | Rebuilds in watch mode for local development |
| `npm run lint` | Runs ESLint across the project |
| `npm run typecheck` | Runs TypeScript without emitting files |
| `npm test` | Runs the unit test suite |
| `npm run test:coverage` | Runs the tests and generates a coverage report |

### Local development flow

1. Run `npm install`
2. Run `npm run build`
3. Load the plugin in Logseq as an unpacked plugin
4. After code changes, rebuild and reload the plugin in Logseq

### Linting

The project uses ESLint with:
- TypeScript rules
- `lint-staged`
- `husky` pre-commit enforcement

If you use VS Code, auto-fix on save is configured in `.vscode/settings.json`.

## Testing

Current test coverage includes:
- settings schema and runtime
- settings validation
- heartbeat payload creation
- WakaTime HTTP client
- queue persistence behavior
- page context resolution
- logger and local storage helpers
- startup validation behavior in the activity tracker
- tracker cleanup, shutdown, route changes, write tracking, and flush failure handling

Generate a coverage report with:

```bash
npm run test:coverage
```

The HTML report is generated under `coverage/`. A local SVG badge is also written to `docs/badges/coverage.svg`, and the GitHub Actions coverage workflow uploads the report as a build artifact.

## Troubleshooting

### The plugin shows a warning on startup

That means required settings are still missing. Open the plugin settings and configure at least:
- `WakaTime API Key`
- `WakaTime API Host`

### Heartbeats are not being sent

Check:
- the API key is valid
- the API host is correct
- the queue size in the panel
- Logseq plugin console logs when `Debug Logging` is enabled

### The WakaTime API is unavailable

The plugin keeps heartbeats in the queue and retries later. You can also use the panel action to force a flush.

## Project structure

```text
src/
  config/      constants and settings schema
  http/        WakaTime API client
  services/    heartbeat and validation services
  settings/    Logseq settings runtime integration
  storage/     local queue persistence
  tracking/    navigation and editing tracking
  ui/          plugin panel UI
  utils/       shared helpers
```
