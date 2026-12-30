type ShaderPair = readonly [vertex: string, fragment: string];

/**
 * Submit all the programs for one surface together. A status query can block
 * on the driver, so leave it until just before the first program is needed.
 * The caller can prepare geometry or wait for its drawing in the meantime.
 */
export function linkPrograms(gl: WebGL2RenderingContext, sources: readonly ShaderPair[]) {
  const vertices = new Map<string, WebGLShader>();
  const fragments = new Map<string, WebGLShader>();
  const programs: WebGLProgram[] = [];
  let linked: boolean | undefined;

  function compile(type: number, source: string) {
    const cache = type === gl.VERTEX_SHADER ? vertices : fragments;
    const existing = cache.get(source);
    if (existing) return existing;
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    cache.set(source, shader);
    return shader;
  }

  function dispose() {
    if (linked === false) return;
    // Each batch owns its surface. A bound program outlives deleteProgram.
    if (linked && !gl.isContextLost()) gl.useProgram(null);
    linked = false;
    for (const program of programs) gl.deleteProgram(program);
  }

  function ready(): boolean {
    if (linked !== undefined) return linked;
    for (const program of programs) {
      if (gl.getProgramParameter(program, gl.LINK_STATUS)) continue;
      if (!gl.isContextLost()) {
        const shaders = gl.getAttachedShaders(program) ?? [];
        console.warn('WebGL link failed', gl.getProgramInfoLog(program), ...shaders.map((s) => gl.getShaderInfoLog(s)));
      }
      dispose();
      return false;
    }
    linked = true;
    return true;
  }

  try {
    for (const [vertex, fragment] of sources) {
      const vs = compile(gl.VERTEX_SHADER, vertex);
      const fs = compile(gl.FRAGMENT_SHADER, fragment);
      const program = vs && fs && gl.createProgram();
      if (!program) {
        dispose();
        return null;
      }
      programs.push(program);
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
    }
    for (const program of programs) gl.linkProgram(program);
    // Submit without waiting for a frame boundary or a blocking read.
    gl.flush();
  } finally {
    // Attached shaders stay alive until their last program is deleted.
    for (const shader of vertices.values()) gl.deleteShader(shader);
    for (const shader of fragments.values()) gl.deleteShader(shader);
  }
  return { programs, ready, dispose };
}
