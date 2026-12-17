# Roadmap

Lyrics Island already reads Spotify desktop playback through Windows media sessions. You can try Mini, Glance, the full player, Liquid Glass, and local lyric imports in the [Windows beta](README.md#download-for-windows).

These are proposed next steps, not release commitments. Check the [open issues](https://github.com/garvrao80/DynamicIslandWindows/issues) before starting a change.

## Start with one test

| Area | What to try | What to share |
| --- | --- | --- |
| [First launch](https://github.com/garvrao80/DynamicIslandWindows/issues/4) | Open either download on a clean Windows account. Play Spotify locally, quit, and reopen. | Windows version, build type, and whether playback appeared without setup. |
| Display scaling | Move the island between displays at 100%, 125%, or 150%. Dock in a corner and expand. | Scaling on each monitor and any clipped controls or position changes. |
| Keyboard access | Open Settings and navigate without the mouse. Repeat with reduced motion enabled. | The first control you cannot reach or identify. |
| Lyric timing | Pause, seek, change tracks quickly, then resume. | Which action broke sync and whether the next track recovered. |

[Report a finding](https://github.com/garvrao80/DynamicIslandWindows/issues/new/choose) with the app version and reproduction steps. Remove account details and credentials from screenshots.

## Proposed improvements

- **First launch:** explain the difference between local Spotify playback and Spotify Connect. Give a specific next step when Windows reports no playback position.
- **Distribution:** investigate code signing and a verified update path so users can replace older builds confidently.
- **Lyrics:** add regression tests for alternate artist names, missing timestamps, cached results, and provider outages. Use synthetic tracks and original sample lines.
- **Accessibility:** improve keyboard focus and accessible labels across the player and settings. Keep the active lyric legible at the smallest size.

See [Contributing](CONTRIBUTING.md) for local setup and testing guidance.
