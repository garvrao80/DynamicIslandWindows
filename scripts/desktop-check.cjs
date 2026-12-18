// Real Electron window, renderer and IPC; isolated profile and fake player.
const {app, BrowserWindow, dialog, globalShortcut, screen, systemPreferences} = require("electron");
const fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const assert = require("node:assert/strict");
const profile = fs.mkdtempSync(path.join(os.tmpdir(),"island-desktop-"));
app.setPath("userData",profile);
app.setLoginItemSettings = () => {};
let track = "A", progress = 2000, choose, finishOnline, callback;
const media = require("../src/main/windowsMedia");
const { bands, fineBands, frameSize } = require("../src/main/spectrum");
const transport = [];
media.getWindowsPlayback = async () => ({uri:track, track, artist:"Fixture", isPlaying:true, progressMs:progress, durationMs:60000});
media.requestWindowsMedia = async (action, ms) => { transport.push(action); if (action === "seek") progress = ms; };
const online = {synced:[{timeMs:0,text:"Online"}], plain:"", source:"Fixture"};
// No external catalog requests from this isolated player.
const fixtureCover="data:image/svg+xml;base64,"+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="blue"/></svg>').toString("base64");
require("../src/main/artwork").createCoverLookup=()=>async()=>fixtureCover;
require("../src/main/lyrics").fetchLyrics = async () => finishOnline ? online :
  new Promise(resolve => { finishOnline = () => resolve(online); });
