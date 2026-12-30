import { FORM, PRINT, VERTEX } from "./shaders";

/**
 * The light: a solid turning on itself, printed in characters over its own
 * glow. Two small shader passes, no library. Everything on the page that is
 * soft is drawn here; everything sharp is DOM on top.
 */
export const SHAPES = ["star", "mark"] as const;
export type Shape = (typeof SHAPES)[number];

export type Box = { left: number; top: number; right: number; bottom: number };

export type Scene = {
  /** Centre and overall size, in CSS pixels. */
  x: number;
  y: number;
  unit: number;
  shape: Shape;
  /** How present the dark bodies behind the light are, 0–1. */
  bodies: number;
  /** Where words are. Dark bodies and shine thin out before they reach them. */
  clearing: Box;
  /** The nav's words. The glass goes quiet around them. */
  nav: Box;
  dark: boolean;
  /** false holds one finished frame. */
  moving: boolean;
};

export type LightField = {
  set: (patch: Partial<Scene>) => void;
  /** Pointer in CSS pixels, or null when there is nothing to focus. */
  look: (point: { x: number; y: number } | null) => void;
  dispose: () => void;
};

const MAX_PIXELS = 2_400_000;
const INTRO_MS = 3200;
/** Nothing here moves fast enough to need more. */
const IDLE_FRAME_MS = 1000 / 30;
const LENS_SETTLE_MS = 1600;
/** A full turn takes about two and a half minutes. */
const RADIANS_PER_MS = 0.00004;
/** How long a character takes to become the next one. */
const CHARACTER_MS = 900;
/** The angle a still frame is held at. */
const RESTING_ANGLE = 0.5;
const CELL = { width: 7, height: 12 };
/** One character, from nothing to full size. The light is all lambda. */
const GLYPH = "λ";
const SIZES = 12;

function drawGlyphs(width: number, height: number): HTMLCanvasElement {
  const sheet = document.createElement("canvas");
  sheet.width = width * SIZES;
  sheet.height = height;
  const pen = sheet.getContext("2d");
  if (pen) {
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, sheet.width, height);
    pen.fillStyle = "#fff";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    for (let i = 1; i < SIZES; i++) {
      const full = i / (SIZES - 1);
      pen.font = `700 ${height * (0.5 + 0.55 * full)}px ui-monospace, Menlo, Consolas, monospace`;
      pen.globalAlpha = 0.45 + 0.55 * full;
      pen.fillText(GLYPH, (i + 0.5) * width, height * 0.52);
    }
  }
  return sheet;
}

function link(gl: WebGLRenderingContext, fragmentSource: string): WebGLProgram | null {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  return program;
}

/**
 * Asking for the link status blocks the main thread until the driver is done,
 * which on a first visit is over 100 ms. Let it finish on its own first.
 */
async function linked(gl: WebGLRenderingContext, program: WebGLProgram) {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel) {
    while (!gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      await new Promise((resolve) => setTimeout(resolve, 16));
    }
  }
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return true;
  if (process.env.NODE_ENV !== "production") {
    console.error(
      gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join("\n") ||
        gl.getProgramInfoLog(program),
    );
  }
  return false;
}

