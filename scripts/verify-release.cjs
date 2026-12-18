const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const yaml = require("js-yaml");
const { version, build } = require("../package.json");

const folder = path.resolve(process.argv[2] || "release");
const read = name => yaml.load(fs.readFileSync(path.join(folder, name), "utf8"));
const config = read("win-unpacked/resources/app-update.yml");
for (const key of ["provider", "owner", "repo"]) assert.equal(config[key], build.publish[key]);
const channel = version.includes("-beta.") && fs.existsSync(path.join(folder, "beta.yml")) ? "beta" : "latest";
const manifest = read(channel + ".yml");
assert.equal(manifest.version, version);
const setup = "LyricsIsland-Setup-" + version + "-x64.exe";
const file = manifest.files.find(f => f.url === setup);
assert.ok(file, "The channel must reference the installer");
const bytes = fs.readFileSync(path.join(folder, setup));
assert.equal(file.size, bytes.length);
assert.equal(file.sha512, createHash("sha512").update(bytes).digest("base64"));
for (const name of [setup + ".blockmap", "LyricsIsland-Portable-" + version + "-x64.exe"]) {
  assert.ok(fs.statSync(path.join(folder, name)).size > 0, name);
}
console.log("Verified", version, channel + ".yml", "installer checksum, blockmap and portable executable");
