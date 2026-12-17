<h1 align="center"><img src="docs/images/banner.png" width="100%" alt="Lyrics Island — floating Spotify lyrics for Windows"></h1>

<p align="center">
  <a href="https://github.com/garvrao80/DynamicIslandWindows/releases/tag/v0.1.1-beta.7"><img alt="Release 0.1.1-beta.7" src="https://img.shields.io/badge/release-0.1.1--beta.7-7952b3"></a>
  <a href="https://github.com/garvrao80/DynamicIslandWindows/actions/workflows/windows-build.yml"><img alt="Windows build" src="https://github.com/garvrao80/DynamicIslandWindows/actions/workflows/windows-build.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-237a62"></a>
</p>

Keep Spotify in the background. **Lyrics Island** floats above your Windows apps so you can follow a song, skip a track, or jump to a favorite line without switching windows.

## Download for Windows

**[Download installer](https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.1.1-beta.7/LyricsIsland-Setup-0.1.1-beta.7-x64.exe)** · [Run portable](https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.1.1-beta.7/LyricsIsland-Portable-0.1.1-beta.7-x64.exe) · [What's new in beta.7](https://github.com/garvrao80/DynamicIslandWindows/releases/tag/v0.1.1-beta.7)

Windows 10 (1809+) or Windows 11, x64. The installer adds shortcuts. The portable app runs without installation. Both builds are unsigned, so Windows may show a reputation warning.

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

## Run from source

On Windows with Git and [Node.js 24.12+](https://nodejs.org/), open PowerShell:

```powershell
git clone https://github.com/garvrao80/DynamicIslandWindows.git
cd DynamicIslandWindows
npm ci
npm start
```

For local builds and packaging, see [Build for Windows](docs/guide.md#build-for-windows).

## Help improve Lyrics Island

You can help without writing code. [Test the installer or portable build](https://github.com/garvrao80/DynamicIslandWindows/issues/4) on a clean Windows account, or [report a problem](https://github.com/garvrao80/DynamicIslandWindows/issues/new/choose) with your Windows version, display scaling, and steps to reproduce it.

[Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

Built with Electron for Windows, inspired by LyricsNotch for macOS.