dialog.showOpenDialog = () => choose();
globalShortcut.register = (key, fn) => {
  if (key === "Alt+Shift+I") return false;
  callback = fn; return true;
};
globalShortcut.unregister = () => {};
const wait = ms => new Promise(r => setTimeout(r, ms));
setTimeout(() => { console.error("Timed out"); app.exit(2); }, 65000);
app.once("browser-window-created", (_, win) => win.webContents.once("did-finish-load", async () => {
  const js = code => win.webContents.executeJavaScript(code).catch(e => {throw new Error(code + ": " + e.message);});
  const until = async code => {
    for (let n=0; n<150; n++) { if (await js(code)) return; await wait(20); }
    throw new Error(code);
  };
  try {
    await until('currentState?.playback?.uri === "A"');
    await until('!welcomePanel.hidden && island.classList.contains("expanded-mode") && !island.classList.contains("morphing")');
    assert.ok(await js('welcomePanel.scrollHeight <= welcomePanel.clientHeight && island.classList.contains("liquid-glass")'));
    assert.equal(await js('document.getElementById("welcomeDone").textContent'), "Show lyrics");
    assert.ok(await js('window.lyricsIsland.resizeExpanded({width:604,height:282})'), "welcome has a matching native expanded view");
    assert.equal((await js('window.lyricsIsland.getState()')).welcome, undefined);
    await js('document.getElementById("welcomeDone").click(); document.getElementById("collapse").click()');
    await until('welcomePanel.hidden && island.classList.contains("mini") && !island.classList.contains("morphing")');
    await until('art.style.backgroundImage.includes("data:image/") && expandedArt.style.backgroundImage === art.style.backgroundImage');
    assert.ok(await js(`(() => {
      const pixels = new Uint8ClampedArray(16*16*4);
      const fill = rgb => { for (let i=0; i<pixels.length; i+=4) pixels.set([...rgb,255],i); };
      fill([7,14,48]);
      pixels.set([255,0,0,255]); // A small red logo must not override the navy background.
      const [red,green,blue] = waveTint(pixels);
      fill([90,90,90]);
      const neutral = waveTint(pixels);
      return blue > 230 && blue > red + 100 && blue > green &&
        Math.min(...neutral) > 185 && Math.max(...neutral)-Math.min(...neutral) < 25;
    })()`), "dark and grayscale covers stay visible without over-weighting a logo");
    const pointer = type => js('island.dispatchEvent(new PointerEvent("pointer'+type+'",{pointerType:"mouse"}))');
    const visible = async () => {
      const b = win.getBounds();
      const [x,y,width,height] = await js('(()=>{const r=island.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})()');
      return {x:b.x+x,y:b.y+y,width,height};
    };
    // Move the visible pill through the real drag IPC instead of resizing the
    // native drawing surface to the dimensions of the pill in the fixture.
    const movePill = async ({x,y}) => {
      const b = win.getBounds(), r = await visible();
      const cursor = screen.getCursorScreenPoint;
      try {
        screen.getCursorScreenPoint = () => ({x:r.x+20,y:r.y+20});
        await js('window.lyricsIsland.drag("start",'+JSON.stringify({x:r.x-b.x+20,y:r.y-b.y+20})+')');
        screen.getCursorScreenPoint = () => ({x:x+20,y:y+20});
        await js('window.lyricsIsland.drag("move")');
        await js('window.lyricsIsland.drag("cancel")');
      } finally { screen.getCursorScreenPoint = cursor; }
    };
    const playX = async () => win.getBounds().x + await js('play.getBoundingClientRect().x');
    const mini = win.getBounds();
    assert.ok(Math.abs(mini.width-604)<=1);
    assert.equal(await js('island.offsetWidth'),196);
    // A metadata refresh must not restart the light, replace the icon or
    // clear the cover. A late decode from a skipped song must be ignored.
    assert.ok(await js(`(async () => {
      const original = currentState, url = displayedArtwork;
      const other = {...original, playback: {...original.playback, uri:"B",
        track:"Second", artworkUrl:"", isPlaying:false}};
      const width = island.offsetWidth;
      render(other);
      const icon = play.firstElementChild;
      const sweep = playbackAnimations.get(trackLight);
      render(other);
      const stable = icon === play.firstElementChild && play.dataset.icon === "play" &&
        island.classList.contains("paused") && displayedArtwork === url &&
        expandedArt.style.backgroundImage === art.style.backgroundImage &&
        sweep === playbackAnimations.get(trackLight) && (!!sweep !== reducedMotion.matches);
      const makeCover = color => "data:image/svg+xml;base64," + btoa(
        atob(url.split(",")[1]).replace("blue",color));
      const stale = updateArtwork(makeCover("red"));
      const newest = makeCover("green");
      await Promise.all([stale, updateArtwork(newest)]);
      const swapped = displayedArtwork === newest &&
        art.style.backgroundImage.includes(newest) && expandedArt.style.backgroundImage.includes(newest) &&
        island.querySelectorAll(".outgoing-cover").length === (reducedMotion.matches ? 0 : 2);
      render(original);
      return stable && swapped && !island.classList.contains("paused") &&
        island.offsetWidth === width && expandedPlay.dataset.icon === "pause";
    })()`), "playback effects stay stable across duplicate samples and superseded covers");
    await until('displayedArtwork === currentState.playback.artworkUrl && !island.querySelector(".outgoing-cover") && playbackAnimations.size === 0');
    const checkSpectrum = async (id, rightOnly = false) => {
      // No real capture in this test: the fixture has no Spotify process ID.
      const before = await visible();
      const signal = new Uint8Array(frameSize);
      // Send left-only audio in the full view: no fabricated mirror wave.
      signal.fill(180, rightOnly ? bands : 0, id === "stereoSpectrum" ? 2*bands + fineBands : 2*bands);
      win.webContents.send("audio:spectrum", signal);
      await until('island.classList.contains("sounding")');
      await until('Number(document.getElementById("soundLight").style.getPropertyValue("--energy")) > 0');
      await until(`(() => {
        const canvas = document.getElementById("${id}");
        const ctx = canvas.getContext("2d");
        const half = Math.floor(canvas.width / 2);
        // The blue fixture must tint the waves in both layouts, not just the glass.
        const drawn = x => ctx.getImageData(x, 0, half, canvas.height).data.some((v,i,data) =>
          i%4 === 2 && data[i+1] > 35 && v > data[i-2]+55);
        return getComputedStyle(canvas).pointerEvents === "none" && drawn(0) &&
          drawn(half) === (canvas.id === "miniSpectrum");
      })()`);
      assert.deepEqual(await visible(), before);
      await until('!island.classList.contains("sounding")');
      assert.equal(await js('document.getElementById("soundLight").style.getPropertyValue("--energy")'), "");
    };
    const audioEnabled = await js('currentState.config.canVisualize && !reducedMotion.matches');
    if (audioEnabled) await checkSpectrum("miniSpectrum");
    const buttonX = await playX();
    await js(`window.hoverSamples = [];
      window.sampleHover = () => {
        const rect = island.getBoundingClientRect();
        hoverSamples.push([rect.width, play.getBoundingClientRect().x,
          track.getBoundingClientRect().width, art.getBoundingClientRect().x - rect.x]);
        window.sampleFrame = requestAnimationFrame(sampleHover);
      };
      sampleHover()`);
    await pointer("enter");
    await wait(60);
    assert.equal(win.getBounds().width,mini.width);
    await until('island.offsetWidth===308 && getComputedStyle(track.parentElement).opacity==="1"');
    assert.deepEqual(win.getBounds(),mini, "hover must not move or stretch the native surface");
    const samples = await js('cancelAnimationFrame(window.sampleFrame); hoverSamples');
    for (const [i, [width,x,textWidth,coverInset]] of samples.entries()) {
      assert.ok(i === 0 || width >= samples[i-1][0], "hover moves in one direction");
      assert.ok(Math.abs(x-samples[0][1])<=1, "no play button jump mid-hover");
      assert.equal(textWidth,samples[0][2], "text never reflows during reveal");
      assert.ok(Math.abs(coverInset-samples[0][3])<=1, "cover tracks the moving edge");
    }
    assert.ok(Math.abs(await playX()-buttonX)<=1,"hover keeps play under cursor");
    if (audioEnabled) await checkSpectrum("miniSpectrum", true);
    await pointer("leave");
    await wait(180);
    assert.equal(await js('island.offsetWidth'),308);
    await pointer("enter");
    await wait(300);
    assert.equal(await js('island.offsetWidth'),308, "re-entering cancels the pending contraction");
    await pointer("leave");
    await until('island.offsetWidth===196 && !island.getAnimations().length');
    assert.deepEqual(win.getBounds(),mini, "contracting also leaves the viewport stationary");
    assert.ok(Math.abs(win.getBounds().x-mini.x)<=1,JSON.stringify({mini,after:win.getBounds()}));
    const fullTransition = async opening => {
      const surface = win.getBounds();
      await js(`window.samples = [];
        window.record = () => {
          const r=island.getBoundingClientRect();
          samples.push([r.x, r.y, r.width, r.height,
            +getComputedStyle(compact).opacity + +getComputedStyle(document.querySelector(".expanded")).opacity]);
          window.sampleFrame=requestAnimationFrame(record);
        };
        record();
        ${opening ? 'art.dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))' : 'document.getElementById("collapse").click()'}`);
      await until('island.classList.contains("expanded-mode")==='+opening+' && !island.classList.contains("morphing")');
      await wait(55);
      const frames = await js('cancelAnimationFrame(sampleFrame);samples');
      assert.deepEqual(win.getBounds(),surface,"the full player uses the same surface");
      for (const [i,[x,y,w,h,opacity]] of frames.entries()) {
        assert.ok(opacity >= .99,"no blank frame in the handoff");
        if (!i) continue;
        const [prevX,prevY,prevW,prevH] = frames[i-1];
        const direction = opening ? 1 : -1;
        assert.ok((w-prevW)*direction>=-1 && (h-prevH)*direction>=-1, "size never reverses");
        assert.ok(Math.abs(x-prevX)<=Math.abs(w-prevW)+1 && Math.abs(y-prevY)<=Math.abs(h-prevH)+1,
          "the pill must not jump while changing pivots: "+JSON.stringify([frames[i-1],frames[i]]));
      }
    };
    const originalPill = await visible();
    await fullTransition(true);
    await fullTransition(false);
    assert.deepEqual(await visible(),originalPill);
    await pointer("enter");
    await until('island.offsetWidth>196');
    await fullTransition(true); // Interrupt the hover before Glance settles.
    await fullTransition(false);
    assert.deepEqual(await visible(),originalPill,"an interrupted hover returns to Mini");
    await fullTransition(true);
    assert.equal(await js('island.classList.contains("liquid-glass")'), true, "new profiles default to glass");
    if (audioEnabled) {
      await checkSpectrum("stereoSpectrum");
      await js('settingsToggle.click(); visualizerInput.click(); settings.requestSubmit()');
      await until('!currentState.config.visualizer && !island.classList.contains("settings-open")');
      assert.equal(JSON.parse(fs.readFileSync(path.join(profile,"config.json"), "utf8")).visualizer, false);
      win.webContents.send("audio:spectrum", new Uint8Array(frameSize).fill(200));
      await wait(100);
      assert.equal(await js('island.classList.contains("sounding")'), false);
      await js('window.lyricsIsland.saveConfig({visualizer:true})');
    }
    await js('settingsToggle.click(); playbackSource.value="web"; updateWebFields(); connect.click()');
    assert.ok(await js('settingsMessage.textContent.includes("Client ID") && settings.scrollWidth === settings.clientWidth'));
    await js('document.getElementById("dismissSettings").click()');
    assert.equal(await js('playbackSource.value'),"windows");
    await js('settingsToggle.click(); shortcut.value="Ctrl+Alt+L"; snapEdges.checked=true; liquidGlassInput.checked=true; compactDisplay.value="lyrics"; settings.requestSubmit()');
    await until('currentState.config.snapEdges && currentState.config.toggleShortcut === "Ctrl+Alt+L" && island.classList.contains("liquid-glass")');
    assert.equal(JSON.parse(fs.readFileSync(path.join(profile, "config.json"), "utf8")).liquidGlass, true);
    assert.equal(JSON.parse(fs.readFileSync(path.join(profile, "config.json"), "utf8")).compactDisplay, "lyrics");
    await until('!island.classList.contains("settings-open")');
    assert.equal(await js('getComputedStyle(document.getElementById("glassLens")).pointerEvents'), "none");
    if (audioEnabled) await checkSpectrum("stereoSpectrum");
    const density = await js('island.style.getPropertyValue("--glass-density")');
    await js('settingsToggle.click(); opacityInput.value="55"; opacityInput.dispatchEvent(new Event("input"))');
    assert.deepEqual(await js('[island.style.opacity, island.style.getPropertyValue("--glass-density")]'), ["1","0.55"]);
    await js('document.getElementById("dismissSettings").click()');
    assert.equal(await js('island.style.getPropertyValue("--glass-density")'), density);
    const customSize = await js('window.lyricsIsland.resizeExpanded({width: 563, height: 269})');
    const bounds = win.getBounds();
    callback(); assert.equal(win.isVisible(),false);
    callback(); assert.ok(win.isVisible()); assert.deepEqual(win.getBounds(),bounds);
    await js('settingsToggle.click(); shortcut.value="Alt+Shift+I"; settings.requestSubmit()');
    await until('settingsMessage.textContent.includes("in use")');
    assert.equal(await js('currentState.config.toggleShortcut'),"Ctrl+Alt+L");
    await js('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))');
    assert.ok(await js('!island.classList.contains("settings-open") && shortcut.value==="Ctrl+Alt+L"'));
    const area = screen.getDisplayMatching(bounds).workArea;
    const nativeMove = () => win.emit("will-move", {preventDefault() {}}, win.getBounds());
    let reduced = false;
    systemPreferences.getAnimationSettings = () => ({ prefersReducedMotion: reduced });
    await js('window.lyricsIsland.onDocked(e => {window.lastDock = e})');
    const near = {...customSize,x:area.x+32,y:area.y+30};
    win.setBounds(near);
    const viewport = await js('[innerWidth, innerHeight]');
    nativeMove(); win.emit("moved");
    assert.ok(win.getBounds().x > area.x + 27);
    await wait(180);
    assert.ok(win.getBounds().x > area.x && win.getBounds().x < near.x);
    // A second drag owns the window immediately, even with a frame outstanding.
    nativeMove();
    const held = win.getBounds();
    await wait(450);
    assert.deepEqual(win.getBounds(),held);
    assert.ok(await js('!window.lastDock'));
    win.emit("moved");
    await until('window.lastDock?.horizontal === "left" && window.lastDock.vertical === "top"');
    assert.ok(await js('reducedMotion.matches || (dockGlow.getAnimations().length > 0 && getComputedStyle(dockGlow).pointerEvents === "none")'));
    assert.ok(Math.abs(win.getBounds().x-area.x)<=1 && Math.abs(win.getBounds().y-area.y)<=1);
    const landed = win.getBounds();
    for (const dim of ["width","height"])
      assert.ok(Math.abs(landed[dim] - near[dim]) <= 1, dim + " changed: " + near[dim] + " to " + landed[dim]);
    assert.deepEqual(await js('[innerWidth, innerHeight]'),viewport);
    const strips = BrowserWindow.getAllWindows().filter(w => w !== win);
    assert.equal(strips.length, 2, "one light per contacted screen edge");
    for (const strip of strips) {
      for (let n=0;n<30 && !strip.isVisible();n++) await wait(12);
      assert.equal(strip.isFocusable(), false, "edge light must not take focus");
      assert.equal(strip.isVisible(), true, "edge light must be visible after landing");
      const bounds = strip.getBounds();
      const display = screen.getDisplayMatching(win.getBounds()).bounds;
      if (strip.webContents.isLoadingMainFrame()) await new Promise(resolve => strip.webContents.once("did-finish-load",resolve));
      const top = strip.webContents.getURL().endsWith("#top");
      const thickness = await strip.webContents.executeJavaScript("document.querySelector(':target').getBoundingClientRect()." + (top ? "height" : "width"));
      assert.equal(thickness,16,"visible edge-light thickness");
      assert.ok(top ? Math.abs(bounds.y-display.y)<=1 :
        Math.abs(bounds.x-display.x)<=1, JSON.stringify({url:strip.webContents.getURL(),bounds,display}));
      assert.ok(top ? bounds.width > landed.width : bounds.height > landed.height);
      assert.ok(await strip.webContents.executeJavaScript("document.body.classList.contains('lit') && getComputedStyle(document.querySelector(':target')).backgroundImage.includes('radial-gradient')"));
    }
    await wait(1150);
    assert.ok(strips.every(strip => strip.isDestroyed()), "edge lights disappear after the pulse");
    const far = {...near, x:area.x+area.width-near.width-35, y:area.y+area.height-near.height-35};
    win.setBounds(far);
    nativeMove(); win.emit("moved");
    await until('window.lastDock?.horizontal === "right" && window.lastDock.vertical === "bottom"');
    assert.deepEqual(await js('[innerWidth, innerHeight]'),viewport);
    for (const strip of BrowserWindow.getAllWindows().filter(w => w !== win)) {
      if (strip.webContents.isLoadingMainFrame()) await new Promise(resolve => strip.webContents.once("did-finish-load",resolve));
      const b = strip.getBounds(), d = screen.getDisplayMatching(win.getBounds()).bounds;
      const delta = strip.webContents.getURL().endsWith("#bottom") ? b.y+b.height-d.y-d.height : b.x+b.width-d.x-d.width;
      assert.ok(Math.abs(delta) <= 1, "light must reach physical screen border: " + JSON.stringify({b,d}));
    }
    reduced = true;
    win.setBounds(near);
    await js('window.lastDock = null');
    nativeMove(); win.emit("moved");
    assert.ok(Math.abs(win.getBounds().x-area.x)<=1);
    await wait(80);
    assert.ok(await js('!window.lastDock'));
    assert.equal(BrowserWindow.getAllWindows().length, 1);
    const file = path.join(profile,"fixture.lrc");
    fs.writeFileSync(file,"[00:00]First\n[00:12]Second\n[00:13.50]Third\n[00:22]Fourth\n[00:30]Fifth\n[00:36]Sixth\n[00:42]Seventh");
    choose = () => ({canceled:false,filePaths:[file]});
    await js('importLrc.click()'); await until('currentState.lyrics.source === "Local LRC"');
    finishOnline(); await wait(80);
    assert.equal(await js('lyricsList.children[1].textContent'),"Second");
    // Seek while the list is in manual mode. A single click must settle,
    // then follow the next timestamp without another seek or wheel event.
    const beforeSeek = transport.length;
    await js('lyricsWindow.dispatchEvent(new WheelEvent("wheel",{deltaY:52,cancelable:true}))');
    assert.equal(await js('backToLive.hidden'),false);
    await js('lyricsList.children[1].click()'); await until('currentState.playback.progressMs === 12250');
    assert.equal(progress,12250);
    const following = index => `backToLive.hidden && manualLyricsTransform === null &&
      currentState.activeLyricIndex === ${index} && lyricsList.children[${index}].classList.contains("active") &&
      lyric.textContent === lyricsList.children[${index}].textContent`;
    await until(following(1));
    const settled = await js("lyricsList.style.transform");
    await wait(400);
    assert.equal(await js("lyricsList.style.transform"), settled);
    assert.deepEqual(transport.slice(beforeSeek), ["seek"]);
    progress = 13750;
    await until(following(2));
    assert.notEqual(await js("lyricsList.style.transform"), settled);
    assert.deepEqual(transport.slice(beforeSeek), ["seek"]);
    await js('timingButtons[1].click()'); await until('currentState.config.songOffsetMs === 250');
    await js('lyricsWindow.dispatchEvent(new WheelEvent("wheel",{deltaY:80,cancelable:true}))');
    assert.equal(await js('backToLive.hidden'),false);
    await until('backToLive.hidden');
    choose = () => ({canceled:true});
    await js('window.lyricsIsland.localLyrics("A","import")');
    assert.equal(await js('currentState.lyrics.source'),"Local LRC");
    let finishDialog;
    choose = () => new Promise(r => { finishDialog = r; });
    await js('importLrc.click()'); await wait(75);
    track = "B"; await js('window.lyricsIsland.saveConfig({})');
    await until('currentState.playback.uri === "B"');
    finishDialog({canceled:false,filePaths:[file]});
    await until('settingsMessage.textContent.includes("Song changed")');
    await until('currentState.lyrics.source === "Fixture"');
    fs.unlinkSync(file);
    track = "A"; await js('window.lyricsIsland.saveConfig({})');
    await until('currentState.lyrics.source === "Local LRC"');
    await js('removeLrc.click()'); await until('currentState.lyrics.source === "Fixture"');
    await js('setExpanded(false)'); await wait(400);
    assert.equal((await visible()).width,308);
    // Drive the actual pointer listeners while independently controlling the
    // desktop cursor reported to main. Assert bounds BEFORE releasing the drag.
    const realCursor = screen.getCursorScreenPoint;
    for (const expanded of [false, true]) {
      await js('window.lyricsIsland.saveConfig({snapEdges:false})');
      if (expanded) { await js('setExpanded(true)'); await wait(400); }
      const readGrip = () => js('(()=>{const r=document.querySelector('+
        JSON.stringify(expanded?".lyric-line.active":"#play")+').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()');
      const actionsBeforeDrag = transport.length;
      // Simulate cursor samples through the production drag IPC, independently of
      // the user's mouse. Check actual window bounds after releasing and regrabbing.
      const home = await visible();
      const base = {...home, x:area.x+100, y:area.y+100};
      let flickCursor;
      screen.getCursorScreenPoint = () => flickCursor;
      const phase = name => js('window.lyricsIsland.drag('+JSON.stringify(name)+',{x:20,y:20})');
      async function flick(stepX=32, stepY=0) {
        if (expanded) win.setBounds(base); else await movePill(base);
        flickCursor={x:base.x+20,y:base.y+20};
        await phase("start");
        for (let i=0;i<3;i++) {
          await wait(16);
          flickCursor={x:flickCursor.x+stepX,y:flickCursor.y+stepY};
          await phase("move");
        }
        await phase("end");
        return (await visible()).x;
      }
      reduced=false;
      const released=await flick();
      await wait(240);
      const landed=await visible();
      assert.ok(landed.x > released+8 && landed.x <= released+91,"fast release should coast briefly");
      assert.ok(Math.abs(landed.y-base.y)<=1 && Math.abs(landed.width-base.width)<=1);
      await flick(); await wait(30); await phase("start");
      const caught=win.getBounds(); await wait(240);
      assert.deepEqual(win.getBounds(),caught,"regrab cancels coast");
      await phase("cancel");
      {
        await js('window.lastDock=null;window.lyricsIsland.saveConfig({snapEdges:true})');
        const right = area.x+area.width-base.width;
        const bottom = area.y+area.height-base.height;
        const originalX = base.x, originalY = base.y;
        // Beyond even a max 90-DIP coast plus the ordinary 36-DIP snap.
        base.x = right-144-165;
        if (expanded) base.y = bottom-144-170;
        await flick(48,expanded?48:0);
        await until(expanded ? 'window.lastDock?.horizontal==="right" && window.lastDock.vertical==="bottom"'
          : 'window.lastDock?.horizontal==="right" && !window.lastDock.vertical');
        assert.ok(Math.abs((await visible()).x-right)<=1,"glide settles at work-area edge");
        if (expanded) assert.ok(Math.abs(win.getBounds().y-bottom)<=1,"diagonal throw attaches to both edges");
        await js('window.lastDock=null');
        await flick(48,expanded?48:0); await wait(30); await phase("start");
        const heldThrow=win.getBounds(); await wait(470);
        assert.deepEqual(win.getBounds(),heldThrow,"regrab interrupts long throw");
        assert.ok(await js('!window.lastDock'));
        await phase("cancel");
        base.x = originalX; base.y = originalY;
        await js('window.lyricsIsland.saveConfig({snapEdges:false})');
      }
      reduced=true;
      const instant=await flick(); await wait(100);
      assert.equal((await visible()).x,instant,"reduced motion never coasts");
      if (expanded) win.setBounds(base); else await movePill(base);
      const start = await visible();
      const grip = await readGrip();
      const local = {x:grip.x+win.getBounds().x-start.x, y:grip.y+win.getBounds().y-start.y};
      let cursor = {x:start.x+local.x,y:start.y+local.y};
      screen.getCursorScreenPoint = () => cursor;
      win.webContents.sendInputEvent({type:"mouseDown",button:"left",clickCount:1,...grip});
      await wait(100);
      cursor={x:cursor.x+20,y:cursor.y};
      win.webContents.sendInputEvent({type:"mouseMove",modifiers:["leftButtonDown"],x:grip.x+20,y:grip.y});
      await until('dragging');
      await wait(90);
      assert.ok(Math.abs((await visible()).x-start.x-20)<=1,"native pointer gesture moves the window");
      win.webContents.sendInputEvent({type:"mouseUp",button:"left",clickCount:1,...grip});
      await wait(100);
      assert.equal(transport.length,actionsBeforeDrag,"drag must not play/pause or seek");
      // Windows may discard injected pointer capture when the real mouse is
      // elsewhere. Exercise all long-distance moves with the same drag IPC.
      await js('window.lyricsIsland.drag("start",'+JSON.stringify(await readGrip())+')');
      const endX=area.x+area.width, endY=area.y+area.height;
      const midX=area.x+Math.floor(area.width/2), midY=area.y+Math.floor(area.height/2);
      for (const [x,y] of [[area.x,midY],[endX-1,midY],[midX,area.y],[midX,endY-1],
        [area.x,area.y],[endX-1,area.y],[area.x,endY-1],[endX-1,endY-1]]) {
        cursor = {x,y};
        // Dragging uses the logical layout size, not a DPI-rounded HWND readback.
        const size=expanded ? customSize : {width:308,height:63};
        const wantedX=Math.max(area.x,Math.min(x-local.x,endX-size.width));
        const wantedY=Math.max(area.y,Math.min(y-local.y,endY-size.height));
        await js('window.lyricsIsland.drag("move")');
        const b=await visible();
        assert.ok(b.x>=area.x && b.y>=area.y && b.x+b.width<=endX+1 && b.y+b.height<=endY+1, JSON.stringify(b));
        assert.ok(Math.abs(b.x-wantedX)<=1 && Math.abs(b.y-wantedY)<=1, JSON.stringify({b,wantedX,wantedY}));
      }
      await js('window.lyricsIsland.drag("end")');
      await wait(100);
      const clickGrip=await readGrip();
      win.webContents.sendInputEvent({type:"mouseDown",button:"left",clickCount:1,...clickGrip});
      win.webContents.sendInputEvent({type:"mouseUp",button:"left",clickCount:1,...clickGrip});
      await wait(130);
      assert.equal(transport.at(-1),expanded?"seek":"pause","ordinary click still activates the target");
      if (expanded) {
        reduced = false;
        await js('window.lastDock=null;window.lyricsIsland.saveConfig({snapEdges:true})');
        // Keep injected mouse capture local; the long-distance drag cases
        // above already exercise the entire monitor through the same IPC.
        win.setBounds({...customSize,x:midX-grip.x,y:area.y+65});
        cursor={x:midX,y:area.y+65+grip.y};
        await wait(150);
        win.webContents.sendInputEvent({type:"mouseDown",button:"left",clickCount:1,...grip}); await wait(40);
        cursor = {x:midX, y:area.y+grip.y+25};
        win.webContents.sendInputEvent({type:"mouseMove",modifiers:["leftButtonDown"],x:grip.x,y:grip.y-40});
        await wait(90);
        assert.ok(Math.abs(win.getBounds().y-area.y-25)<=1);
        win.webContents.sendInputEvent({type:"mouseUp",button:"left",clickCount:1,...grip});
        await until('window.lastDock?.vertical==="top"');
        assert.ok(Math.abs(win.getBounds().y-area.y)<=1);
      }
    }
    screen.getCursorScreenPoint = realCursor;
    reduced = true; // Exercise shape independently of the timed light overlay.
    const cx = area.x + Math.round((area.width-customSize.width)/2);
    const cy = area.y + Math.round((area.height-customSize.height)/2);
    const checkDock = async (size, expectedViewport, sx, sy, compact = false) => {
      const initial = {...size, x:sx<0?area.x+18:sx>0?area.x+area.width-size.width-18:cx,
        y:sy<0?area.y+18:sy>0?area.y+area.height-size.height-18:cy};
      if (compact) await movePill(initial); else win.setBounds(initial);
      nativeMove(); win.emit("moved"); await wait(310);
      const contacts = [sy<0,sx>0,sy>0,sx<0]; // clockwise from top
      const result = await js(`(()=>{try{
        const p=document.querySelector("#notchOutline path"), w=island.offsetWidth, h=island.offsetHeight;
        const contacts=${JSON.stringify(contacts)};
        const compact=${compact};
        if (!getComputedStyle(island).clipPath.startsWith("path(")) return "no silhouette";
        for(let i=0;i<4;i++){
          const horizontal=contacts[i<2?0:2],vertical=contacts[i===0||i===3?3:1];
          const inside=(u,v)=>{
            const point=p.ownerSVGElement.createSVGPoint();
            point.x=i===0||i===3?u:w-u; point.y=i<2?v:h-v;
            return p.isPointInFill(point);
          };
          if(horizontal && vertical){if(!inside(1,1))return "shared corner";}
          else if(horizontal){if(!inside(compact?4:7,.5)||inside(compact?4:12,compact?7:15)||!inside(compact?9:17,compact?15:30))return "horizontal shoulder";}
          else if(vertical){if(!inside(.5,compact?4:7)||inside(compact?7:15,compact?4:12)||!inside(compact?15:30,compact?9:17))return "vertical shoulder";}
          else if(inside(1,1))return "free corner";
        }
        // Verify the visible disks plus a small clearance, not just their centers.
        const origin=island.getBoundingClientRect(), point=p.ownerSVGElement.createSVGPoint();
        const checkNode=(el, rounded=false)=>{
          const rect=el.getBoundingClientRect(), style=getComputedStyle(el);
          if(rect.width<=0 || rect.height<=0)return el.id+" collapsed";
          const cssRadius=style.borderTopLeftRadius;
          const radius=rounded ? parseFloat(cssRadius)*(cssRadius.endsWith("%")?Math.min(rect.width,rect.height)/100:1) : 0;
          for(const hor of [-1,1]) for(const vert of [-1,1]) for(let a=0;a<=90;a+=15){
            const gap=compact?5:0;
            point.x=rect.x-origin.x+rect.width/2+hor*(rect.width/2-radius+(radius+gap)*Math.cos(a*Math.PI/180));
            point.y=rect.y-origin.y+rect.height/2+vert*(rect.height/2-radius+(radius+gap)*Math.sin(a*Math.PI/180));
            if(!p.isPointInFill(point))return el.id+" clipped";
          }
          return "";
        };
        const compactItems=island.classList.contains("mini")?["art"]:["art","track","lyric"];
        for(const id of compact?compactItems:["expandedArt","expandedTrack","expandedArtist","progressElapsed","progressDuration","status"]){
          const node=document.getElementById(id), problem=checkNode(node,["art","expandedArt"].includes(id));
          if(problem)return problem;
        }
        for(const btn of document.querySelectorAll(compact?".compact button":"#collapse,#resizeHandle,.expanded-controls button")){
          const rect=btn.getBoundingClientRect(), x=rect.x+rect.width/2, y=rect.y+rect.height/2;
          if(document.elementFromPoint(x,y)?.closest("button")!==btn)return btn.id+" blocked";
          for(let i=0;i<32;i++){
            const angle=i*Math.PI/16;
            point.x=x-origin.x+(rect.width/2+5)*Math.cos(angle);
            point.y=y-origin.y+(rect.height/2+5)*Math.sin(angle);
            if(!p.isPointInFill(point))return btn.id+" touches dock outline";
          }
        }
        return "ok"; } catch(e){return String(e);}
      })()`);
      assert.equal(result,"ok",JSON.stringify({sx,sy,result}));
      assert.deepEqual(await js('[innerWidth,innerHeight]'),expectedViewport);
    };
    for (const size of [customSize,{width:500,height:246}]) {
      win.setBounds({...size,x:cx,y:cy});
      await js('window.lyricsIsland.resizeExpanded('+JSON.stringify(size)+')');
      await wait(350);
      const expectedViewport = await js('[innerWidth,innerHeight]');
      await js('expandedTrack.textContent="Low Life (feat. The Weeknd)"; statusNode.textContent="Spotify on this PC - LRCLIB (cached)"');
      for (const [sx,sy] of [[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]])
        await checkDock(size,expectedViewport,sx,sy);
    }
    win.setBounds({...customSize,x:cx,y:cy});
    await js('window.lyricsIsland.resizeExpanded('+JSON.stringify(customSize)+')');
    nativeMove(); win.emit("moved");
    await until('!island.classList.contains("shaped") && getComputedStyle(island).clipPath==="none"');
    await fullTransition(false); await wait(350);
    assert.equal(await js('getComputedStyle(island).clipPath'),"none");
    const smallViewport=await js('[innerWidth,innerHeight]');
    for (const [sx,sy] of [[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]])
      await checkDock({width:308,height:63},smallViewport,sx,sy,true);
    await js('window.lyricsIsland.saveConfig({compactDisplay:"controls"})');
    await until('island.offsetWidth===196 && !island.getAnimations().length');
    const miniViewport = await js('[innerWidth,innerHeight]');
    await pointer("enter"); await wait(280);
    assert.equal(await js('island.offsetWidth'),196,"controls only ignores hover");
    await pointer("leave");
    for (const [sx,sy] of [[0,-1],[1,0],[0,1],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]])
      await checkDock({width:196,height:63},miniViewport,sx,sy,true);
    await js('window.lyricsIsland.saveConfig({compactDisplay:"adaptive"})');
    const leftX = await playX();
    await pointer("enter");
    await until('island.classList.contains("trailing") && island.offsetWidth===308');
    assert.ok(Math.abs(await playX()-leftX)<=1, "left docking keeps controls fixed");
    await fullTransition(true);
    await wait(600);
    const saved = JSON.parse(fs.readFileSync(path.join(profile,"config.json"), "utf8"));
    const position = saved.monitorPositions[saved.lastDisplayId];
    assert.ok(Math.abs(position.center - 98) <= 1 && Math.abs(position.top - (area.height - 63)) <= 1,
      "saving while expanded retains the docked mini position: " + JSON.stringify(position));
    await fullTransition(false);
    assert.ok(Math.abs((await visible()).x-area.x)<=1);
    assert.equal(await js('island.offsetWidth'),196);
    await js('window.lyricsIsland.saveConfig({compactDisplay:"lyrics"})');
    await until('island.offsetWidth===308');
    await movePill({x:cx,y:cy}); nativeMove(); win.emit("moved");
    await until('!island.classList.contains("shaped") && getComputedStyle(island).clipPath==="none"');
    await js('window.lyricsIsland.saveConfig({liquidGlass:false})');
    await until('!island.classList.contains("liquid-glass") && !liquidGlassInput.checked');
    console.log("PASS: Mini, Glance, expanded, hover and double-click; all edges and corners; shortcut, drag, snap, local lyrics, seek, scroll and fallback");
    app.quit();
  } catch (error) {console.error(error); app.exit(1);}
}));
require("../src/main/main");
