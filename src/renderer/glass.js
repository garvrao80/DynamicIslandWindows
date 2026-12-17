// One transparent, event-driven lens below the text. Only local cover pixels
// enter the texture; remote artwork stays in the CSS layer (no CORS readback).
const glassLens = (() => {
  const canvas = document.querySelector("#glassLens");
  const shell = canvas.parentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const vertex = `#version 300 es
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform vec2 size, resolution, light;
    uniform float radius, floating;
    uniform sampler2D cover;
    out vec4 color;

    void main() {
      vec2 uv = gl_FragCoord.xy / resolution;
      uv.y = 1. - uv.y;
      vec2 p = size * (uv - .5);
      // Rounded-rectangle distance and outward normal in CSS pixels.
      vec2 q = abs(p) - .5 * size + radius;
      vec2 outside = max(q, 0.);
      float depth = max(0., radius - length(outside) - min(max(q.x, q.y), 0.));
      vec2 normal = sign(p) * outside / max(length(outside), .001);
      float bevel = 1. - smoothstep(0., min(14., radius*.5), depth);
      float rim = 1. - smoothstep(.25, 1.65, depth);
      vec2 bend = normal * bevel * bevel * min(21., size.y*.17) * floating;
      vec2 sampleAt = uv + bend / size;
      vec3 ink = texture(cover, sampleAt * vec2(1.52,.91) + vec2(.01,.04)).rgb;
      float falloff = 1. - smoothstep(.04, .84, sampleAt.x);
      float luminance = dot(ink, vec3(.2126,.7152,.0722));
      vec3 tint = max(vec3(0.), mix(vec3(luminance), ink, 1.45));
      vec3 surface = vec3(.071,.071,.08) + tint * falloff * .37;
      surface += .045 * (1. - uv.y);
      vec2 delta = (uv-light) * size;
      float beam = exp(-dot(delta,delta) / 14800.);
      float facing = dot(normal, normalize(vec2(-.72,-1.)));
      float glint = pow(abs(facing), 6.);
      float spec = .022 * beam + floating * (
        bevel * (.026 + .075*glint + beam*.065)
        + rim * (.085 + .37*glint + beam*.22)
        - .035 * exp(-abs(depth-2.) * .85));
      color = vec4(surface + spec, 1.);
    }`;

  function createRenderer(gl) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const location = name => gl.getUniformLocation(program, name);
    const size = location("size"), resolution = location("resolution");
    const radius = location("radius"), light = location("light"), floating = location("floating");
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const swatch = document.createElement("canvas");
    swatch.width = swatch.height = 7;
    const ctx = swatch.getContext("2d");
    return {
      upload(image) {
        ctx.fillStyle = "#191920";
        ctx.fillRect(0, 0, 7, 7);
        if (image?.src.startsWith("data:image/")) {
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(image, 0, 0, 7, 7);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, swatch);
      },
      draw(x, y) {
        const w = shell.offsetWidth, h = shell.offsetHeight;
        // Allocate once per transition, not once per frame. The shader still
        // computes the bevel and highlights from the visible glass size.
        const morph = shell.classList.contains("morphing");
        const bufferWidth = morph ? innerWidth : h === 63 ? Math.max(w, 308) : w;
        const bufferHeight = morph ? innerHeight : h;
        const scale = Math.min(devicePixelRatio, 2, 1600/bufferWidth, 960/bufferHeight);
        const width = Math.round(bufferWidth*scale), height = Math.round(bufferHeight*scale);
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(size, w, h);
        gl.uniform2f(resolution, width, height);
        gl.uniform2f(light, x, y);
        gl.uniform1f(radius, Math.min(h/2, parseFloat(getComputedStyle(shell).borderTopLeftRadius) || 31));
        // The docked outline has reverse corners. Its own SVG owns the rim.
        gl.uniform1f(floating, shell.classList.contains("shaped") ? 0 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }

  let renderer, cover, enabled = false, frame = 0;
  let x = .2, y = 0, targetX = x, targetY = y;
  function paint() {
    frame = 0;
    if (!enabled || !renderer) return;
    x += (targetX-x)*.24;
    y += (targetY-y)*.24;
    renderer.draw(x, y);
    if (Math.hypot(targetX-x, targetY-y) > .002) schedule();
  }
  function schedule() {
    if (enabled && renderer && !frame) frame = requestAnimationFrame(paint);
  }
  function refresh() {
    if (!enabled) return;
    try {
      if (!renderer) {
        const gl = canvas.getContext("webgl2", {antialias:false, depth:false, powerPreference:"low-power"});
        if (!gl || gl.isContextLost()) return;
        renderer = createRenderer(gl);
      }
      renderer?.upload(cover);
      schedule();
    } catch {
      // A blocked GPU or unusable image must never interrupt playback updates.
      renderer = null;
    }
    canvas.style.visibility = renderer ? "visible" : "hidden";
  }
  canvas.addEventListener("webglcontextlost", event => {
    event.preventDefault();
    renderer = null;
  });
  canvas.addEventListener("webglcontextrestored", refresh);
  new ResizeObserver(schedule).observe(shell);
  new MutationObserver(schedule).observe(shell, {attributes:true, attributeFilter:["class"]});
  shell.addEventListener("pointermove", event => {
    if (!enabled || !renderer || motion.matches || event.buttons) return;
    const rect = shell.getBoundingClientRect();
    targetX = (event.clientX - rect.left) / rect.width;
    targetY = (event.clientY - rect.top) / rect.height;
    schedule();
  });
  shell.addEventListener("pointerleave", () => {
    targetX = .2;
    targetY = 0;
    schedule();
  });
  return {
    enable(value) {
      if (enabled === value) return;
      enabled = value;
      shell.classList.toggle("liquid-glass", enabled);
      refresh();
    },
    setCover(image) {
      cover = image;
      refresh();
    }
  };
})();
