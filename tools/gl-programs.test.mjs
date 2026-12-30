// Run with node --test tools/gl-programs.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { linkPrograms } from '../site/lib/gl-programs.ts';
import { webgl } from '../site/lib/afterlight/renderer.ts';

// Record the synchronizing calls separately from ordinary GL commands. There
// is deliberately no getShaderParameter. A failed link supplies diagnostics.
function driver() {
  const events = [];
  const gl = {
    events,
    VERTEX_SHADER: 'vertex', FRAGMENT_SHADER: 'fragment', LINK_STATUS: 'status',
    createShader: type => ({ type }),
    shaderSource(shader, source) { shader.source = source; },
    compileShader(shader) { events.push('compile ' + shader.type); },
    createProgram: () => ({ shaders: [], ok: true }),
    attachShader(program, shader) { program.shaders.push(shader); },
    linkProgram() { events.push('link'); },
    flush() { events.push('flush'); },
    getProgramParameter(program, key) { events.push(key); return program.ok; },
    getAttachedShaders: program => program.shaders,
    getShaderInfoLog: shader => shader.source,
    getProgramInfoLog: () => 'link error',
    isContextLost: () => false,
    deleteProgram() { events.push('delete program'); },
    deleteShader() { events.push('delete shader'); },
    useProgram(program) { events.push(program ? 'use' : 'unbind'); },
    getUniformLocation() { events.push('uniform'); },
    createTexture: () => ({}), createBuffer: () => ({}),
    bindTexture() {}, texParameteri() {}, texImage2D() {}, enable() {}, blendFunc() {}, clearColor() {},
    bindBuffer() {}, bufferData() {}, vertexAttribPointer() {}, enableVertexAttribArray() {},
    deleteTexture() {}, deleteBuffer() {},
  };
  return gl;
}

test('a surface shares identical shader stages and submits every link before checking status', () => {
  const gl = driver();
  const batch = linkPrograms(gl, [['quad', 'glow'], ['dot', 'glow'], ['quad', 'cut']]);
  const [first, second, third] = batch.programs;
  assert.equal(first.shaders[0], third.shaders[0]);
  assert.equal(first.shaders[1], second.shaders[1]);
  assert.deepEqual(gl.events, [
    'compile vertex', 'compile fragment', 'compile vertex', 'compile fragment',
    'link', 'link', 'link', 'flush', ...Array(4).fill('delete shader'),
  ]);
  assert.ok(batch.ready());
  assert.ok(batch.ready());
  assert.equal(gl.events.filter(e => e === 'status').length, 3);
  batch.dispose();
  assert.ok(!batch.ready());
  assert.deepEqual(gl.events.slice(-4), ['unbind', ...Array(3).fill('delete program')]);
});

test('a failed link reports diagnostics and discards every program once', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const gl = driver();
  const batch = linkPrograms(gl, [['quad', 'glow'], ['quad', 'cut']]);
  batch.programs[1].ok = false;
  assert.equal(batch.ready(), false);
  batch.dispose();
  assert.deepEqual(warn.mock.calls[0].arguments.slice(1), ['link error', 'quad', 'cut']);
  assert.equal(gl.events.filter(e => e === 'delete program').length, 2);
});

test('a partial allocation releases its programs and shaders without blocking', () => {
  const gl = driver();
  const create = gl.createProgram;
  gl.createProgram = () => { gl.createProgram = () => null; return create(); };
  assert.equal(linkPrograms(gl, [['quad', 'glow'], ['quad', 'cut']]), null);
  assert.deepEqual(gl.events.slice(-4), ['delete program', ...Array(3).fill('delete shader')]);
  assert.ok(!gl.events.includes('status'));
});

test('Afterlight waits for the actual drawing to validate and bind the particle program once', () => {
  const gl = driver();
  const renderer = webgl(gl);
  assert.ok(gl.events.includes('link'));
  for (const action of ['status', 'use', 'uniform']) assert.ok(!gl.events.includes(action));
  const drawing = { points: new Float32Array(12), from: null };
  assert.ok(renderer.upload(drawing));
  const first = gl.events.slice();
  assert.ok(first.indexOf('status') < first.indexOf('use') && first.indexOf('use') < first.indexOf('uniform'));
  assert.ok(renderer.upload(drawing));
  assert.deepEqual(gl.events, first);
  renderer.dispose();
});

test('teardown or context loss before the worker answers never binds an invalid program', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const gl = driver();
  webgl(gl).dispose();
  assert.ok(!gl.events.includes('status'));
  const renderer = webgl(gl);
  gl.isContextLost = () => true;
  gl.getProgramParameter = () => false;
  assert.equal(renderer.upload({}), false);
  renderer.dispose();
  assert.ok(!gl.events.includes('use'));
  assert.equal(warn.mock.callCount(), 0);
});
