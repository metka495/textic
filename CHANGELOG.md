# Changelog

All notable changes to this project will be documented in this file.

## [0.1.0] - 2026-04-06

### Added

- Electron desktop app for rewriting Chinese text with GLM
- Multiple rewrite candidates with best-result copy flow
- Built-in scene presets including technical reply, customer reply, announcement, and natural forum reply
- Reusable custom scene presets with preset prompt text
- Temporary append-context input for one-off request guidance
- Preserve-level control for keeping the original meaning closer or looser
- Term protection dictionary to keep selected terms unchanged
- Strong anti-AI-tone mode for more natural phrasing
- Diff view for comparing original and rewritten text
- History storage with refill and copy actions
- Global shortcut support and optional clipboard watcher
- Linux `.deb` packaging via Electron Builder

### Notes

- This is the first public preview release.
- A GLM API key is required for rewrite generation.
- Current packaging is focused on Linux.
