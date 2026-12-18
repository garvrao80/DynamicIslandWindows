const semver = require("semver");

const owner = "garvrao80";
const repo = "DynamicIslandWindows";
const project = owner + "/" + repo;
const day = 24 * 60 * 60 * 1000;

function findRelease(releases, current, portable) {
  const channel = semver.prerelease(current)?.[0];
  let best;
  for (const release of releases) {
    const tag = release.tag_name;
    if (release.draft || typeof tag !== "string" || !/^v\d+\.\d+\.\d+(-beta\.\d+)?$/.test(tag)) continue;
    const version = semver.valid(tag);
    if (!version || !semver.gt(version, best?.version || current)) continue;
    if ((release.prerelease || semver.prerelease(version)) && channel !== "beta") continue;
    const name = "LyricsIsland-" + (portable ? "Portable-" : "Setup-") + version + "-x64.exe";
    if (!release.assets?.some(asset => asset.name === name && asset.state === "uploaded")) continue;
    // Don't open an arbitrary URL from a release description or asset.
    best = { version, url: "https://github.com/" + project + "/releases/download/" + tag + "/" + name };
  }
  return best;
}

async function lookup(current, portable) {
  const response = await fetch("https://api.github.com/repos/" + project + "/releases?per_page=50", {
    headers: { "User-Agent": "Lyrics-Island-Windows", Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Unavailable release feed");
  return findRelease(await response.json(), current, portable);
}

async function prepareSignedUpdate(updater, version) {
  // NSIS skips publisher verification when publisherName is absent. In that
  // case provide a browser download only, never an in-process install.
  const config = await updater.configOnDisk.value;
  const publishers = [config.publisherName].flat();
  if (config.provider !== "github" || config.owner !== owner || config.repo !== repo ||
      !publishers.length || !publishers.every(p => typeof p === "string" && p.trim())) return false;
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = false;
  updater.allowDowngrade = false;
  const result = await updater.checkForUpdates();
  if (!result?.isUpdateAvailable || result.updateInfo.version !== version) return false;
  const files = await updater.downloadUpdate();
  return files.length > 0;
}

function createUpdates({ current, portable, enabled, onChange, notify, prompt, getUpdater, check = lookup }) {
  let busy = false, available, timer, stopped = false;
  function schedule(delay) {
    clearTimeout(timer);
    if (!stopped && enabled()) timer = setTimeout(() => run(false), delay);
  }
  async function run(manual = true) {
    if (busy || stopped) return;
    busy = true;
    onChange();
    try {
      if (!available) {
        const release = await check(current, portable);
        if (stopped || (!manual && !enabled())) return;
        if (release) {
          let ready = false;
          if (!portable) {
            try { ready = await prepareSignedUpdate(getUpdater(), release.version); }
            catch { /* Missing manifest, unsigned build or failed verification: browser only. */ }
          }
          available = { ...release, ready };
        }
      }
      if (stopped) return;
      if (manual) await prompt(available);
      else if (available && enabled()) notify(available);
    } catch {
      if (manual && !stopped) await prompt(null, true);
    } finally {
      busy = false;
      if (!stopped) {
        onChange();
        if (!available) schedule(day);
      }
    }
  }
  return {
    run,
    schedule: () => schedule(15000),
    stop() { stopped = true; clearTimeout(timer); },
    label() {
      if (busy) return "Checking for updates…";
      if (!available) return "Check for updates…";
      return (available.ready ? "Restart to install " : "Download ") + available.version + "…";
    }
  };
}

module.exports = { createUpdates, findRelease, prepareSignedUpdate };
