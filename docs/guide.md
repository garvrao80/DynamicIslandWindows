# Using Lyrics Island

[Download for Windows](../README.md#download-for-windows) · [Player controls](#player-controls) · [Spotify Connect](#spotify-connect) · [Troubleshooting](#troubleshooting) · [Build for Windows](#build-for-windows)

## First play

1. If an older copy is running, choose **Quit** from the Lyrics Island tray menu. Open the installer or the portable executable.
2. Follow the welcome guide and play a track in Spotify desktop on the same PC. A new profile uses **Spotify on this PC** automatically. To switch an existing profile, double-click the cover and choose **Settings → Spotify on this PC → Save**.
3. Hover over the island to see the current line. Double-click the cover or title to expand. For older profiles, choose **Settings → Liquid glass → Save** to match the screenshots.

No Spotify account handy? Right-click the tray icon and select **Demo mode** to try the interface. Turn it off to return to live playback.

## Player controls

| Mini | Glance |
| :---: | :---: |
| <img src="images/mini.png" width="196" alt="Album cover with previous, pause and next buttons"> | <img src="images/glance.png" width="308" alt="The same controls with the title and current lyric"> |
| Click to control playback. | Hover for the title and lyric. |

![Full player showing the live lyric, track information, playback controls and progress bar](images/player.png)

- **Browse and seek.** Scroll through the lyrics, then click a timed line or the progress bar to jump there if your playback source supports seeking. When playing, the current line returns after about two seconds of inactivity. Choose **Back to live** to return immediately, even while paused.
- **Resize and collapse.** Drag the bottom-right handle to resize the full player. Click **×** to collapse without pausing. The island remembers its position and expanded size.
- **Drag and dock.** Drag the cover, text or a playback button to move the island. Release slowly for precision, or flick for a glide. With **Snap to edges** on, release near an edge or flick toward a corner to dock. Pull away to undock. Move your pointer onto another display to switch monitors, or use the tray’s **Move to monitor** menu.
- **Adjust the timing.** In Settings, **Lyrics early** delays this song’s lyrics by 250 ms. **Lyrics late** advances them by 250 ms. Each click saves automatically. **Reset** clears the song correction. The global offset still applies to every song.
- **Import lyrics.** While a track plays, select **Settings → Import .lrc for song** and choose a UTF-8 file with timestamps. The app saves a local copy for that track and playback source. Choose **Use automatic lyrics** to remove it and return to LRCLIB.

### Live visualizer

With beta.8 or newer, play music in Spotify desktop and choose **Spotify on this PC**. **Settings → Live visualizer → Save** toggles the effect in both themes. It starts enabled on supported PCs. In Mini and Glance, Silk Wave combines both stereo channels into three interwoven lines along the lower edge of the cover. In the full player, the waves appear on either side of the artwork. Bass, mids and treble drive the lines separately.

The waves and their glow pick up the main color of each cover and fade between colors as tracks change. Monochrome or unreadable artwork gets a soft silver wave.

The visualizer uses [Windows process loopback](https://learn.microsoft.com/en-us/windows/win32/api/audioclientactivationparams/ne-audioclientactivationparams-audioclient_activation_type) on x64 Windows build 20348 or newer. It stays quiet when audio is unavailable, playback is remote, Windows animations are disabled, or you use Demo or the Web API. Lyrics and controls still work independently.

### Updates

Run Setup once to install for the current Windows account. The installer reuses a previous per-user installation path. Quit an older portable or source copy first. Existing settings, imported lyrics and timing corrections stay in the same profile. The welcome guide only appears on a fresh profile.

Upgrading from beta.8 or earlier? [Download beta.9](https://lyricsisland.github.io/) manually, then quit the running copy and run Setup or replace the portable file.

In beta.9 or newer, right-click the tray icon to see the running version and select **Check for updates**. Packaged builds check GitHub Releases shortly after launch and daily while open. Turn off **Check automatically** in the tray to use manual checks only. No song data or Spotify credentials are sent to GitHub. Beta builds can see newer betas and stable releases; stable builds ignore betas.

- **Unsigned installer:** choose **Download** to open the matching installer in your browser. Quit the old copy and run Setup.
- **Portable:** choose **Download**, quit the old copy and replace it with the new portable file. Re-enable Start with Windows if you move the file.
- **Publisher-signed installer:** when a matching signed update and update metadata are available, the app can download it in the background. Choose **Restart and install** when ready. Missing verification or metadata falls back to a browser download.

### Appearance and shortcuts

**Compact display** defaults to **Adaptive**. Choose **Always show lyrics** to keep Glance visible, or **Controls only** for Mini. New profiles use Liquid Glass from beta.9 onward; existing profiles keep their theme. **Liquid glass** picks up colors from the cover without capturing your desktop. Adjust opacity without dimming the lyrics. The theme respects Windows reduced motion and uses a translucent fallback without WebGL.

Enable **Start with Windows** or choose a global show/hide shortcut in Settings and save. If another app uses that combination, choose another. You can always show or hide the island from its tray menu.

## Spotify Connect

For playback on another device, configure the optional Spotify Web API source.

1. Open the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), sign in, and create an application.
2. In the application settings, open **Redirect URIs** and add this exact URI:

   ```text
   http://127.0.0.1:43817/callback
   ```

3. Start Lyrics Island and double-click the compact pill to expand it.
4. Open Settings, select **Spotify Web API**, paste the application's **Client ID** (never the Client Secret), and click **Connect**.
5. Complete Spotify sign-in in the browser.
6. Start playback on an active Spotify device.

Each Web API user needs their own Spotify Developer application. Spotify requires the owner of a development-mode app to have Premium; development-mode apps are intended for personal use or small tests, and additional users need to be allowlisted. Playback control also requires Premium. See [Spotify's current quota-mode requirements](https://developer.spotify.com/documentation/web-api/concepts/quota-modes).

## Data and privacy

When the visualizer is enabled, a local helper analyzes the Spotify desktop process and its children during visible playback. It sends only frequency levels to the player. It never uses the microphone or the full system mix, saves no audio, and transmits no audio over the network.

Local playback uses Windows media sessions to read track information, available artwork and playback position. Lyrics Island sends track metadata to [LRCLIB](https://lrclib.net/) for lyrics. If local playback omits artwork, it looks up the track, artist and album in Apple’s iTunes catalog. No Spotify token is sent to Apple.

The Client ID and OAuth tokens are stored locally in Electron's user-data directory. They are not sent to this repository or to a project-owned server. The optional Spotify sign-in uses OAuth with PKCE.

The bundled renderer is protected by a Content Security Policy, cannot navigate to other pages or open popups, and can only request allowlisted settings and playback actions from the main process.

## Troubleshooting

### No track appears

Check that **Demo mode** is off and Spotify is playing on this PC, not a phone or speaker. Check the playback source in Settings. For **Spotify Web API**, connect the same account that is playing on an active device.

### No lyrics or a line that does not move

LRCLIB’s catalog differs from Spotify’s. The island tries several title and artist matches and prefers timed lyrics with a similar duration. A plain-text result cannot follow playback. The status line identifies the source. Try another track or import a timestamped file.

The island retries missing lyrics and respects provider cooldowns. Successful results are cached locally for up to 90 days (50 recent tracks). If every track is stuck after an upgrade, quit from the tray and reopen the new build. If Windows timing is unavailable, the desktop session may not be supplying a playback position.

### Spotify API quota or rate limit

Spotify may temporarily return a quota or rate-limit response. Lyrics Island pauses requests and retries after the server-provided cooldown. Wait for Spotify to reset the limit; development-mode apps on the same developer account share a quota.

### The app does not start

Check for a running copy in the tray. Quit it before opening another build. If running from source, repeat the [source setup](../README.md#run-from-source) from the project directory.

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

### Preparing a release

1. For a signed Windows release, configure your signing identity outside the repository (for example, `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` in a secure build environment). Use `npm run dist:signed` to require signing. Never include private keys or passwords in a commit.
2. Verify the signature of the app, Setup and portable executable. Check that `win-unpacked/resources/app-update.yml` names your publisher. Attach Setup, the portable executable, Setup's `.blockmap` and the generated channel metadata (`latest.yml` or `beta.yml`) to the same versioned GitHub release. Don't replace previously released assets.
3. After publishing, run `npm run winget:manifest -- 0.1.1-beta.9` with the actual published version. Validate with `winget validate --manifest release/winget/0.1.1-beta.9`. This uses GitHub's digest of the published installer, not a local rebuild. Review and test on clean Windows before [submitting to WinGet](https://learn.microsoft.com/en-us/windows/package-manager/package/repository).
4. Microsoft Store distribution is separate. Use a Partner Center account and review the [EXE submission requirements](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msi/app-package-requirements), including signing the bundled binaries. Do not submit the unsigned CI builds.

For tests and a map of the source code, see [Contributing](../CONTRIBUTING.md).
