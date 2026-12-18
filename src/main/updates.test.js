const test = require("node:test");
const assert = require("node:assert/strict");
const { findRelease, prepareSignedUpdate, createUpdates } = require("./updates");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { readConfig } = require("./config");

test("new installs get glass and a welcome, previous profiles retain preferences and offsets", t => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "island-upgrade-"));
  t.after(() => fs.rmSync(folder, {recursive:true,force:true}));
  const file = path.join(folder,"config.json");
  assert.equal(readConfig(file).welcome,true);
  assert.equal(readConfig(file).liquidGlass,true);
  const legacy = {spotifyClientId:"test", windowPosition:{x:44,y:55}, songOffsets:{track:250}};
  fs.writeFileSync(file,JSON.stringify(legacy));
  const upgraded = readConfig(file);
  assert.equal(upgraded.welcome,false);
  assert.equal(upgraded.windowsMedia,false);
  assert.equal(upgraded.liquidGlass,false);
  assert.deepEqual(upgraded.songOffsets,legacy.songOffsets);
  assert.deepEqual(upgraded.windowPosition,legacy.windowPosition);
  for (const liquidGlass of [true,false]) {
    fs.writeFileSync(file, JSON.stringify({...legacy, liquidGlass}));
    assert.equal(readConfig(file).liquidGlass,liquidGlass);
  }
});

function release(version, kind = "Setup") {
  return {tag_name:"v"+version, prerelease: version.includes("-"), assets:[{
    state:"uploaded", name:"LyricsIsland-"+kind+"-"+version+"-x64.exe", browser_download_url:"https://example.org/"
  }]};
}

test("beta ordering, stable isolation, draft exclusion, official asset and portable selection", () => {
  const list = [release("0.2.0-beta.10"),release("0.2.0-beta.9"),release("0.1.9"),
    release("0.2.0","Portable"),{...release("9.0.0"),draft:true},release("1.0.0/../escape")];
  const beta = findRelease(list,"0.2.0-beta.8",false);
  assert.equal(beta.version,"0.2.0-beta.10");
  assert.equal(beta.url,"https://github.com/garvrao80/DynamicIslandWindows/releases/download/v0.2.0-beta.10/LyricsIsland-Setup-0.2.0-beta.10-x64.exe");
  assert.equal(findRelease(list,"0.1.8",false).version,"0.1.9");
  assert.equal(findRelease(list,"0.1.9",false),undefined);
  assert.equal(findRelease(list,"0.1.8",true).version,"0.2.0");
  assert.equal(findRelease(list,"1.0.0",true),undefined);
});

test("the installer downloader requires a configured publisher and an exact release match", async () => {
  let downloads = 0;
  const config = {provider:"github",owner:"garvrao80",repo:"DynamicIslandWindows"};
  const updater = {configOnDisk:{value: config},
    async checkForUpdates() {return {isUpdateAvailable:true,updateInfo:{version:"1.1.0"}};},
    async downloadUpdate() {downloads++;return ["setup.exe"];}
  };
  for(const name of [undefined, "", [], [" "]]) {
    config.publisherName = name;
    assert.equal(await prepareSignedUpdate(updater,"1.1.0"),false);
  }
  config.publisherName = ["Example Publisher"];
  assert.equal(await prepareSignedUpdate(updater,"1.2.0"),false);
  assert.equal(downloads,0);
  assert.equal(await prepareSignedUpdate(updater,"1.1.0"),true);
  assert.equal(downloads,1);
  assert.equal(updater.autoInstallOnAppQuit,false);
  assert.equal(updater.allowDowngrade,false);
});

test("background checks are quiet offline, coalesce, and portable never triggers installation", async t => {
  let attempts=0, notices=0, prompts=0, installs=0;
  const controller = createUpdates({
    current:"1.0.0", portable:true, enabled:()=>true, onChange:()=>{},
    check:async()=>{if (++attempts===1) throw Error("offline"); return {version:"1.1.0"};},
    getUpdater:()=>{installs++;},
    notify:()=>{notices++;},
    prompt:()=>{prompts++;}
  });
  t.after(()=>controller.stop());
  await controller.run(false);
  assert.equal(notices+prompts,0);
  await Promise.all([controller.run(false),controller.run(false)]);
  assert.equal(attempts,2);
  assert.equal(notices,1);
  assert.match(controller.label(),/Download 1.1.0/);
  await controller.run();
  assert.equal(prompts,1);
  assert.equal(installs,0);
});
