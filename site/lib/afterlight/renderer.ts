import { composition, names, projectX } from './catalog.ts';
import { vertexSource, fragmentSource } from './shaders.ts';
import { linkPrograms } from '../gl-programs.ts';

export type Drawing = ReturnType<typeof import('./drawings.js').draw>;
type Frame = {
  width: number;
  height: number;
  ratio: number;
  time: number;
  progress: number;
  ramp: Float32Array | null;
};
export interface Renderer {
  /** False if the graphics program could not link. */
  upload: (drawing: Drawing) => boolean;
  paint: (frame: Frame) => void;
  dispose: () => void;
}

// All artwork is accumulated on the gallery's cool-neutral 950 ground.
// CSS composites the finished image at its ambient brightness.
const ground = [18, 21, 36] as const;

export function webgl(gl: WebGL2RenderingContext): Renderer {
  const batch = linkPrograms(gl, [[vertexSource, fragmentSource]]);
  const program = batch?.programs[0];
  if (!batch || !program) throw new Error('Could not create the particle program');
  const uniform = (key: string) => gl.getUniformLocation(program, key);
  function locations() {
    return {
      time: uniform('time'), scene: uniform('scene'), intro: uniform('intro'), ratio: uniform('ratio'),
      view: uniform('view'), centre: uniform('centre'), anchor: uniform('anchor'), zoom: uniform('zoom'),
      edgeScale: uniform('edgeScale'), logo: uniform('logo'), useRamp: uniform('useRamp'), ramp: uniform('ramp[0]'),
    };
  }
  let uniforms: ReturnType<typeof locations> | undefined;
  let palette: Float32Array | null = null;
  const points = gl.createBuffer(),
    origins = gl.createBuffer(),
    profile = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, profile);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 1, 1, 0, gl.RGBA, gl.FLOAT, null);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(ground[0] / 255, ground[1] / 255, ground[2] / 255, 1);

  let art: Drawing;
  let usingOrigins = false;
  function attributes(buffer: WebGLBuffer | null, data: Float32Array, start: number, lanes: number) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < lanes; i++) {
      gl.vertexAttribPointer(start + i, 4, gl.FLOAT, false, lanes * 16, i * 16);
      gl.enableVertexAttribArray(start + i);
    }
  }
  function setOrigins(enabled: boolean) {
    if (enabled === usingOrigins) return;
    usingOrigins = enabled;
    for (const n of [3, 4]) {
      if (enabled) gl.enableVertexAttribArray(n);
      else gl.disableVertexAttribArray(n);
    }
  }
  return {
    upload(drawing) {
      // Let the worker build the drawing while the driver links its program.
      // Uniform lookups and useProgram can both wait for the link.
      if (!uniforms) {
        if (!batch.ready()) return false;
        gl.useProgram(program);
        uniforms = locations();
      }
      art = drawing;
      attributes(points, art.points, 0, 3);
      if (art.from) {
        attributes(origins, art.from, 3, 2);
        usingOrigins = true;
      } else {
        setOrigins(false);
        gl.bindBuffer(gl.ARRAY_BUFFER, origins);
        gl.bufferData(gl.ARRAY_BUFFER, 0, gl.STATIC_DRAW);
      }
      if (art.profile) {
        const full = art.name === 'shorebreak';
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, full ? gl.NEAREST : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, full ? gl.NEAREST : gl.LINEAR);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          full ? gl.RGBA32F : gl.RGBA16F,
          art.profile.length / 4,
          1,
          0,
          gl.RGBA,
          gl.FLOAT,
          art.profile,
        );
      }
      return true;
    },
    paint(frame) {
      const { time, scene, intro, ratio, view, centre, anchor, zoom, edgeScale, logo, useRamp, ramp } = uniforms!;
      const { width: w, height: h, progress } = frame;
      const at = composition(art.name, w, h);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (frame.ramp !== palette) {
        palette = frame.ramp;
        gl.uniform1i(useRamp, palette ? 1 : 0);
        if (palette) gl.uniform3fv(ramp, palette);
      }
      gl.uniform1f(time, frame.time);
      gl.uniform1f(intro, progress);
      gl.uniform1f(ratio, frame.ratio);
      gl.uniform1f(zoom, at.zoom);
      gl.uniform1f(edgeScale, at.edgeScale);
      gl.uniform2f(view, w, h);
      gl.uniform2f(centre, at.cx, at.cy);
      gl.uniform2f(anchor, at.x, at.y);
      setOrigins(progress < 1);
      if (progress < 1) {
        const start = composition('signature', w, h);
        gl.uniform3f(logo, start.cx, start.cy, start.zoom);
      }
      if (art.name === 'event-horizon' && progress > 0.43) {
        gl.uniform1i(scene, -1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.uniform1i(scene, names.indexOf(art.name));
      gl.drawArrays(gl.POINTS, 0, art.points.length / 12);
    },
    dispose() {
      gl.deleteBuffer(points);
      gl.deleteBuffer(origins);
      gl.deleteTexture(profile);
      batch.dispose();
    },
  };
}

