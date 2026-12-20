// Freeze only the visible face. A Flutter screen contributes its already
// drawn pixels, never a second engine view or an offscreen running scene.
export function surface(shell, canvas) {
  const {width, height} = shell.getBoundingClientRect();
  const screen = shell.querySelector('.device-screen');
  const sample = screen.querySelector('.device-example');
  const skin = shell.cloneNode(false);
  skin.append(shell.querySelector('.phone-shell').cloneNode(true));
  const glass = screen.cloneNode(false);
  skin.append(glass);
  const prints = [];
  let capture;
  if (!sample.hidden) {
    glass.append(sample.cloneNode(true));
  } else {
    // Changing data-screen resizes the shell synchronously. Flutter paints
    // the new layout later. Never project the old bitmap onto the new face.
    const view = screen.querySelector('[data-aura-view]');
    const rect = view.getBoundingClientRect();
    const copy = document.createElement('canvas');
    copy.className = 'fold-print';
    glass.append(copy);
    prints.push(copy);
    let resizing = false;
    capture = () => {
      const source = view.querySelector('flt-glass-pane')?.shadowRoot?.querySelector('canvas');
      if (!source?.width || !source.height ||
          Math.abs(source.width - rect.width * devicePixelRatio) > 2 ||
          Math.abs(source.height - rect.height * devicePixelRatio) > 2) {
        resizing = true;
        return false;
      }
      // CanvasKit updates the backing size before presenting the first
      // bitmap at that size. Let that frame reach the compositor.
      if (resizing) {
        resizing = false;
        return false;
      }
      for (const print of prints) {
        print.width = source.width;
        print.height = source.height;
        print.getContext('2d').drawImage(source, 0, 0);
      }
      return true;
    };
    if (capture()) capture = undefined;
  }
  return { skin, width, height, stage:canvas.getBoundingClientRect().height, prints, capture };
}

// Sample the rigid transforms once, then let the browser run them together.
function poses(fn) {
  return Array.from({length:33}, (_, i) => {
    const t = i/32;
    return {transform:fn(t, Math.sin(t * Math.PI))};
  });
}

export function turn(canvas, shell, views, backward, done) {
  const motion = document.createElement('div');
  motion.className = 'device-motion ' + (views.duo ? 'duo-motion' : 'tablet-motion');
  motion.inert = true;
  motion.setAttribute('aria-hidden','true');
  shell.inert = true;
  canvas.append(motion);

  const animations = [];
  const timing = {duration: views.duo ? 960 : 820, fill:'both', direction:backward ? 'reverse' : 'normal',
    easing:'cubic-bezier(.38,.03,.24,1)'};
  function play(element, frames) { animations.push(element.animate(frames, timing)); }
  if (views.duo) foldDuo(motion, views, play);
  else rotatePad(motion, views, play);
  const a = views.duo ?? views.ipad;
  const b = views.cover ?? views.portrait;
  // Both inside leaves share the same paint. Stop sampling as soon as
  // the new frame arrives, or when the animation is interrupted.
  let frame;
  const pending = [a, b].filter(view => view.capture);
  function update() {
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].capture()) pending.splice(i, 1);
    }
    if (pending.length) frame = requestAnimationFrame(update);
  }
  if (pending.length) frame = requestAnimationFrame(update);
  if (a.stage !== b.stage) play(canvas, [{height:a.stage+'px'}, {height:b.stage+'px'}]);
  animations[0].onfinish = () => {
    if (animations[0].playState === 'finished') done();
  };
  return {
    // Follow the hinge in both directions, including its asymmetric easing.
    crossfade(before, after) {
      const [open, closed] = backward ? [after, before] : [before, after];
      play(open, [{opacity:1},{opacity:1,offset:.18},{opacity:0,offset:.56},{opacity:0}]);
      play(closed, [{opacity:0},{opacity:0,offset:.44},{opacity:1,offset:.82},{opacity:1}]);
    },
    reverse() { for (const animation of animations) animation.reverse(); },
    remove() {
      cancelAnimationFrame(frame);
      animations[0].onfinish = null;
      for (const animation of animations) animation.cancel();
      motion.remove();
      shell.inert = false;
    },
  };
}

