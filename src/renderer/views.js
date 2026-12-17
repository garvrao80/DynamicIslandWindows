// Mini and Glance share one viewport. Only the full player needs a resize.
function createIslandViews(shell, compact, motion, bridge) {
  const panel = shell.querySelector(".expanded");
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  let policy, target = "mini", nativeView = "mini", sequence = 0;
  let inside = false, pressed = false, timer;
  let flights = [];
  let held = [];
  const rest = () => policy === "lyrics" ? "glance" : "mini";
  bridge.onMiniAnchor(anchor => shell.style.setProperty("--ax", anchor));

  function hover(delay = inside ? 150 : 400) {
    clearTimeout(timer);
    if (policy !== "adaptive" || pressed || target === "expanded" || nativeView === "expanded") return;
    const next = inside ? "glance" : "mini";
    if (target !== next) timer = setTimeout(() => change(next), delay);
  }

  // Match the two real elements rather than scaling a bitmap of the player.
  // The expanded panel has viewport dimensions even while the shell is small.
  function fly(opening, duration, anchor, source) {
    const parent = panel.getBoundingClientRect();
    const small = compact.getBoundingClientRect();
    const destinations = [panel.querySelector(".expanded-art"), panel.querySelector(".expanded-controls")];
    flights = destinations.map((element, i) => {
      const r = element.getBoundingClientRect();
      const s = source[i];
      const x = opening ? s.x : (innerWidth - small.width) * anchor.anchorX + s.x - small.x;
      const y = opening ? s.y : (innerHeight - small.height) * anchor.anchorY + s.y - small.y;
      const dx = x + s.width/2 - (r.x - parent.x + 1 + r.width/2);
      const dy = y + s.height/2 - (r.y - parent.y + 1 + r.height/2);
      const start = { transform: "translate(" + dx + "px," + dy + "px) scale(" + s.width/r.width + ")" };
      const end = { transform: "none" };
      return element.animate(opening ? [start,end] : [end,start], {
        duration, easing: "cubic-bezier(.2,.82,.24,1)"
      });
    });
    // Keep the moving artwork visible. Fade the rest of the player only
    // after it has room to appear, and clear it first on the return trip.
    for (const node of panel.querySelectorAll(".expanded-meta,.progress,.status,.lyric-panel,.close-button,.resize-handle")) {
      flights.push(node.animate(opening ? [{opacity:0},{opacity:1}] : [{opacity:1},{opacity:0}], {
        delay: opening ? 110 : 0, duration: opening ? 190 : 100, fill: "both"
      }));
    }
  }

  async function change(next) {
    if (next === target) return;
    clearTimeout(timer);
    const id = ++sequence;
    const previous = target;
    target = next;
    const opening = next === "expanded";
    const full = opening || previous === "expanded";
    const growing = opening || (next === "glance" && nativeView === "mini");
    const duration = opening ? (previous === "mini" ? 450 : 400)
      : full ? 360 : next === "glance" ? 320 : 280;
    const plan = await bridge.view(next, true);
    if (id !== sequence) return;
    if (!plan || (!full && pressed)) {
      target = previous;
      hover(100);
      return;
    }
    const before = shell.getBoundingClientRect();
    // Keep the existing pivot when reversing a partially completed transition.
    if (!opening && next !== nativeView) {
      shell.style.setProperty("--ax", plan.anchorX);
      shell.style.setProperty("--ay", plan.anchorY);
    }
    if (next === "glance" && !full) shell.classList.toggle("trailing", plan.trailing);
    const shifted = shell.getBoundingClientRect();
    if (!motion.matches && Math.abs(before.x - shifted.x) > 1) {
      shell.animate([{transform:"translateX(" + (before.x-shifted.x) + "px)"},{transform:"none"}],
        {duration:180, easing:"ease-out"});
    }
    if (growing && nativeView !== next) {
      const result = await bridge.view(next);
      if (result) nativeView = next;
      if (id !== sequence) return;
      if (!result) { target = previous; hover(100); return; }
      if (opening) {
        // Switch pivots together with the native resize, never before it.
        shell.style.setProperty("--ax", result.anchorX);
        shell.style.setProperty("--ay", result.anchorY);
        await frame();
        await frame();
        if (id !== sequence) return;
      }
    }

    for (const animation of flights) animation.cancel();
    flights = [];
    shell.style.setProperty("--morph-time", duration + "ms");
    if (full) {
      shell.classList.add("morphing");
      shell.classList.toggle("mini-target", opening ? previous === "mini" : next === "mini");
      if (!opening) shell.classList.remove("trailing", "settings-open");
    }
    const parts = [compact.querySelector(".art"), compact.querySelector(".controls")];
    const start = full && parts.map(node => node.getBoundingClientRect());
    shell.classList.toggle("mini", next === "mini");
    shell.classList.toggle("expanded-mode", opening);
    panel.inert = !opening;
    compact.inert = opening;
    if (full && !motion.matches && start[1].width) fly(opening, duration, plan, start);
    const animations = [shell, compact, panel].flatMap(node => node.getAnimations()).concat(flights);
    await Promise.allSettled(animations.map(a => a.finished));
    if (id !== sequence) return;
    if (!growing && nativeView !== next) {
      const result = await bridge.view(next);
      if (result) nativeView = next;
      if (id !== sequence) return;
      if (!result) {
        // A grab or a native glide has priority. Retry after it has settled.
        target = nativeView;
        shell.classList.toggle("mini", nativeView === "mini");
        hover(100);
        return;
      }
    }
    for (const animation of flights) animation.cancel();
    flights = [];
    shell.classList.remove("mini-target", "morphing");
    if (next !== "glance") shell.classList.remove("trailing");
  }

  shell.addEventListener("pointerenter", event => {
    if (event.pointerType === "touch") return;
    inside = true;
    hover();
  });
  shell.addEventListener("pointerleave", () => { inside = false; hover(); });
  return {
    configure(value) {
      if (value === policy) return;
      const first = !policy;
      policy = value;
      if (first) {
        target = nativeView = rest();
        shell.classList.add("initializing");
        shell.classList.toggle("mini", target === "mini");
        panel.inert = true;
        shell.getBoundingClientRect();
        shell.classList.remove("initializing");
      } else if (target !== "expanded") {
        change(rest());
      }
      hover();
    },
    hold(value) {
      pressed = value;
      if (pressed && !shell.classList.contains("morphing")) {
        held = [shell, compact.querySelector(".meta")].flatMap(node => node.getAnimations());
        for (const animation of held) animation.pause();
      } else if (!pressed) {
        for (const animation of held) if (animation.playState === "paused") animation.play();
        held = [];
      }
      hover();
    },
    expand(value) {
      inside = false;
      return change(value ? "expanded" : rest());
    }
  };
}
