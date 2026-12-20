<h1 align="center"><img src="docs/images/banner.png" width="100%" alt="Lyrics Island — floating Spotify lyrics for Windows"></h1>

<p align="center">
  <a href="https://github.com/garvrao80/DynamicIslandWindows/releases/tag/v0.1.1-beta.8"><img alt="Release 0.1.1-beta.8" src="https://img.shields.io/badge/release-0.1.1--beta.8-7952b3"></a>
  <a href="https://github.com/garvrao80/DynamicIslandWindows/actions/workflows/windows-build.yml"><img alt="Windows build" src="https://github.com/garvrao80/DynamicIslandWindows/actions/workflows/windows-build.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-237a62"></a>
</p>

Keep Spotify in the background. **Lyrics Island** floats above your Windows apps so you can follow a song, skip a track, or jump to a favorite line without switching windows.

**[Visit the website and try the interactive demo](https://lyricsisland.github.io/)** · Pick a cover, play a preview and scroll through synced lyrics.

## Download for Windows

**[Download installer](https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.1.1-beta.8/LyricsIsland-Setup-0.1.1-beta.8-x64.exe)** · [Run portable](https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.1.1-beta.8/LyricsIsland-Portable-0.1.1-beta.8-x64.exe) · [What's new in beta.8](https://github.com/garvrao80/DynamicIslandWindows/releases/tag/v0.1.1-beta.8)

Windows 10 (1809+) or Windows 11, x64. The installer adds shortcuts. The portable app runs without installation. Both builds are unsigned, so Windows may show a reputation warning.

**Upcoming beta.9 (source builds):** One-click setup for your Windows account, a first-run guide, Liquid Glass for new profiles and [update checks from the tray](docs/guide.md#updates). The downloads above are still beta.8.

1. **Open Lyrics Island.** If you're upgrading, quit the old copy from the system tray first.
2. **Play a song in Spotify desktop on this PC.** No developer account, terminal, or Node.js needed.
3. **Double-click the cover** to open the full player. To match the preview, choose **Settings → Liquid glass → Save**.

Playing on another device? See [Spotify Connect setup](docs/guide.md#spotify-connect). Just looking around? Try **Demo mode** from the tray.

## From a tiny player to the full song

<table>
<tr>
<td width="46%">
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/player.png">
  <img src="docs/images/demo.webp" width="100%" alt="Hover to reveal the lyric, double-click to expand, then click a line to seek">
</picture>
</td>
<td>
<p><strong>Mini</strong> keeps the cover and playback buttons in reach. Drag it anywhere or turn on edge snapping to dock it.</p>
<p><strong>Glance</strong> shows the title and current lyric when you hover. Move away and the pill shrinks again.</p>
<p><strong>Full player</strong> opens with a double-click. Scroll to browse, then click a synced line to jump there. Stop scrolling for two seconds and the live lyric returns.</p>
<p>Drag the bottom-right handle to resize. Click <strong>×</strong> to collapse. Your size and position are remembered.</p>
</td>
</tr>
</table>

Synced lyrics come from [LRCLIB](https://lrclib.net/), so coverage differs from Spotify. If a song is missing, [import a timed .lrc file](docs/guide.md#player-controls). If a line is early or late, adjust that song’s timing in Settings.

[All controls and screenshots](docs/guide.md) · [Troubleshooting](docs/guide.md#troubleshooting) · [Data and privacy](docs/guide.md#data-and-privacy)

## Silk Wave

Three fine lines move independently with the bass, mids, and treble. In Mini and Glance, they weave across the bottom of the cover. Open the full player and the left and right stereo channels move on either side of the artwork.

<p align="center">
  <img src="docs/images/silk-wave.png" width="604" alt="Full player with teal stereo waves flanking the album cover">
</p>
<p align="center">
  <img src="docs/images/silk-wave-pink.png" width="196" alt="Mini with a pink wave on sunset artwork">
  <img src="docs/images/silk-wave-blue.png" width="196" alt="Mini with a blue wave on night artwork">
  <img src="docs/images/silk-wave-silver.png" width="196" alt="Mini with a silver wave on monochrome artwork">
</p>

The waves and their glow fade into the colors of each new cover. Black-and-white or missing artwork gets a soft silver wave. Audio analysis stays on your PC and uses only Spotify desktop, never your microphone or other apps.

**Included in both [beta.8 downloads](#download-for-windows).** Silk Wave is on by default in **Spotify on this PC** mode on x64 Windows build 20348 or newer. Play music in Spotify desktop with Windows animations enabled. See [visualizer settings and requirements](docs/guide.md#live-visualizer).

## Run from source

**New on `main`:** Album covers crossfade between songs, the glass picks up the new cover’s colors, and a soft glow follows the bass when Silk Wave is active. Pause playback and the artwork gently recedes. These effects respect Windows reduced motion and aren’t in the beta.8 downloads.

On Windows with Git and [Node.js 24.12+](https://nodejs.org/), open PowerShell:

```powershell
git clone https://github.com/garvrao80/DynamicIslandWindows.git
cd DynamicIslandWindows
npm ci
npm start
```

Already have a clone? Quit Lyrics Island from the tray, pull the latest changes, and run `npm ci` again before `npm start` to install the new audio dependencies.

For local builds and packaging, see [Build for Windows](docs/guide.md#build-for-windows).

## Landing page

The [live website](https://lyricsisland.github.io/) includes direct Windows downloads, a scrollable 3D lyric wheel, Liquid Glass transitions and a ten-cover player. **Previous** and **Next** use the same shockwave as automatic track changes. Repeated clicks during the transition are ignored. The [organization’s Pages workflow](https://github.com/LyricsIsland/lyricsisland.github.io/actions/workflows/pages.yml) checks for changes to [the website](website/) on `main` hourly. Maintainers can run it manually for an immediate update. Select **Demo** for an original instrumental and sample lyrics.

Switch between [Mini, Glance and Full](https://lyricsisland.github.io/#experience) to preview the player. In Mini and Glance, the waveform stays inside the rounded album cover. As you scroll down, the song-change shockwave fades into the features section.

Hover over the [player and Silk Wave previews](https://lyricsisland.github.io/#features) to see the glass reflections follow your pointer. The previews stay still on touchscreens and with reduced motion enabled.

The Pages build versions the stylesheet and player scripts so browsers pick up changes when you reopen the site. To preview it from the repository root with Python installed, run:

```powershell
node scripts/build-pages.cjs
py -m http.server 8239 --bind 127.0.0.1 --directory dist/pages
```

Open [localhost:8239](http://127.0.0.1:8239/) and choose a cover. The artwork and audio previews load from Spotify, and timed lyrics come from LRCLIB. These external assets aren't included in the project's MIT license. See [Spotify's developer policy](https://developer.spotify.com/policy).

The site uses [Three.js](website/three/LICENSE), [Inter](website/LICENSE) and the [Distortion Waves renderer](website/sweep/glass-wave-renderer.js) from [Liquid Glass Sweep](https://liquidglass.onemorethink.dev/docs/sweep).

## Help improve Lyrics Island

You can help without writing code. [Test the installer or portable build](https://github.com/garvrao80/DynamicIslandWindows/issues/4) on a clean Windows account, or [report a problem](https://github.com/garvrao80/DynamicIslandWindows/issues/new/choose) with your Windows version, display scaling, and steps to reproduce it.

[Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

Built with Electron for Windows, inspired by LyricsNotch for macOS.
