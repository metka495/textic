# Textic

Textic is a local-first Electron desktop app for rewriting Chinese text with reusable scene presets, term protection, and lower-AI-tone output controls.

![Textic screenshot](./textic.png)

## Why Textic

Textic is built for short-form Chinese writing workflows where you want faster, cleaner output without losing your original intent. It works well for forum replies, technical responses, announcements, customer-facing text, and other repeatable writing scenarios.

## Features

- Generate multiple rewrite candidates for the same input
- Switch between built-in scenes such as general, technical reply, customer reply, announcement, and natural forum reply
- Create reusable custom scene presets with your own preset prompt text
- Add one-off context per request without changing your saved presets
- Control how strongly the original meaning is preserved
- Protect product names, technical terms, and other fixed vocabulary
- Enable a stronger anti-AI-tone mode for more natural output
- Compare changes with a built-in diff view
- Save history and quickly reuse previous source text
- Wake the app with a global shortcut and optionally import clipboard content

## Quick Start

### Requirements

- Node.js 18+
- A GLM API key from BigModel
- Linux desktop environment for the packaged `.deb` build

### Install dependencies

```bash
npm install
```

### Run the app

```bash
npm start
```

### Build a Linux package

```bash
npm run pack:linux
```

## Configuration

Open **Settings** in the app and configure:

- **GLM API Key**
- **Model name**
- **Speed mode** (`fast`, `balanced`, `quality`)
- **Scene presets** for reusable writing contexts
- **Temporary append context** for one-off instructions
- **Term protection dictionary**
- **Output safety checks**
- **Strong anti-AI-tone mode**
- **Global shortcut / clipboard behavior / history limit**

## Privacy and data flow

Textic stores settings and history locally on your machine, but rewrite requests are sent to the configured GLM API endpoint for generation. It is local-first in the sense that your app state is local, not that model inference is fully offline.

## Project status

This is an early public release (`v0.1.0`). The current packaging flow is focused on Linux `.deb` output.

## Roadmap

- Editing existing custom scene presets in the UI
- Better candidate ranking for natural tone
- More packaging targets beyond Linux `.deb`
- Import/export for scene presets

## Development

The app is built with Electron and plain JavaScript.

Core areas:

- `src/main` – Electron main process and IPC
- `src/renderer` – renderer UI
- `src/local-ai` – prompt building, model calls, and post-processing

## Feedback

Issues and feature requests:

- https://github.com/metka495/textic/issues

## License

MIT
