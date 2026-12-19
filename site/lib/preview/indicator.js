// Shared by the feature and component inspectors. Geometry is in viewport pixels.
const $ = (selector, host) => host.querySelector(selector);
const box = el => el.getBoundingClientRect();
let serial = 0;

export function indicator(ft, screen, section) {
  const lens = document.createElement('div');
  lens.className = 'ana-lens';
  lens.innerHTML = `<div class="ana-focus"><i></i><i></i><i></i><i></i><span></span></div>`;
  screen.append(lens);
  const focus = $('.ana-focus',lens);
  const line = document.createElementNS('http://www.w3.org/2000/svg','svg');
  line.classList.add('ana-wire');
  line.setAttribute('aria-hidden','true');
  const beam = 'beam-light-' + ++serial;
  line.style.setProperty('--ana-beam', 'url(#' + beam + ')');
  line.innerHTML = `<defs><linearGradient id="${beam}" gradientUnits="userSpaceOnUse" x1="0%" x2="100%">
    <stop stop-color="var(--prism-secondary)"/><stop offset=".55" stop-color="var(--beam)"/>
    <stop offset="1" stop-color="var(--prism-source)"/></linearGradient></defs><path class="ana-under"/><path class="ana-stroke" pathLength="1"/>
    <path class="ana-trace" pathLength="1"/><circle class="ana-source" r="2.6"/>
    <circle class="ana-end" r="5"/><circle class="ana-dot" r="1.9"/>`;
  ft.append(line);
  const px = n => n.toFixed(2)+'px';
  const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion==='reduced';

  function point(row, g, scale, lanes = [], animate = true) {
    const key = g.key;
    const changed = key !== ft.dataset.pointing;
    const a=box(screen), b=box(ft);
    const old=section.querySelector('[data-lit-part]');
    if (old!==row) { old?.removeAttribute('data-lit-part'); row.dataset.litPart=''; }
    const origin=box(row);
    const clip=box(section);
    line.style.visibility = origin.top+origin.height/2 < clip.top || origin.top+origin.height/2 > clip.bottom ? 'hidden' : 'visible';
    const x=Math.max(2,g.x-a.x), y=Math.max(2,g.y-a.y);
    const w=Math.min(a.width-2-x,g.w), h=Math.min(a.height-2-y,g.h);
    const round = key==='avatar' || key==='badge' ? h/2 : Math.min(17,h*.24,Math.max(7,w*.055));
    Object.assign(focus.style,{left:px(x),top:px(y),width:px(w),height:px(h),borderRadius:px(round)});
    const label=$('span',focus);
    const padding=(g.pad || 0)*2;
    label.textContent=Math.round((g.w-padding)/scale)+' × '+Math.round((g.h-padding)/scale);
    label.style.top = y>25 ? '-20px' : 'calc(100% + 4px)';
    label.style.right = w<80 && x<90 ? 'auto' : '0';
    const startX=origin.right-b.x-10, startY=origin.y-b.y+origin.height/2;
    // Set the five-pixel marker against the outside edge so it never masks the first letter.
    const endX=a.left-b.x+x-5, endY=a.top-b.y+y+h/2;
    const gap=Math.max(20,endX-startX);
    const glow=$('linearGradient',line);
    glow.setAttribute('x1',startX);
    glow.setAttribute('x2',endX);
    const draft=document.documentElement.dataset.presentation==='draft';
    const bend=Math.min(74,Math.abs(endY-startY),gap*.48);
    const elbow=startX+Math.min(gap*.28,36);
    let path=draft
      ? `M${startX} ${startY} H${elbow} L${elbow+bend} ${endY} H${endX}`
      : `M${startX} ${startY} C${startX+gap*.39} ${startY} ${endX-gap*.4} ${endY} ${endX} ${endY}`;
    if(lanes.length && x>a.width*.49) {
      const lane=lanes.reduce((best,n)=>Math.abs(n-g.y-g.h/2)<Math.abs(best-g.y-g.h/2)?n:best)-b.y;
      const near=a.left-b.left+12, far=a.left-b.left+a.width*.48;
      const run=near-startX;
      const turn=Math.max(4,Math.min(35,Math.abs(lane-endY),endX-far-6));
      path=draft
        ? `M${startX} ${startY} h${run*.2} L${near-run*.28} ${lane} H${far} l${turn} ${endY-lane} H${endX}`
        : `M${startX} ${startY} C${startX+run*.52} ${startY} ${near-run*.48} ${lane} ${near} ${lane} H${far} C${far+21} ${lane} ${endX-21} ${endY} ${endX} ${endY}`;
    }
    line.querySelectorAll('path').forEach(el=>el.setAttribute('d',path));
    for(const el of line.querySelectorAll('circle')) {
      const source=el.classList.contains('ana-source');
      el.setAttribute('cx',source?startX:endX);
      el.setAttribute('cy',source?startY:endY);
    }
    ft.dataset.pointing=key;
    if(changed && animate && !quiet()) {
      $('.ana-trace',line).animate([{strokeDashoffset:1.13,opacity:0},{opacity:1,offset:.19},{strokeDashoffset:0,opacity:0}],{duration:475,easing:'ease-out'});
      focus.animate([{opacity:.62},{opacity:1}],{duration:180});
    }
  }
  return { point, focus, lens };
}
