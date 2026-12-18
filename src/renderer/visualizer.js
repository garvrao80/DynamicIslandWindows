const silverWave = [216, 222, 232];

// Prefer a color that occupies a substantial part of the cover rather than
// a single highly saturated pixel (often a label or a logo).
function waveTint(pixels) {
  const bins = Array.from({length: 12}, () => ({weight: 0, rgb: [0, 0, 0]}));
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
    const high = Math.max(r, g, b), low = Math.min(r, g, b);
    const chroma = high - low;
    if (chroma < 12 || !pixels[i+3]) continue;
    const hue = high === r ? (g-b)/chroma
      : high === g ? 2 + (b-r)/chroma : 4 + (r-g)/chroma;
    const bin = bins[(Math.round(hue*2) + 12) % 12];
    // Suppress compression noise and faint casts on pale backgrounds.
    const weight = Math.sqrt(chroma) * Math.min(1, 2*chroma/high) * pixels[i+3]/255;
    bin.weight += weight;
    // Normalize the brightness so even deep navy produces a legible blue.
    for (let c = 0; c < 3; c++) {
      bin.rgb[c] += weight * (pixels[i+c] - low) / chroma;
    }
  }
  const best = bins.reduce((a,b) => a.weight >= b.weight ? a : b);
  if (!best.weight) return silverWave;
  // Keep nearly monochrome covers close to silver.
  const saturation = Math.min(1, best.weight / (pixels.length / 4));
  return best.rgb.map((sum, i) => {
    const vivid = 45 + 210 * sum/best.weight;
    return silverWave[i] + saturation * (vivid - silverWave[i]);
  });
}

