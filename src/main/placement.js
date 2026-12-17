const compactSize = { width: 308, height: 63 };
const miniSize = { width: 196, height: 63 };
const clamp = (v, max) => Math.max(0, Math.min(v, max));

// Pre-position the hover viewport without changing the visible pill's bounds.
// Only the mini rectangle should accept clicks while the rest is transparent.
function hoverFrame(mini, area) {
  const extra = compactSize.width - miniSize.width;
  const offset = mini.x - area.x >= extra + 2 ? extra : 0;
  return {
    bounds: { ...compactSize, x: mini.x - offset, y: mini.y },
    region: { ...miniSize, x: offset, y: 0 }
  };
}

function contain(bounds, area) {
  const width = Math.min(bounds.width, area.width);
  const height = Math.min(bounds.height, area.height);
  return { width, height, x: area.x + clamp(bounds.x - area.x, area.width - width),
    y: area.y + clamp(bounds.y - area.y, area.height - height) };
}

// Store the horizontal center and top relative to the monitor's usable area.
function remember(bounds, area) {
  return { center: bounds.x - area.x + bounds.width / 2, top: bounds.y - area.y };
}

function restore(size, area, saved) {
  const center = Number.isFinite(saved?.center) ? saved.center : area.width / 2;
  const top = Number.isFinite(saved?.top) ? saved.top : 18;
  return contain({ ...size, x: area.x + Math.round(center - size.width / 2), y: area.y + top }, area);
}

function snap(bounds, area, threshold = 36) {
  const axis = (v, first, last) => {
    const nearest = Math.abs(v - first) <= Math.abs(v - last) ? first : last;
    return Math.abs(v - nearest) <= threshold ? nearest : v;
  };
  return { ...bounds, x: axis(bounds.x, area.x, area.x + area.width - bounds.width),
    y: axis(bounds.y, area.y, area.y + area.height - bounds.height) };
}

// Ease in for most of the pull, then settle at zero velocity without overshoot.
function snapProgress(t) {
  const u = clamp(t, 1);
  return u ** 3 * (4 - 3 * u);
}

// Return both the native footprint and the point the CSS morph should hold
// still. A transient glance grows away from the transport, never under it.
function planView(from, area, size, pin, preferred) {
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const atLeft = from.x <= area.x + 1;
  const atRight = from.x + from.width >= right - 1;
  const atBottom = from.y + from.height >= bottom - 1;
  const dx = from.width - size.width, dy = from.height - size.height;
  const left = pin === "left" || (!pin && atLeft);
  const x = left ? from.x : pin === "right" || atRight ? from.x + dx : from.x + Math.round(dx/2);
  const bounds = contain(preferred || { ...size, x, y: from.y + (atBottom ? dy : 0) }, area);
  return {
    bounds,
    anchorX: dx ? clamp((bounds.x - from.x) / dx, 1) : .5,
    anchorY: dy ? clamp((bounds.y - from.y) / dy, 1) : 0
  };
}

// Keep the full-size drawing surface under the pill. Anchor a transient
// Glance to its Mini so hovering never changes the origin of the surface.
function playerFrame(pill, area, size, pin) {
  const base = pin ? planView(pill, area, miniSize, pin).bounds : pill;
  const bounds = planView(base, area, size).bounds;
  const region = { ...pill, x: pill.x - bounds.x, y: pill.y - bounds.y };
  return { bounds, region };
}

module.exports = { compactSize, miniSize, hoverFrame, playerFrame, planView, contain, remember, restore, snap, snapProgress };
