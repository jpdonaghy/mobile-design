import { indicator } from './indicator.js';
import { reveal, followRow } from '../choreography.ts';
import { departWild, restoreWild } from './passage.js';
import { fitDevice, profiles } from './profiles.js';
// Fit the destination frame before the browser takes its transition snapshot.
import './devices.js';

let detach;
function mount() {
  const root = document.querySelector('.wild');
  if (!root || detach) return;
  const list = root.querySelector('.wild-list');
  const rows = [...list.querySelectorAll('a')];
  const canvas = root.querySelector('.wild-canvas');
  const phone = canvas.querySelector('.wild-phone');
  const screen = phone.querySelector('.wild-screen');
  const host = screen.querySelector('[data-aura-view]');
  const { point } = indicator(root, screen, list);
  const abort = new AbortController();
  const { signal } = abort;
  let selected, frame, rendered;
  const schedule = () => { frame ||= requestAnimationFrame(measure); };
  function measure() {
    frame = 0;
    const { scene, boxes } = JSON.parse(host.dataset.partBoxes || '{}');
    if (scene !== host.dataset.scene || !boxes[host.dataset.slot]) {
      delete root.dataset.pointing;
      return;
    }
    const [x,y,w,h] = boxes[host.dataset.slot];
    const b = host.getBoundingClientRect();
    if (rendered && rendered !== scene) reveal(host, 'screen');
    rendered = scene;
    point(selected, {
      key: root.dataset.wildComponent,
      x: b.x + x*b.width, y: b.y + y*b.height, w: w*b.width, h: h*b.height,
    }, b.width / profiles[selected.dataset.wildDevice].width);
  }
  function fit() {
    fitDevice(canvas, phone, selected.dataset.wildDevice);
    schedule();
  }
  function select(row) {
    if (!row || row === selected) return;
    const { wildScene, wildSlot, wildDevice } = row.dataset;
    const resize = selected?.dataset.wildDevice !== wildDevice;
    selected?.removeAttribute('data-preview');
    selected?.removeAttribute('data-lit-part');
    selected = row;
    selected.dataset.preview = '';
    followRow(list, selected);
    phone.href = row.href;
    delete root.dataset.pointing;
    if (resize) {
      const {width, height} = profiles[wildDevice];
      host.dataset.screen = width + 'x' + height + ' full';
      phone.dataset.geometry = wildDevice;
      const plan = phone.querySelector('.phone-plan');
      if (plan) {
        plan.querySelector('.phone-width').textContent = width;
        plan.querySelector('.phone-height').textContent = height;
      }
      fit();
    }
    // Reuse the existing lazy view. Flutter sends the new scene's bounds after layout.
    host.dataset.scene = wildScene;
    host.dataset.slot = wildSlot;
    schedule();
  }
  const previous = restoreWild();
  select(rows.find(row => row.href === previous?.href) || rows[0]);
  if (previous) {
    list.scrollTop = previous.scroll;
    if (previous.keyboard) selected.focus({preventScroll:true});
    scrollTo({top: scrollY + root.getBoundingClientRect().top - previous.offset, behavior:'instant'});
    const restoreVariant = () => document.dispatchEvent(new CustomEvent('room:go', {detail:{id:previous.variant}}));
    if (document.documentElement.hasAttribute('data-wild-trip')) {
      document.addEventListener('astro:page-load', restoreVariant, {once:true, signal});
    } else queueMicrotask(restoreVariant);
  }
  list.addEventListener('pointerover', event => {
    if (event.pointerType !== 'touch') select(event.target.closest('a'));
  }, {signal});
  list.addEventListener('focusin', event => select(event.target.closest('a')), {signal});
  root.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link !== phone) select(link);
    departWild(selected, {
      href:selected.href, scroll:list.scrollTop, offset:root.getBoundingClientRect().top,
      keyboard:event.detail === 0, variant:document.querySelector('[data-room-view=stage]').dataset.variant,
    });
  }, {signal});
  list.addEventListener('scroll', schedule, {signal, passive:true});
  const resize = new ResizeObserver(fit);
  for (const item of [root, canvas, list]) resize.observe(item);
  const changes = new MutationObserver(schedule);
  changes.observe(host, {attributes:true, attributeFilter:['data-part-boxes']});
  changes.observe(document.documentElement, {attributes:true, attributeFilter:['data-presentation']});
  detach = () => {
    detach = null;
    abort.abort();
    resize.disconnect();
    changes.disconnect();
    cancelAnimationFrame(frame);
  };
}
document.addEventListener('astro:before-swap', () => detach?.());
document.addEventListener('astro:after-swap', () => {
  if (document.documentElement.hasAttribute('data-wild-trip')) mount();
});
document.addEventListener('astro:page-load', mount);
mount();