// Both canvases use the same attack/release envelope. There is no idle loop:
// a pause, a hidden player or a silent output lets the last peaks dissolve.
function createSpectrumView(shell, bridge) {
  const mini = document.getElementById("miniSpectrum");
  const wide = document.getElementById("stereoSpectrum");
  const light = document.getElementById("soundLight");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const compactLevels = 24, fineBands = 24;
  const levels = new Float32Array(compactLevels + 2 * fineBands);
  let enabled = false, frame = 0, lastSample = 0, lastPaint = 0, target;
  let from = silverWave, to = silverWave, tint = silverWave, changedAt = 0;
  let colors = palette(silverWave);

  function palette(rgb) {
    const blend = amount => rgb.map(v => Math.round(v + (255 - v)*amount)).join(" ");
    return { glow: blend(0), body: blend(.18), light: blend(.53), glint: blend(.75) };
  }

  function setCover(image) {
    let next = silverWave;
    if (image && (image.src.startsWith("data:image/") || image.crossOrigin === "anonymous")) {
      // Sample once per decoded cover, never on an animation frame.
      try {
        const swatch = document.createElement("canvas");
        swatch.width = swatch.height = 16;
        const ctx = swatch.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, 0, 0, 16, 16);
        next = waveTint(ctx.getImageData(0, 0, 16, 16).data);
      } catch { /* Artwork that cannot be sampled still displays normally. */ }
    }
    shell.style.setProperty("--cover-tint", "rgb(" + next.map(Math.round).join(" ") + ")");
    from = tint;
    to = next;
    changedAt = performance.now();
    if (!frame) {
      tint = to;
      colors = palette(tint);
    }
  }

  function updateTint(now) {
    if (tint === to) return;
    const t = Math.max(0, Math.min(1, (now - changedAt) / 360));
    const mix = t*t*(3 - 2*t);
    tint = t === 1 ? to : from.map((v,i) => v + (to[i] - v)*mix);
    colors = palette(tint);
  }

  function surface(node) {
    const ctx = node.getContext("2d");
    let width = 0, height = 0;
    const observer = new ResizeObserver(([entry]) => {
      ({width, height} = entry.contentRect);
      const scale = Math.min(3, Math.max(2, devicePixelRatio));
      node.width = Math.round(width * scale);
      node.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    });
    observer.observe(node);
    return (draw, elapsed) => {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      draw(ctx, width, height, elapsed);
    };
  }
  const smallSurface = surface(mini);
  const largeSurface = surface(wide);

  function drawMini(ctx, w, h, elapsed) {
    const shade = ctx.createLinearGradient(0, h*.44, 0, h);
    shade.addColorStop(0, "transparent");
    shade.addColorStop(1, "rgb(5 5 12 / .83)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);
    drawThreads(ctx, elapsed, w*.06, w*.88, h*.76, h*.155);
  }

  function drawSilk(ctx, w, h, elapsed) {
    const span = (w - h) / 2 - 5;
    if (span < 6) return;
    const height = Math.min(h * .116, span * .24);
    for (let channel = 0; channel < 2; channel++) {
      const side = channel ? 1 : -1;
      const start = w/2 + side*(h/2 + 3);
      drawThreads(ctx, elapsed, start, side*span, h/2, height, channel);
    }
  }

  // Three phases for each stereo side and three for the compact mix.
  const phase = [0, 2.15, 4.05, .5, 2.45, 4.7, 0, 2.15, 4.05];
  function drawThreads(ctx, elapsed, start, span, y, height, channel = null) {
    const compact = channel === null;
    const samples = Math.ceil(Math.abs(span));
    const offset = compact ? 0 : compactLevels + channel*fineBands;
    const perThread = compact ? compactLevels/6 : fineBands/3;
    ctx.save();
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "lighter";
    for (let strand = 2; strand >= 0; strand--) {
      const first = offset + strand*perThread;
      let peak = 0, sum = 0;
      for (let i = first; i < first + perThread; i++) {
        // Keep a hard-panned note visible on the single compact wave.
        const level = compact ? Math.max(levels[i], levels[i + compactLevels/2]) : levels[i];
        peak = Math.max(peak, level);
        sum += level;
      }
      const energy = .6*peak + .4*sum/perThread;
      if (energy < .008) continue;
      const index = compact ? 6 + strand : channel*3 + strand;
      phase[index] = (phase[index] + elapsed * energy * (.008 + strand*.002)) % (Math.PI*2);
      const angle = phase[index];
      const amplitude = height * Math.sqrt(energy) * (1 - strand*.09);
      const ink = ctx.createLinearGradient(start, 0, start + span, 0);
      ink.addColorStop(0, `rgb(${colors.body} / .35)`);
      ink.addColorStop(.22, `rgb(${strand === 0 ? colors.glint : colors.body})`);
      ink.addColorStop(.56, `rgb(${strand === 1 ? colors.light : colors.glow})`);
      if (compact) ink.addColorStop(.79, `rgb(${colors.light})`);
      ink.addColorStop(1, `rgb(${colors.body} / .09)`);
      ctx.strokeStyle = ink;
      ctx.lineWidth = [1.24, .88, .72][strand];
      ctx.globalAlpha = Math.min(1, energy*5) * (.55 + .45*energy) * (1 - strand*.18);
      ctx.shadowColor = `rgb(${colors.glow} / .85)`;
      ctx.shadowBlur = strand === 0 ? 7 : 3;
      ctx.beginPath();
      for (let j = 0; j <= samples; j++) {
        const t = j/samples;
        // Gather all three strands together at the ends. The widest part
        // sits a little closer to the artwork, with no rigid silhouette.
        const envelope = Math.sin(Math.PI*t) ** .72 * (compact ? 1 : 1.25 - .55*t);
        const wave = Math.sin(t*(6.6 + strand*.52) - angle);
        const x = start + span*t;
        const dy = amplitude * envelope * wave;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y + dy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = lastPaint = lastSample = 0;
    levels.fill(0);
    light.style.removeProperty("--energy");
    shell.classList.remove("sounding");
  }

  function paint(now) {
    const dt = Math.max(1, Math.min(50, now - lastPaint));
    const fresh = now - lastSample < 100;
    lastPaint = now;
    let peak = 0;
    for (let i = 0; i < levels.length; i++) {
      const goal = fresh ? target[i]/255 : 0;
      const rising = goal > levels[i];
      const tau = i < compactLevels ? (rising ? 24 : 114) : (rising ? 16 : 86);
      levels[i] += (goal-levels[i]) * (1 - Math.exp(-dt/tau));
      peak = Math.max(peak, levels[i]);
    }
    if (peak < .012 && (!fresh || !target.some(Boolean))) return stop();
    updateTint(now);
    shell.classList.add("sounding");
    // Reuse the smoothed low bands from both channels. No second audio
    // capture or animation loop, and silence never generates a pulse.
    const right = compactLevels / 2;
    const bass = Math.max(levels[0], levels[1], levels[right], levels[right+1]);
    light.style.setProperty("--energy", (bass * .18).toFixed(2));
    if (shell.classList.contains("expanded-mode")) largeSurface(drawSilk, dt);
    else smallSurface(drawMini, dt);
    frame = requestAnimationFrame(paint);
  }

  motion.addEventListener("change", stop);
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  bridge.onSpectrum(packet => {
    if (!enabled || document.hidden || motion.matches || packet.length !== levels.length) return;
    if (!frame && !packet.some(Boolean)) return;
    target = packet;
    lastSample = performance.now();
    if (!frame) frame = requestAnimationFrame(paint);
  });

  return {
    setCover,
    enable(value) {
      enabled = value;
      if (!enabled && frame) stop();
    }
  };
}
