// Generate from a published asset, never a local rebuild with different bytes.
const fs = require("node:fs");
const path = require("node:path");
const semver = require("semver");
const version = process.argv[2] || require("../package.json").version;
const id = "GarvRao.LyricsIsland";
const project = "garvrao80/DynamicIslandWindows";

async function main() {
  if (semver.valid(version) !== version) throw new Error("Pass a release version without v");
  const response = await fetch("https://api.github.com/repos/" + project + "/releases/tags/v" + version,
    { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error("No published GitHub release for " + version);
  const release = await response.json();
  const name = "LyricsIsland-Setup-" + version + "-x64.exe";
  const asset = release.assets.find(a => a.state === "uploaded" && a.name === name);
  const url = "https://github.com/" + project + "/releases/download/v" + version + "/" + name;
  if (release.draft || asset?.browser_download_url !== url || !/^sha256:[a-f0-9]{64}$/.test(asset.digest)) {
    throw new Error("Expected the published x64 installer and a GitHub SHA-256 digest");
  }
  const folder = path.join(__dirname, "../release/winget", version);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, id + ".yaml"), `# yaml-language-server: $schema=https://aka.ms/winget-manifest.singleton.1.12.0.schema.json
PackageIdentifier: ${id}
PackageVersion: "${version}"
PackageLocale: en-US
Publisher: Garv Rao
PackageName: Lyrics Island
PackageUrl: https://garvrao80.github.io/DynamicIslandWindows/
License: MIT
LicenseUrl: https://github.com/${project}/blob/v${version}/LICENSE
ShortDescription: Floating Spotify player and synced lyrics for Windows.
InstallerType: nullsoft
Scope: user
Installers:
  - Architecture: x64
    InstallerUrl: ${url}
    InstallerSha256: ${asset.digest.slice(7).toUpperCase()}
ManifestType: singleton
ManifestVersion: 1.12.0
`);
  console.log("Generated", folder);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
