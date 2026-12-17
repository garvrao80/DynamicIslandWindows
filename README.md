# Lyrics Island for Windows

Lyrics Island is a lightweight, floating music controller for Windows. It puts the currently playing Spotify track, synced lyrics, and playback controls in a compact Dynamic-Island-style pill.

This is an open-source Electron app inspired by the macOS LyricsNotch concept and rebuilt with Windows-friendly primitives.

**Windows x64 · [v0.1.1-beta.6](https://github.com/garvrao80/DynamicIslandWindows/releases/tag/v0.1.1-beta.6)** — [Download installer](https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.1.1-beta.6/LyricsIsland-Setup-0.1.1-beta.6-x64.exe) · [Download portable](https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.1.1-beta.6/LyricsIsland-Portable-0.1.1-beta.6-x64.exe)

Quit any older copy from the tray, open the download, then play a song in Spotify on this PC. Neither build needs Node.js, a terminal, or a Spotify developer account for local playback. These beta builds are unsigned.

[Contribute](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Report a bug](https://github.com/garvrao80/DynamicIslandWindows/issues/new/choose)

## Features

- Always-on-top floating pill with compact and expanded views
- Spotify playback controls: play, pause, previous, next, and seek
- Synced lyrics from [LRCLIB](https://lrclib.net/)
- If Spotify on this PC omits the cover, the island looks up the artist, track and album in Apple's iTunes catalog. A matching cover appears in both views; no Spotify token is sent to Apple.
- Spotify OAuth 2.0 Authorization Code with PKCE
- Demo mode for trying the interface without Spotify
- Draggable compact and expanded layouts
- Both views stop at the usable screen edge while you drag, even with snapping turned off. Move the pointer onto another monitor to carry the whole island across.
- Tray menu, single-instance protection, and optional launch at login
- Adjustable lyric timing offset and island opacity
- Optional Liquid Glass theme for both views, with a translucent tint and brighter edges. The original theme is still the default.
- Windows portable and installer builds

### Smoother transitions on `main`

Hovering reveals the song title and current lyric without moving the playback buttons. Double-click even partway through the hover animation and the full player opens from the pill’s current position. Click **×** to bring the artwork and controls back together in the pill, even when it’s docked in a corner.

These animation fixes are in the [source build](#run-from-source), not the beta.6 downloads.

### New in beta.6

- **Mini** shows the cover and playback buttons. Hover briefly for **Glance**, which adds the title and current lyric. Move away to shrink the pill again.
- Double-click the cover or text to open the **full player** at your saved size. Use **Settings → Compact display** to choose **Adaptive** (default), **Always show lyrics** (the previous layout), or **Controls only**.
- Turn on **Settings → Liquid glass → Save** for album colors, a subtle pointer highlight, and a single glass playback bar. Opacity changes the glass without fading the lyrics. This theme respects Windows reduced motion and falls back to a translucent background without WebGL. It never captures your desktop.

**Other highlights:**

- **Show/hide without switching apps:** in expanded Settings, choose a global shortcut and click Save. Off by default. If another app owns the combination, select a different one. The tray can always bring the island back.
- **Bring your own synced lyrics:** while a track plays, open Settings → **Import .lrc for song** and choose a UTF-8 timestamped LRC. The island keeps a local copy for that track and playback source, including after restart. Scrolling, click-to-seek and timing corrections work as with online lyrics. Choose **Use automatic lyrics** to remove the copy and return to LRCLIB.
- **Monitor placement:** enable **Snap to edges**, then release the island within 36 Windows display units of an edge or corner. Both views form curved shoulders where they meet the screen, scaled to fit the compact pill or expanded island. Artwork and controls stay inside the outline. Pull the island away to restore its floating shape. A brief light marks the landing; Windows reduced motion skips the animations. Use the tray’s **Move to monitor** menu to return to a display’s remembered spot.

To check a source build, run `npm test` for the lyrics and placement tests and `npm run test:desktop` for a Windows Electron smoke test. The desktop test uses sample tracks and a temporary profile; it does not seek or skip your music.

## Requirements

On Windows 10 (1809+) or Windows 11, start Spotify desktop and play a track on this PC. Fresh profiles use Windows media sessions automatically. Existing users can double-click the pill, select **Settings → Spotify on this PC → Save**. This source reads local metadata, artwork when available, and playback position without a Client ID. Controls depend on what the desktop session supports. Lyrics still use LRCLIB. For Spotify Connect playback on another device, select **Spotify Web API** and use the connection instructions below.

- Windows 10 or Windows 11
- Node.js 24.12 or newer and Git only if running from source
- A Spotify account; Spotify Premium is required for Web API playback control
- A Spotify Developer application only for the optional Spotify Web API source

## Installation

### Download a Windows build

1. Open the [beta release](https://github.com/garvrao80/DynamicIslandWindows/releases/tag/v0.1.1-beta.6).
2. Download **LyricsIsland-Setup-0.1.1-beta.6-x64.exe** to install, or **LyricsIsland-Portable-0.1.1-beta.6-x64.exe** to run without installation. Neither needs Node.js or a terminal.
3. Quit any older Lyrics Island instance from its tray menu, then launch the downloaded app. The installer creates Windows shortcuts.
4. Play a song in the Spotify desktop app. Double-click the pill to browse lyrics. If upgrading from the previous beta, choose **Settings → Spotify on this PC → Save** to use local playback.

The beta builds are unsigned and Windows may show a reputation warning. Synced lyrics come from LRCLIB and are not available for every song. Report problems through the issue template, including the version and launch method.

### Run from source

1. Install [Node.js 24.12 or newer](https://nodejs.org/).
2. Open **PowerShell** and run:

   ```powershell
   git clone https://github.com/garvrao80/DynamicIslandWindows.git
   cd DynamicIslandWindows
   npm ci
   npm start
   ```

3. Lyrics Island will appear in the Windows system tray. Use the tray menu to show or hide it.

To start it again later, open PowerShell in the project folder and run:

```powershell
npm start
```

### Create a portable Windows app

From the project folder, run:

```powershell
npm install
npm run pack
```

Then launch:

```text
release/Lyrics Island-win32-x64/Lyrics Island.exe
```

This creates an unpacked portable app and does not require running `npm start` afterward. The optional installer and portable artifacts can be created with `npm run dist`.

## Quick start

If the repository is already downloaded, run:

```powershell
npm install
npm start
```

To try the interface without connecting Spotify, select **Demo** in Settings and save.

## Connect Spotify (optional)

For playback on another device, configure the optional Spotify Web API source.

1. Open the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), sign in, and create an application.
2. In the application settings, open **Redirect URIs** and add this exact URI:

   ```text
   http://127.0.0.1:43817/callback
   ```

3. Start Lyrics Island and double-click the compact pill to expand it.
4. Open Settings, select **Spotify Web API**, paste the application's **Client ID**, and click **Connect**.
5. Complete Spotify sign-in in the browser.
6. Start playback on an active Spotify device.

Each Web API user needs their own Spotify Developer application. Spotify requires the owner of a development-mode app to have Premium; development-mode apps are intended for personal use or small tests, and additional users need to be allowlisted. Playback control also requires Premium. See [Spotify's current quota-mode requirements](https://developer.spotify.com/documentation/web-api/concepts/quota-modes).

The Client ID and OAuth tokens are stored locally in Electron's user-data directory. They are not sent to this repository or to a project-owned server. Lyrics are requested from LRCLIB using the track metadata. If an exact/structured match misses (for example, Spotify puts a featured artist in the title), Lyrics Island also tries a combined title-and-artist search and selects the closest candidate using artist, album, and duration metadata, preferring timed lyrics.

The bundled renderer is protected by a Content Security Policy, cannot navigate to other pages or open popups, and can only request allowlisted settings and playback actions from the main process.

Spotify Web API playback control requires an active Spotify Premium account. If Spotify reports that playback is unavailable, confirm that the same Premium account is playing music on an active device.

## Using the island

A fresh local profile prompts you to play a song in Spotify. Select **Spotify Web API** in Settings to reveal its Client ID and connection controls. On track changes, the island shows the confirmed title immediately, loads its cover, and displays **Finding lyrics…** until the lookup finishes.

- Hover to see the song and current line. Double-click the cover or text to expand the player. Click **×** to return to the pill without stopping playback.
- Drag either view from the artwork, title, lyrics, or playback buttons. A click still activates a button or seeks to a timed lyric; dragging it moves the island instead. The progress bar, resize handle, and settings form keep their own gestures.
- Releasing a fast drag gives either view a short glide. Drag slowly or pause before releasing for precise placement. Grab again to interrupt; Windows reduced motion disables the glide.
- Enable **Snap to edges** and flick toward an edge to dock from up to 420 Windows display units away. Aim diagonally to attach to a corner. A white glow marks the landing. Ordinary drags keep their 36-unit snap distance.
- In expanded mode, drag the bottom-right resize button to change the island size. The last expanded size is reused when you collapse and expand it again during the session.
- In expanded mode, scroll over the lyrics to browse manually. When playback is active, the lyrics return to the current line after about two seconds without scrolling.
- Click any synced lyric line in expanded mode to seek Spotify directly to that part of the song.
- Fast lines use shorter slides. Select **Back to live** while browsing to center the active line immediately, even while paused.
- In expanded Settings, **Lyrics early** delays the current song’s lyrics by 250 ms. **Lyrics late** advances them by 250 ms. Each click saves automatically for that song. **Reset** clears its correction. The global offset still applies across songs.
- Use the compact or expanded playback buttons to control Spotify.
- Click the expanded progress bar to seek.
- Open Settings to change the Client ID, demo mode, lyric offset, or opacity.
- Enable **Start with Windows** in Settings to launch Lyrics Island automatically when you sign in.
- Use the tray icon to show, hide, toggle demo mode, or quit.

The expanded layout resizes its artwork, controls, title, progress bar, and lyrics panel together. Long song titles wrap inside the metadata panel, and the active lyric remains centered while the island is being resized. The island’s position and expanded size are saved locally and restored the next time the app starts.

## Troubleshooting

### Spotify API quota or rate limit

Spotify may temporarily return a quota or rate-limit response. Lyrics Island pauses requests and retries after the server-provided cooldown. Wait for Spotify to reset the limit; development-mode apps on the same developer account share a quota.

### No track appears

For local playback, play a song in Spotify desktop on this PC and select **Spotify on this PC**. For the Web API source, connect your account and start playback on an active device. Playback control through Spotify's Web API requires Premium.

### No lyrics appear

Lyrics are supplied by LRCLIB and depend on the track's metadata. Lyrics Island tries exact, structured, and normalized title/artist matching (including featured-artist and alternate artist-separator variants). Successfully fetched lyrics are cached locally for up to 90 days (50 recent tracks) so they load across restarts even if LRCLIB is temporarily unavailable. If LRCLIB rate-limits a new track, Lyrics Island pauses follow-up searches and retries after the provider's cooldown instead of sending repeated requests. Otherwise, missing lyrics are retried periodically while the same track plays. Some tracks still have no LRCLIB entry with timestamps; plain-text lyrics can appear without line-by-line sync. Try checking the title and artist in Spotify, or adjust the lyric offset in Settings.

### Lyrics appear stuck after changing songs

When timed and plain-text records both exist, Lyrics Island prefers a timed record with matching metadata and a similar duration. Plain-text results are retried and do not prevent a later synced match from being fetched. The status row identifies plain lyrics when timing is unavailable.

Lyrics Island refreshes the lyric list when Spotify reports a new track. If an already-running copy was started before an update, close that copy completely from the tray and run `npm start` again. If only one song has no moving lines, LRCLIB may not have synced lyrics for that track; the expanded status line will show the lyric source and the app will continue monitoring the next track.

### The app does not start

Close any existing Lyrics Island process, reinstall dependencies, and run:

```powershell
npm install
npm start
```

## Build for Windows

Create an unpacked portable application directory:

```powershell
npm run pack
```

The executable is written to:

```text
release/Lyrics Island-win32-x64/Lyrics Island.exe
```

Create NSIS installer and portable artifacts:

```powershell
npm run dist
```

Build output is written to `release/`. If electron-builder cannot unpack its signing helper on your machine, enable Windows Developer Mode or use an elevated terminal. `npm run pack` is sufficient for local testing.

The Windows build workflow runs tests and produces installer and portable build artifacts on GitHub Actions. These artifacts are unsigned test builds; they are not automatically published as a GitHub Release.

## Project structure

```text
src/main/       Electron main process, Spotify, lyrics, and local config
src/renderer/   Island markup, styles, animations, and interaction logic
assets/         Application assets
```

The app intentionally uses Electron for fast Windows distribution. A future WinUI 3 port could reduce memory usage and integrate more deeply with Windows media sessions.

## Contributing

Contributors and beta testers are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, tests, and pull request guidance, and [ROADMAP.md](ROADMAP.md) for proposed projects. Starter areas include setup documentation, accessibility, clean-install testing, and Windows media-session research.

For changes:

1. Fork the repository.
2. Create a focused branch.
3. Run `npm install`, `npm start`, and any relevant packaging checks.
4. Explain the user-visible behavior and testing performed in the pull request.

Please do not commit Spotify Client IDs, OAuth tokens, personal configuration files, or generated `release/` output.

## License

Lyrics Island is released under the [MIT License](LICENSE).