// Canvas fallback. Only a change of drawing, endpoint or size costs a new bitmap.
export function still(ctx: CanvasRenderingContext2D): Renderer {
  let art: Drawing;
  return {
    upload(drawing) {
      art = drawing;
      return true;
    },
    dispose() {},
    paint(frame) {
      const word = frame.progress < 0.5 && art.from !== null;
      const p = word ? art.from! : art.points;
      const stride = word ? 8 : 12;
      const at = composition(word ? 'signature' : art.name, frame.width, frame.height);
      const { y: y0, cy, zoom } = at;
      const { width: w, height: h } = ctx.canvas;
      const { ratio } = frame;
      const image = ctx.createImageData(w, h);
      const bytes = image.data;
      const pixels = new Uint32Array(bytes.buffer);
      pixels.fill(0xff000000 | (ground[2] << 16) | (ground[1] << 8) | ground[0]);
      if (!word && art.name === 'event-horizon') {
        const x = projectX(at, 974) * ratio,
          y = ((384 - y0) * zoom + cy) * ratio,
          R = 148 * zoom * ratio;
        for (let v = Math.max(0, Math.ceil(y - R)); v < Math.min(h, y + R); v++) {
          const dx = Math.sqrt(Math.max(0, R * R - (v - y) ** 2));
          if (x + dx > 0 && x - dx < w)
            pixels.fill(0xff070302, v * w + Math.max(0, Math.ceil(x - dx)), v * w + Math.min(w, Math.ceil(x + dx)));
        }
      }
      for (let i = 0; i < p.length; i += stride) {
        const kind = p[i + 7]!,
          px = p[i]!,
          py = p[i + 1]!,
          size = p[i + 2]!;
        if (kind >= 54 && art.profile && py + size * 0.4 >= art.profile[Math.round(px) * 4]!) continue;
        const x = projectX(at, px) * ratio,
          y = ((py - y0) * zoom + cy) * ratio;
        const radius = Math.max(0.64, Math.min(34, size * zoom * ratio * 0.5));
        const soft = kind === 1 || kind === 55;
        for (let v = Math.max(0, Math.floor(y - radius)); v < Math.min(h, y + radius); v++)
          for (let u = Math.max(0, Math.floor(x - radius)); u < Math.min(w, x + radius); u++) {
            const dx = Math.abs(u + 0.5 - x) / radius,
              dy = Math.abs(v + 0.5 - y) / radius,
              d = dx * dx + dy * dy;
            if (d >= 1) continue;
            const falloff =
              kind === 2
                ? Math.max(0, 1 - Math.min(dx, dy) * 22) ** 3 * (1 - Math.max(dx, dy)) ** 2
                : (1 - d) ** (soft ? 3 : 1);
            const a = p[i + 3]! * falloff,
              off = (v * w + u) * 4,
              through = kind === 12 ? Math.max(0, 1 - 2 * a) : 1;
            for (let c = 0; c < 3; c++) {
              const base = p[i + 4 + c]!;
              const tint = frame.ramp ? 0.15 * base + 0.85 * frame.ramp[((i / stride) % 5) * 3 + c]! : base;
              bytes[off + c] = bytes[off + c]! * through + tint * a * 255;
            }
          }
      }
      ctx.putImageData(image, 0, 0);
    },
  };
}
