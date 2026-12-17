// All views share one viewport; only the visible surface changes size.
function createIslandViews(shell, compact, motion, bridge) {
  const panel = shell.querySelector(".expanded");
  let policy, target = "mini", nativeView = "mini", sequence = 0;
  let inside = false, pressed = false, timer;
  let flights = [];
  let held = [];
  const rest = () => policy === "lyrics" ? "glance" : "mini";
  let pillAnchor = 0;
  bridge.onPillFrame(({x, y, anchor}) => {
    shell.style.setProperty("--pill-x", x + "px");
    shell.style.setProperty("--pill-y", y + "px");
    pillAnchor = anchor;
    if (target === "mini" && !shell.classList.contains("morphing")) {
      shell.style.setProperty("--ax", anchor);
    }
  });

  function hover(delay = inside ? 150 : 400) {
    clearTimeout(timer);
    if (policy !== "adaptive" || pressed || target === "expanded" || nativeView === "expanded") return;
    const next = inside ? "glance" : "mini";
    if (target !== next) timer = setTimeout(() => change(next), delay);
  }

  // Measure the live pill: a double-click can land halfway through hover.
  // The same pivot and timing drive the outline, artwork and transport.
  function morph(opening, duration, plan) {
    const small = opening ? shell.getBoundingClientRect() : plan;
    const compactParts = [compact.querySelector(".art"), compact.querySelector(".controls")];
    const largeParts = [panel.querySelector(".expanded-art"), panel.querySelector(".expanded-controls")];
    const measure = nodes => nodes.map(node => node.getBoundingClientRect());
    const from = measure(opening ? compactParts : largeParts);
    const pivot = (offset, span) => span > 0 ? Math.max(0, Math.min(1, offset / span)) : 0;
    shell.style.setProperty("--ax", pivot(small.x, innerWidth - small.width));
    shell.style.setProperty("--ay", pivot(small.y, innerHeight - small.height));
    shell.style.setProperty("--small-width", (shell.classList.contains("trailing") && opening
      ? compact.offsetWidth : small.width - 2) + "px");
    shell.classList.add("morphing");
    if (!opening) shell.classList.remove("trailing", "settings-open");
    shell.classList.toggle("mini", !opening && target === "mini");
    shell.classList.toggle("expanded-mode", opening);
    if (motion.matches) return;
    const to = measure(opening ? largeParts : compactParts);
    const easing = getComputedStyle(shell).getPropertyValue("--morph-ease").trim();
    function animate(node, frames, time = duration, delay = 0) {
      const animation = node.animate(opening ? frames : frames.slice().reverse(),
        { duration: time, delay, easing, fill: "both" });
      flights.push(animation);
    }
    const smallBox = { width: small.width + "px", height: small.height + "px" };
    const fullBox = { width: innerWidth + "px", height: innerHeight + "px" };
    if (!shell.classList.contains("shaped")) {
      smallBox.borderRadius = "32px";
      fullBox.borderRadius = "clamp(24px, 5vw, 31px)";
    }
    animate(shell, [smallBox, fullBox]);
    largeParts.forEach((node, i) => {
      const s = opening ? from[i] : to[i], r = opening ? to[i] : from[i];
      if (!s.width || !r.width) return;
      const dx = s.x + s.width/2 - r.x - r.width/2;
      const dy = s.y + s.height/2 - r.y - r.height/2;
      animate(node, [
        { transform: "translate(" + dx + "px," + dy + "px) scale(" + s.width/r.width + ")" },
        { transform: "none" }
      ]);
    });
    const handoff = 85;
    const delay = opening ? 0 : duration - handoff;
    const fade = [{opacity:0}, {opacity:1}];
    animate(compact, fade.slice().reverse(), handoff, delay);
    animate(panel, fade, handoff, delay);
    for (const node of panel.querySelectorAll(".expanded-meta,.progress,.status,.lyric-panel,.close-button,.resize-handle")) {
      animate(node, fade, opening ? 175 : 95, opening ? 130 : 0);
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
    if (!full && next !== nativeView) {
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
    }

    for (const animation of flights) animation.cancel();
    flights = [];
    shell.style.setProperty("--morph-time", duration + "ms");
    if (full) {
      morph(opening, duration, plan);
    } else {
      shell.classList.toggle("mini", next === "mini");
    }
    panel.inert = !opening;
    compact.inert = opening;
    const animations = full ? flights : shell.getAnimations();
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
    if (full && !opening) {
      shell.style.setProperty("--ax", next === "mini" ? pillAnchor : 0);
      shell.style.setProperty("--ay", 0);
    }
    shell.classList.remove("morphing");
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