// Both poses describe the very same frame. Keep its longest edge and lens
// aligned as the interface turns upright inside the rotating glass.
function rotatePad(motion, {ipad, portrait}, play) {
  const width = motion.clientWidth;
  const ratio = ipad.height / ipad.width;
  motion.append(ipad.skin, portrait.skin);
  for (const view of [ipad, portrait]) {
    const landscape = view === ipad;
    play(view.skin, poses((t,lift) => {
      const radians = t * Math.PI / 2;
      const x = Math.cos(radians), y = Math.sin(radians);
      const available = ipad.stage + (portrait.stage - ipad.stage) * t;
      const edge = Math.min(width / (x + ratio*y), available / (y + ratio*x),
        ipad.width + (portrait.height - ipad.width) * t);
      const scale = edge * (1 - .025 * lift) / (landscape ? ipad.width : portrait.height);
      return `translate(-50%,-50%) rotate(${90*t - (landscape ? 0 : 90)}deg) scale(${scale})`;
    }));
  }
  // The device stays opaque while the two layouts exchange places.
  play(portrait.skin, [{opacity:0,offset:0},{opacity:0,offset:.41},{opacity:1,offset:.59},{opacity:1,offset:1}]);
  play(ipad.skin, [{opacity:1,offset:0},{opacity:1,offset:.59},{opacity:0,offset:.7},{opacity:0,offset:1}]);
}

// The inside is one continuous screen, cut into two temporary views at the
// crease. The reverse of the moving leaf carries the outside display.
function foldDuo(motion, {duo, cover}, play) {
  motion.innerHTML = `<div class="duo-hinge">
    <div class="duo-leaf duo-base"><div class="duo-face"></div></div>
    <div class="duo-leaf duo-lid">
      <div class="duo-face duo-inside"></div><div class="duo-face duo-outside"></div>
      <i class="duo-edge"></i>
    </div>
  </div>`;
  const get = selector => motion.querySelector(selector);
  const right = get('.duo-base .duo-face');
  const left = get('.duo-inside');
  const back = get('.duo-outside');
  const otherHalf = duo.skin.cloneNode(true);
  const pixels = duo.prints[0];
  if (pixels) {
    const copy = otherHalf.querySelector('.fold-print');
    if (duo.capture) duo.prints.push(copy);
    else copy.getContext('2d').drawImage(pixels,0,0);
  }
  left.append(duo.skin);
  right.append(otherHalf);
  back.append(cover.skin);
  const w = duo.width / 2, h = duo.height;
  const depth = Math.max(3, h * .009);
  const sx = cover.width / w, sy = cover.height / h;
  motion.style.setProperty('--leaf-w', w + 'px');
  motion.style.setProperty('--leaf-h', h + 'px');
  motion.style.setProperty('--depth', depth + 'px');
  motion.style.perspective = h * 4.4 + 'px';
  cover.skin.style.transform = 'scale(' + 1/sx + ',' + 1/sy + ')';

  // A shared camera follows the hinge. Both leaves meet at the same axis.
  play(get('.duo-hinge'), poses((t, lift) => {
    const track = 1 - (1-t*t) ** 3.5;
    const zoom = 1 - .195 * lift;
    return `rotateX(${-4 * lift}deg) scale3d(${zoom * (1+(sx-1)*t)},${zoom * (1+(sy-1)*t)},1) ` +
      `translate3d(${-w * track / 2}px,0,${-depth*t}px)`;
  }));
  play(get('.duo-base'), poses((_, lift) => `rotateY(${-14 * lift}deg)`));
  play(get('.duo-lid'), poses((t, lift) => `rotateY(${180*t - 14*lift}deg)`));
  function light(face, kind, values) {
    const layer = document.createElement('i');
    layer.className = kind;
    face.append(layer);
    play(layer, values.map(([offset, opacity]) => ({offset, opacity})));
  }
  light(right, 'duo-shade', [[0,0],[.32,.16],[.64,.49],[1,.88]]);
  light(left, 'duo-shade', [[0,0],[.24,.08],[.56,.55],[1,1]]);
  light(back, 'duo-shade', [[0,1],[.57,.85],[.77,.32],[1,0]]);
  light(left, 'duo-glint', [[0,0],[.35,.42],[.55,0],[1,0]]);
  light(back, 'duo-glint', [[0,0],[.56,0],[.76,.55],[1,0]]);
  play(right, [{opacity:1,offset:0},{opacity:1,offset:.83},{opacity:0,offset:.975},{opacity:0,offset:1}]);
}