/** Resolves to null when the machine can't draw this comfortably; a CSS frame stays up instead. */
export async function createLightField(
  canvas: HTMLCanvasElement,
  initial: Scene,
  onLost: () => void,
): Promise<LightField | null> {
  const context = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return null;
  const gl = context;

  const formProgram = link(gl, FORM);
  const printProgram = link(gl, PRINT);
  if (!formProgram || !printProgram) return null;
  if (!(await linked(gl, formProgram)) || !(await linked(gl, printProgram))) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const locations = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const at = (program: WebGLProgram, name: string) => {
    let known = locations.get(program);
    if (!known) locations.set(program, (known = new Map()));
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
    return known.get(name) ?? null;
  };

  const makeTexture = (unit: number, filter: number) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  makeTexture(1, gl.NEAREST);
  /* the form as it is and as it was, swapping places every frame */
  const forms = [0, 2].map((unit) => ({
    unit,
    texture: makeTexture(unit, gl.LINEAR),
    target: gl.createFramebuffer(),
  }));
  let blank = true;

  const scene = { ...initial };
  let view = { width: 0, height: 0, scale: 1 };
  let cell = { width: 1, height: 1 };
  let grid = { columns: 1, rows: 1 };
  let shade = scene.dark ? 1 : 0;
  let lens = { x: 0, y: 0 };
  let lensTarget: { x: number; y: number } | null = null;
  let lensOn = 0;
  let lensMovedAt = -Infinity;
  let elapsed = 0;
  let startedAt = 0;
  let last = 0;
  let raf = 0;
  let disposed = false;

  function draw(now: number) {
    raf = 0;
    if (disposed || !view.width) return;
    if (!startedAt) startedAt = now;
    const { moving } = scene;
    const shadeTarget = scene.dark ? 1 : 0;
    const intro = moving ? Math.min((now - startedAt) / INTRO_MS, 1) : 1;
    const awake =
      intro < 1 || now - lensMovedAt < LENS_SETTLE_MS || shade !== shadeTarget;

    if (moving && !awake && now - last < IDLE_FRAME_MS - 2) {
      schedule();
      return;
    }

    const dt = Math.min(now - (last || now), 100);
    last = now;
    if (moving) elapsed += dt;

    /* frame-rate independent easing, so 60 and 120 Hz feel the same */
    const ease = (ms: number) => (moving ? 1 - Math.exp(-dt / ms) : 1);
    if (lensTarget) {
      lens.x += (lensTarget.x - lens.x) * ease(240);
      lens.y += (lensTarget.y - lens.y) * ease(240);
    }
    lensOn += ((lensTarget ? 1 : 0) - lensOn) * ease(380);
    shade += (shadeTarget - shade) * ease(70);
    if (Math.abs(shade - shadeTarget) < 0.004) shade = shadeTarget;

    const { width, height, scale } = view;
    const x = scene.x * scale;
    const y = (height - scene.y) * scale;
    const unit = scene.unit * scale;
    const box = scene.clearing;
    const { nav } = scene;

    forms.reverse();
    const [form, before] = forms;
    gl.useProgram(formProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, form.target);
    gl.viewport(0, 0, grid.columns, grid.rows);
    const f = (name: string) => at(formProgram!, name);
    gl.uniform2f(f("uCell"), cell.width, cell.height);
    gl.uniform1i(f("uBefore"), before.unit);
    gl.uniform2f(f("uGrid"), grid.columns, grid.rows);
    gl.uniform1f(f("uEase"), blank ? 1 : ease(CHARACTER_MS));
    blank = false;
    gl.uniform2f(f("uAt"), x, y);
    gl.uniform1f(f("uUnit"), unit);
    gl.uniform1f(f("uSpin"), RESTING_ANGLE + elapsed * RADIANS_PER_MS);
    gl.uniform1f(f("uShape"), SHAPES.indexOf(scene.shape));
    gl.uniform1f(f("uTime"), elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.useProgram(printProgram);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const u = (name: string) => at(printProgram!, name);
    gl.uniform1i(u("uForm"), form.unit);
    gl.uniform1i(u("uGlyphs"), 1);
    gl.uniform2f(u("uRes"), canvas.width, canvas.height);
    gl.uniform2f(u("uAt"), x, y);
    gl.uniform2f(u("uLens"), lens.x * scale, (height - lens.y) * scale);
    gl.uniform2f(u("uCell"), cell.width, cell.height);
    gl.uniform2f(u("uGrid"), grid.columns, grid.rows);
    gl.uniform4f(u("uCopy"), box.left * scale, (height - box.bottom) * scale, box.right * scale, (height - box.top) * scale);
    gl.uniform4f(u("uNav"), nav.left * scale, (height - nav.bottom) * scale, nav.right * scale, (height - nav.top) * scale);
    gl.uniform1f(u("uScale"), scale);
    gl.uniform1f(u("uUnit"), unit);
    gl.uniform1f(u("uDark"), shade);
    gl.uniform1f(u("uFocus"), 1 - Math.pow(1 - intro, 4));
    gl.uniform1f(u("uTime"), elapsed);
    gl.uniform1f(u("uLensOn"), lensOn);
    gl.uniform1f(u("uSide"), scene.x > width * 0.6 ? -1 : 1);
    gl.uniform1f(u("uBodies"), scene.bodies);
    gl.uniform1f(u("uRamp"), SIZES);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (moving) schedule();
  }

  function schedule() {
    if (!raf && !disposed && document.visibilityState === "visible") {
      raf = requestAnimationFrame(draw);
    }
  }

  const observer = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(MAX_PIXELS / (width * height)));
    view = { width, height, scale };
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);

    /* whole device pixels per character, or the type goes soft */
    cell = { width: Math.round(CELL.width * scale), height: Math.round(CELL.height * scale) };
    grid = { columns: Math.ceil(canvas.width / cell.width), rows: Math.ceil(canvas.height / cell.height) };
    gl.activeTexture(gl.TEXTURE1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawGlyphs(cell.width, cell.height));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    for (const { unit, texture, target } of forms) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, grid.columns, grid.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    }
    blank = true;

    /* resizing clears the canvas, so repaint in the same frame */
    cancelAnimationFrame(raf);
    draw(performance.now());
  });
  observer.observe(canvas);

  const onVisibility = () => {
    last = 0;
    schedule();
  };
  const onContextLost = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    onLost();
  };
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onContextLost);

  return {
    set: (patch) => {
      if (patch.moving !== undefined && patch.moving !== scene.moving) last = 0;
      if (patch.moving === false) lensTarget = null;
      Object.assign(scene, patch);
      schedule();
    },
    look: (point) => {
      if (!scene.moving) return;
      if (point && !lensTarget && lensOn < 0.05) lens = { ...point };
      lensTarget = point;
      lensMovedAt = performance.now();
      schedule();
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
