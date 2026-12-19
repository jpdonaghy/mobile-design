// Start the gallery's existing Continuity journey at the selected component.
import { journey, prepareInk } from '../flight.js';
const $ = (sel,root=document) => root.querySelector(sel);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches ||
  document.documentElement.dataset.motion==='reduced' || document.hidden;
let pending, here, returning, trip;
const props = b => ({left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'});

// Nested visits keep only the return path, never a phone or its image.
const parentVisit = () => here && {from:here.from,path:here.path,id:here.id,title:here.title,
  example:here.example,variant:here.variant,wild:here.wild,parent:here.parent};

export function departWild(link, wild) {
  pending = {
    path:link.pathname, from:location.pathname, title:$('#room-name').textContent,
    wild, parent:parentVisit(),
  };
}

export function restoreWild() {
  if (!returning?.wild) return;
  const {wild} = returning;
  returning = null;
  return wild;
}

export const fromWild = () => !!here?.wild;

export function depart(link, focus, mark, device) {
  const id=link.dataset.part;
  const image=new Image();
  image.alt='';
  image.src=new URL('../../art/'+document.documentElement.dataset.presentation+'-'+id+'.webp',link.href).href;
  const bounds=focus.getBoundingClientRect();
  const visible = bounds.width>0 && bounds.height>0 && bounds.top<innerHeight && bounds.bottom>0;
  const sample=$('.device-example:not([hidden])',device);
  const room=$('[data-room-view=stage]',device);
  pending={
    path:link.pathname, from:location.pathname, id, image,
    title:$('.ft__title, #room-name').textContent, example:sample?.preview?.save?.(),
    variant:room?.dataset.variant, parent:parentVisit(),
    label:mark.getBoundingClientRect(), bounds:visible?bounds:link.getBoundingClientRect(),
    animate:!calm() && visible,
  };
  if (pending.animate) image.decode().then(()=>prepareInk(image)).catch(()=>{});
}

export function restoreComponent() {
  if (!returning?.variant) return;
  const {id,variant}=returning;
  returning=null;
  return {id,variant};
}

export function restorePart() {
  const visit=returning;
  returning=null;
  if (visit?.example) {
    const sample = $('.device-example');
    if (sample?.preview) sample.preview.restore?.(visit.example);
    else if (sample) sample.restoreState = visit.example;
  }
  return visit?.id;
}

function stop() {
  trip?.finish();
  trip=null;
  $('.ana-trip')?.remove();
  delete document.documentElement.dataset.anaLanding;
}
function waitForStage(host) {
  if (!host || host.dataset.lit || host.hasAttribute('data-aura-ready')) return;
  return new Promise(resolve=>{
    const observer=new MutationObserver(done);
    const timer=setTimeout(done,500);
    function done(){ clearTimeout(timer); observer.disconnect(); resolve(); }
    observer.observe(host,{attributes:true,attributeFilter:['data-aura-ready','data-lit']});
  });
}
async function arrive(visit) {
  const main=$('main');
  const title=$('h1:not(.demo-unseen)',main);
  const host=$('[data-room-view=stage]',main);
  const phone=host?.closest('.room-phone__card');
  if(!title || !phone || calm()) return stop();
  try {
    await Promise.all([waitForStage(host),Promise.race([visit.image.decode(),new Promise(r=>setTimeout(r,300))])]);
    if(!main.isConnected || here!==visit) return;
    if(calm() || !visit.image.naturalWidth || scrollY>8) return stop();
    const overlay=document.createElement('div');
    overlay.className='ana-trip';
    overlay.inert=true;
    overlay.innerHTML=`<div class="ana-veil"></div><div><div class="ana-print"></div></div>
      <span class="ana-mark"></span><div class="ana-flight"></div>`;
    const card=$('.ana-print',overlay), mark=$('.ana-mark',overlay);
    Object.assign(card.style,props(visit.bounds));
    card.append(visit.image);
    Object.assign(mark.style,props(visit.label));
    document.body.append(overlay);
    trip=journey({
      card,mark,host,phone,title,main,sky:$('.ana-veil',overlay),layer:$('.ana-flight',overlay),
      bars:[],info:main.querySelectorAll('.room-words > :not(h1), .room-phone__side, .room-phone__aura, .dock'),
    },false);
    delete document.documentElement.dataset.anaLanding;
    await trip.done;
  } catch (error) {
    console.warn('Continuity unavailable',error);
  } finally {
    if(here===visit) stop();
  }
}
// Let the browser carry one phone snapshot across the swap, in either direction.
let crossing;
document.addEventListener('astro:before-preparation',e=>{
  const back=e.navigationType==='traverse' && here?.wild && here.from===e.to.pathname;
  const forward=pending?.wild && pending.from===e.from.pathname && pending.path===e.to.pathname;
  if ((!forward && !back) || calm() || !document.startViewTransition || $('.device-motion')) return;
  const rect=$(back ? '.device-body' : '.wild-phone')?.getBoundingClientRect();
  if (!rect || rect.bottom < 0 || rect.top > innerHeight) return;
  crossing=e.signal;
  document.documentElement.dataset.wildTrip='';
  e.signal.addEventListener('abort',()=>endCrossing(e.signal),{once:true});
});
function endCrossing(signal) {
  if (signal !== crossing) return;
  crossing=null;
  delete document.documentElement.dataset.wildTrip;
}
document.addEventListener('astro:before-swap',e=>{
  stop();
  $('.ana-back')?.remove();
  const entry=pending?.path===e.to.pathname && pending.from===e.from.pathname ? pending : null;
  returning=here && here.from===e.to.pathname && e.navigationType==='traverse'?here:null;
  here=entry ?? returning?.parent ?? null;
  pending=null;
  if (crossing===e.signal) {
    e.newDocument.documentElement.dataset.wildTrip='';
    e.viewTransition.finished.then(()=>endCrossing(e.signal),()=>endCrossing(e.signal));
  }
  if(!entry?.animate || calm()) return;
  e.viewTransition.ready.catch(()=>{});
  e.viewTransition.skipTransition();
  e.newDocument.documentElement.dataset.anaLanding='';
  for(const el of e.newDocument.querySelectorAll('[data-room-view=tile]')) el.setAttribute('data-aura-lazy','');
});
document.addEventListener('astro:page-load',async()=>{
  // Room mounts its variant list on this same event.
  await Promise.resolve();
  if(!here || here.path!==location.pathname) return;
  if (here.id==='step-indicator' && here.bounds?.height>80) {
    document.dispatchEvent(new CustomEvent('room:go',{detail:{id:'list'}}));
  }
  const button=$('[data-search-return]').cloneNode(true);
  button.removeAttribute('data-search-return');
  button.classList.add('ana-back');
  button.hidden=false;
  button.setAttribute('aria-label','Back to '+here.title);
  button.title='Back to '+here.title+' (Esc)';
  button.onclick=()=>history.back();
  $('.gc-masthead').append(button);
  if(here.animate) void arrive(here);
});
document.addEventListener('keydown',e=>{
  if(here && e.key==='Escape' && !e.defaultPrevented && !e.repeat && !$('dialog[open],:popover-open') &&
      !e.target.closest('input,textarea,[contenteditable]')) {
    e.preventDefault();
    history.back();
  }
});
window.addEventListener('resize',stop);
