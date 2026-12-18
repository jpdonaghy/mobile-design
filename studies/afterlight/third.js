/* Afterlight III & IV · shoreline, cranes, willow and alpine skies. */
'use strict';
// A single shoaling section of a sloped beach. Depth-averaged mass and
// cross-shore momentum use hydrostatic reconstruction and local Rusanov
// fluxes. After spin-up, record one period for every slice of the wave.
let shoreCache;
function shoreline() {
  if (shoreCache) return shoreCache;
  const N = 256,
    frames = 192,
    dx = 0.2,
    g = 9.81,
    period = 8.4,
    sub = 9,
    dt = period / (sub * frames);
  const field = new Float32Array(N * frames * 4),
    row = () => new Float64Array(N + 2);
  const bed = row(),
    h = row(),
    q = row(),
    u = row(),
    f = row(),
    lm = row(),
    rm = row();
  const min = Math.min,
    max = Math.max,
    sqrt = Math.sqrt;
  for (let j = 0; j <= N + 1; j++) {
    bed[j] = max(-4, (j * dx - 36) * 0.135);
    h[j] = max(0, -bed[j]);
  }
  for (let k = 0; k < sub * frames * 6; k++) {
    const phase = (k / (sub * frames)) % 1;
    const eta = 1.28 * Math.exp(-(((phase - 0.21) / 0.078) ** 2)) - 0.24;
    const forward = 4 * Math.sqrt(g * (4 + eta)) - 2 * sqrt(g * 4);
    const backward = q[1] / h[1] - 2 * sqrt(g * h[1]);
    h[0] = (forward - backward) ** 2 / (16 * g);
    q[0] = 0.5 * h[0] * (forward + backward);
    for (let j = 0; j <= N + 1; j++) u[j] = h[j] > 0.001 ? q[j] / h[j] : 0;
    for (let j = 0; j <= N; j++) {
      const z = max(bed[j], bed[j + 1]),
        l = max(0, h[j] + bed[j] - z),
        r = max(0, h[j + 1] + bed[j + 1] - z);
      const a = u[j],
        b = u[j + 1],
        speed = max(Math.abs(a) + sqrt(g * l), Math.abs(b) + sqrt(g * r));
      f[j] = 0.5 * (a * l + b * r - speed * (r - l));
      const m = 0.5 * (a * a * l + b * b * r + 0.5 * g * (l * l + r * r) - speed * (b * r - a * l));
      lm[j] = m + 0.5 * g * (h[j] * h[j] - l * l);
      rm[j] = m + 0.5 * g * (h[j + 1] * h[j + 1] - r * r);
    }
    for (let j = 1; j <= N; j++) {
      h[j] = max(0, h[j] + (dt / dx) * (f[j - 1] - f[j]));
      q[j] =
        h[j] < 0.001
          ? 0
          : (q[j] + (dt / dx) * (rm[j - 1] - lm[j])) / (1 + (0.032 * dt * Math.abs(u[j])) / max(0.013, h[j]));
    }
    if (k % sub === 0 && k >= 5 * sub * frames) {
      const t = (k / sub) % frames;
      let front = N;
      while (front > 1 && h[front] < 0.038) front--;
      for (let j = 0; j < N; j++) {
        const i = 4 * (t * N + j);
        field[i] = bed[j] + h[j];
        field[i + 1] = u[j];
        field[i + 2] = h[j];
        field[i + 3] = front * dx;
      }
    }
  }
  // Locate the advancing bore by the steepest negative surface gradient.
  // Store a single row of depth, height, velocity and wet edge. The rest
  // of the simulation is discarded before the drawing enters the GPU.
  const table = new Float32Array(frames * 4);
  for (let frame = 0; frame < frames; frame++) {
    const f = (frame + 40) % frames,
      row = f * N * 4;
    const p = frame / frames,
      estimate = (74 - 32 * p) * p;
    let at = 1,
      score = -Infinity;
    for (let i = 1; i < N - 3; i++) {
      const k = row + 4 * i;
      if (field[k + 2] < 0.025) continue;
      const value = field[k] - field[k + 12] - 0.005 * (i * dx - estimate) ** 2;
      if (value > score) {
        score = value;
        at = i;
      }
    }
    const sample = row + 4 * max(0, at - 5);
    table[frame * 4] = at * dx;
    table[frame * 4 + 1] = max(0.04, field[sample] - max(0, bed[max(0, at - 5)]));
    table[frame * 4 + 2] = field[sample + 1];
    table[frame * 4 + 3] = field[row + 3];
  }
  const out = new Float32Array(table.length);
  for (let i = 0; i < frames; i++)
    for (let j = -4; j <= 4; j++) {
      for (let c = 0; c < 4; c++) {
        const q = c === 3 ? (i + j + frames) % frames : min(frames - 1, max(0, i + j));
        out[i * 4 + c] += (table[q * 4 + c] * (5 - Math.abs(j))) / 25;
      }
    }
  return (shoreCache = out);
}

// Round IV. Smooth the solution once in the worker. Only the strand line
// is circular. Repeating a crest position would join the beach to the horizon.
let fluidCache;
function fluidShore() {
  if (fluidCache) return fluidCache;
  const input = shoreline(),
    count = input.length / 4;
  const output = new Float32Array(input.length);
  const edgeAt = (i) => input[4 * ((i + count) % count) + 3];
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 4; c++) {
      const sigma = [2.25, 2.15, 2.25, 3.9][c],
        radius = Math.ceil(sigma * 3);
      let sum = 0,
        weight = 0;
      for (let j = -radius; j <= radius; j++) {
        const t = i + j,
          w = Math.exp(-0.5 * (j / sigma) ** 2);
        let value;
        if (c === 3) {
          // The two moving shorelines merge with a common tangent.
          const a = edgeAt(t),
            b = edgeAt(t + count / 2) - 1.85;
          value = 0.5 * (a + b + Math.hypot(a - b, 0.54));
        } else value = input[4 * Math.max(0, Math.min(count - 1, t)) + c];
        sum += w * value;
        weight += w;
      }
      output[i * 4 + c] = sum / weight;
    }
  }
  fluidCache = output;
  return output;
}

// Depth increases toward the observer. The vanishing point sits behind
// the breaker, so both the crest and its wash expand toward the camera.
globalThis.afterlightEffects = `
uniform highp sampler2D profile;
vec2 beach(float s,float d,float h) {
  float spread=38./(64.-d);
  return vec2(974.+s*508.*spread-(d-25.)*21.,355.+3.3*d+.111*d*d+3.*s- (119.+2.9*d)*h);
}
float chop(float s,float t){
  return sin(27.*s-t*.76)+.46*sin(56.*s+t*.51)+.19*sin(134.*s-.7*t);
}

// Cubic B-spline across four samples. Explicit fetches keep subpixel
// shoreline motion at full precision on every WebGL 2 implementation.
vec4 smoothFlow(float q){
  float k=q*192.-.5;
  int base=int(floor(k));
  float h=fract(k), b=1.-h;
  vec4 c0=texelFetch(profile,ivec2((base+191)%192,0),0);
  vec4 c1=texelFetch(profile,ivec2((base+192)%192,0),0);
  vec4 c2=texelFetch(profile,ivec2((base+193)%192,0),0);
  vec4 c3=texelFetch(profile,ivec2((base+194)%192,0),0);
  return (b*b*b*c0+(4.+h*h*(3.*h-6.))*c1+(4.+b*b*(3.*b-6.))*c2+h*h*h*c3)/6.;
}
float softPositive(float x,float w){
  float u=clamp(x+w,0.,2.*w);
  return u*u/(4.*w)+max(0.,x-w);
}
void surf(inout vec2 p,inout float a,inout float f,vec4 m,float t) {
  float s=m.x;
  float v=m.y;
  float b=m.z;
  float j=m.w;
  float u=t/22.0+.410-.081*s+.003*sin(6.3*s+.28*t)+.0017*sin(13.*s-t*.17);
  bool following=f>=30.;
  if(following){ f-=10.;u+=.50;a*=.83; }
  float rough=chop(s,t);
  // Time down the line of surf varies gently as the headland shoals.
  bool fluid=scene==17;
  // Spend more of the same 22-second cycle on the rapidly falling lip.
  if(fluid)u-=.028*sin(6.283185*(u-.410));
  float q=fract(u);
  vec4 flow=fluid?smoothFlow(q):textureLod(profile,vec2(q,.5),0.);
  float toe=flow.r;
  float wet=flow.a;
  // The following swell reaches the sand half a period later.
  if(!fluid && f>=26.) wet=max(wet,textureLod(profile,vec2(fract(q+.5),.5),0.).a-1.85);
  float eddy=sin(s*8.+.38*t)+.4*rough;
  if(f>=26.){
    // Contact line, lace and the last film of foam on the sand.
    float delta=wet+eddy*.8+.11*rough;
    float shoreward=delta-v*5.7;
    float scum=sin(146.*s+17.*v+t*.55)+.74*cos(58.*s-19.*v-t*.34);
    p=beach(s,shoreward,.01*scum)+vec2(b,j);
    p.x+=(shoreward-25.)*21.;
    p.y+=28.*sin(s*3.1+.8)+.7*rough;
    if(f==28.) {
      p.x+=6.*sin(t*.55+s*30.);
      a*=.35+.35*sin(t*.59+s*28.);
    }
    a*=(.89+.36*scum)*(.88+.24*sin(33.*s+1.1*t));
    if(f==27.)a*=.24+.66*pow(abs(sin(7.*v+16.*s+.28*t)),3.);
    f=0.;
    return;
  }
  float peak=exp(-.96*s*s);
  float steep=smoothstep(.18,.44,q);
  float drop=smoothstep(.445,.61,q);
  float value=smoothstep(.041,.252,q)*(1.-smoothstep(.778,.98,q));
  float amplitude=flow.g*(.54+.72*peak)*(.46+.65*steep)*(1.-.62*drop);
  if(following) amplitude*=.89;
  amplitude*=1.+.012*rough+.02*sin(s*9.-t*.34);
  a*=value*(.44+.56*peak);
  float flight=clamp((q-.357)*8.4,0.,1.6);
  if(fluid) {
    float release=(q-.357)*8.4;
    flight=softPositive(release,.089)-softPositive(release-.86,.133);
  }
  float launch=1.38+.111*rough;
  float speed=flow.b*1.98;
  if(f==20. || f==21.){
    // From water running up the face into a steep overhang. The lower
    // portion still advances, but slower than the free lip above it.
    float l=fract(v-t*.109+.012*sin(4.*s));
    float depth=toe+mix(6.6*l,6.6*l*l-2.8*sin(3.1416*l),steep);
    depth=mix(depth,toe+2.8*l+.16*rough,drop);
    float h=amplitude*(.5+.5*cos(3.14159*l))-.125*sin(l*3.14159);
    h+=.024*rough*sin(3.14159*l)+.015*sin(26.*l-34.*s-t*.7);
    p=beach(s,depth,h)+vec2(b,j);
    float rim=.48+.61*pow(1.-l,4.);
    rim*=.16+.84*smoothstep(.44,.71,q+abs(s)*.12)+.63*smoothstep(.16,.61,l);
    a*=rim*1.37*smoothstep(.0,.039,l)*(1.-smoothstep(.88,1.,l))*(.88+.19*sin(14.*l+22.*s-t));
    if(f==21.)a*=3.14-2.83*drop;
  } else if(f==22. || f==23.){
    // A sheet of jets, released at the crest relative to the travelling
    // wave. Gravity carries the lip forward and DOWN the face of the wave.
    float life=min(flight,.86)*v;
    // Keep the lip coherent while adjacent droplets land at slightly
    // different moments. This avoids a single bright row disappearing.
    if(fluid)life*=1.+.013*b+.009*sin(46.*s+j*.38);
    float d=toe+speed*life;
    float h=amplitude+launch*life-4.905*life*life;
    float spray=0.;
    if(f==23.){
      float tt=fract(v+.36*t);
      float vel=clamp(.66+.28*b,.04,1.28);
      h=amplitude+vel*tt*1.74-2.2*tt*tt;
      d=toe+tt*(speed*.74+1.);
      spray=tt*tt*15.;
      a*=sin(tt*3.14159)*(1.-smoothstep(.24,.78,tt));
    }else{
      a*=(1.14+.36*rough+.31*sin(18.*v+74.*s-t))*(.74+.89*smoothstep(.62,1.,v));
      a*=.21+1.22*smoothstep(.308,.425,q);
    }
    p=beach(s,d,h)+vec2(b,j)*(1.+spray);
    a*=(fluid?smoothstep(-.042,.20,h):smoothstep(-.025,.1,h))*(1.-smoothstep(.502,.641,q));
  } else if(f==24.){
    // The foot of the collapse surges into white water. Outgoing drops
    // are ballistic and lose their height on the run up the beach.
    float life=fract(v+t*.304);
    float hit=smoothstep(.397,.473,q);
    float decay=(1.-smoothstep(.51,.773,q));
    float vel=max(.13,1.82+b*.78);
    float tau=life*.7;
    float h=(vel*tau-4.905*tau*tau)*decay;
    float d=toe+mix(2.9,1.43,drop)+life*mix(4.3,2.62,drop)+.26*rough;
    p=beach(s,d,(fluid?softPositive(h,.053):max(0.,h))+.028*rough)+vec2(j,b*3.);
    a*=hit*(.58+.78*decay)*sin(life*3.14159);
  } else {
    // Broken light across the trough, ahead of the crest.
    float d=m.y;
    float k=d-toe;
    float h=.036*sin(2.4*d+t*1.1+13.*s)+.021*rough;
    p=beach(s,d,h)+vec2(b,j);
    a*=(.52+.48*smoothstep(.1,4.,k))*(1.-smoothstep(wet-3.,wet,d));
  }
  f=0.;
}

// The incident drop, the little crown and the ripple train share a clock.
// Each packet modulates the reflected branches as its crests pass.
vec4 strike(float i,float t){
  if(i==0.)return vec4(706.,610.,144.,fract(t*.137+.231));
  if(i==1.)return vec4(1245.,600.,118.,fract(t*.119+.49));
  return vec4(813.,679.,168.,fract(t*.105+.807));
}
void pool(inout vec2 p,inout float a,inout float f,vec4 m,float t){
  if(f==41.){
    float d=m.x;
    float chop=p.y*.43+p.x*.018+t*.74;
    p.x+=(.73+2.4*d)*sin(p.y*.154-t*.44)+(1.1+6.5*d)*sin(chop)+d*5.*sin(p.y*.71-t*.56);
    p.y+=sin(p.x*.046+chop)*(.42+1.27*d);
    a*=.54+.38*cos(chop-.4)+.19*sin(chop*1.65+2.);
    for(int i=0;i<3;i++){
      vec4 c=strike(float(i),t);
      vec2 rel=(p-c.xy)*vec2(1.,7.2);
      float dist=length(rel)/c.z;
      float delay=c.w*1.32-dist;
      float crest=exp(-130.*(delay-.112)*(delay-.112))*sin(delay*59.3);
      a*=1.+.85*crest;
      p+=vec2(-12.*rel.x,2.8*rel.y)/max(25.,length(rel))*crest;
    }
  }else{
    vec4 c=strike(m.x,t);
    if(f==42.){
      float d=c.w*1.32-.106*m.z;
      vec2 direction=vec2(cos(m.y),.152*sin(m.y));
      p=c.xy+direction*c.z*max(0.,d+m.w+.004*sin(5.*m.y+1.8*t));
      a*=smoothstep(0.,.215,d)*(1.-smoothstep(.23,1.1,d))*(.75+.32*cos(13.*m.y+t*.4));
    }else{
      float k=clamp((c.w-.867)/.133,0.,1.);
      float h=m.x==0.?71.:m.x==1.?52.:139.;
      if(c.w<.083) {
        float hit=c.w/.083;
        p=c.xy+vec2(m.y*12.*hit,-m.z*43.*hit*(1.-hit));
        a*=1.-hit;
      } else {
        p=c.xy+vec2(m.y,-h*(1.-k*k)-m.z*(1.+k*6.));
        a*=smoothstep(0.,.57,k)*.52;
      }
    }
  }
  f=0.;
}`;
// This lookup is uploaded once per selection, never per frame.
function plateProfile(id) {
  if (id === 19) return mountainProfile();
  if (id === 17) return fluidShore();
  if (id === 13) return shoreline();
  return null;
}

// One skyline for the lithographic marks, still image and moving sky.
// The GPU samples the profile *after* drifting the light, so every fold
// disappears behind the same stationary peak as the curtain moves.
let skyline;
function mountainProfile() {
  if (skyline) return skyline;
  const peaks = [
    [0, 585],
    [411, 493],
    [496, 463],
    [552, 404],
    [581, 420],
    [616, 398],
    [637, 424],
    [681, 386],
    [704, 382],
    [762, 320],
    [786, 355],
    [802, 352],
    [851, 411],
    [887, 434],
    [904, 426],
    [945, 467],
    [966, 455],
    [989, 457],
    [1033, 409],
    [1051, 425],
    [1086, 397],
    [1117, 383],
    [1132, 359],
    [1143, 362],
    [1180, 302],
    [1196, 324],
    [1207, 319],
    [1231, 364],
    [1249, 357],
    [1274, 383],
    [1310, 410],
    [1344, 433],
    [1362, 419],
    [1384, 424],
    [1442, 362],
    [1496, 438],
    [1661, 488],
    [2048, 530],
  ];
  const out = new Float32Array(2048 * 4);
  for (let x = 0, j = 1; x < 2048; x++) {
    if (x > peaks[j][0]) j++;
    const [x0, y0] = peaks[j - 1],
      [x1, y1] = peaks[j];
    const crag =
      3.1 * Math.sin(0.18 * x) + 1.5 * Math.sin(0.421 * x) + 0.87 * Math.sin(1.078 * x) + 0.56 * Math.cos(2.49 * x);
    out[x * 4] = y0 + ((x - x0) * (y1 - y0)) / (x1 - x0) + crag;
  }
  return (skyline = out);
}
function summit(x) {
  const h = mountainProfile(),
    j = Math.max(0, Math.min(2046, Math.floor(x)));
  return h[j * 4] + (x - j) * (h[j * 4 + 4] - h[j * 4]);
}

globalThis.afterlightMotion = `
  } else if((scene==13 || scene==17) && focus>=20.){
    surf(p,a,focus,wind,t);
  } else if(scene==15 && focus>=41.){
    pool(p,a,focus,wind,t);
  } else if(scene==16 && (focus==51. || focus==52.)){
    float v=wind.x;
    p.y+=14.*sin(9.*v+t*.17)+3.*sin(27.*v-t*.22);
    p.x+=wind.y*12.*sin(18.*v+t*.21);
    a*=.73+.23*sin(31.*v-.54*t+wind.y*.53);
    focus=focus==52.?1.:0.;
  } else if(scene==19 && focus>=54.){
    float u=wind.x, h=wind.y, w=wind.z;
    float ripple=sin(u*15.-t*.19+w);
    float fluting=sin(u*43.-t*.31+1.4*ripple+w);
    p.x+=(11.+7.*h)*ripple+3.2*fluting;
    p.y+=7.8*sin(u*18.+t*.21+w)+3.3*fluting+9.*h*sin(t*.31-11.*u);
    float peak=textureLod(profile,vec2((p.x+.5)/2048.,.5),0.).r;
    // In the Signature transition, gather the sky behind the pass as
    // the ridgeline takes shape. Unfurl it upward, from west to east.
    if (intro<1.) {
      float rise=smoothstep(.48+.13*u, .90+.10*u, intro);
      p.y+=max(0.,peak+5.-p.y)*(1.-rise);
      a*=.12+.88*rise;
    }
    // Fade the soft halo farther from the rock than the fine dust.
    float gap=peak-p.y-(focus==55.?.4:.16)*grain.z;
    a*=smoothstep(0.,2.,gap)*(.87+.16*fluting+.18*sin(u*85.-t*.53+2.6*ripple-1.6*h));
    focus=focus==55.?1.:0.;
  } else if((scene==16 || scene==19) && focus==53.){
    p+=wind.x*vec2(.39,1.03)*sin(t*.49+wind.y*3.);
    focus=0.;
`;
function drawThird(id, tools) {
  const {
    dot,
    glint,
    air,
    colour,
    mix,
    r,
    n,
    range,
    clamp,
    gold,
    silver,
    ice,
    iris,
    ivory,
    shell,
    rose,
    blue,
    branch,
    crane,
    willow,
    bez,
    bell,
    readPoints,
  } = tools;
  const { sin, cos, sqrt, exp, abs, pow, min, max, hypot, PI, floor } = Math,
    tau = 2 * PI;

  function surf() {
    const sea = colour(0x338bb4),
      mint = colour(0x7cfae2),
      white = colour(0xe3ffff),
      turquoise = colour(0x21c6c4),
      sand = colour(0xe69f6d);
    air(ice, 440, (x, y) => y > 280);
    const table = id === 17 ? fluidShore() : shoreline();
    // Reference pose for spatial matching to the lettering and still views.
    function mark(s, v, d, a, c, kind, b, j) {
      let phase = (1.41 - 0.081 * s + 0.003 * sin(6.3 * s) + 0.0017 * sin(13 * s)) % 1;
      if (id === 17) phase -= 0.028 * sin(tau * (phase - 0.41));
      const index = 4 * floor(phase * 192);
      const q = table[index],
        h = table[index + 1],
        wet = table[index + 3];
      const fall = clamp((phase - 0.357) * 8.4) * v;
      let depth = q,
        height = h * (0.52 + 0.83 * bell(s * 1.27));
      if (kind <= 21) {
        depth += v * v * 4.7 - 1.47 * sin(PI * v);
        height *= 0.5 + 0.5 * cos(PI * v);
      } else if (kind === 22) {
        depth += fall * 2.5;
        height = max(0, height + 1.15 * fall - 4.905 * fall * fall);
      } else if (kind === 23) height += v * 0.56 - 0.72 * v * v;
      else if (kind === 24) {
        depth += 2 + v * 3;
        height = v * (1 - v) * 0.39;
      } else {
        depth = kind === 25 ? v : wet - v * 5.7;
        height = 0;
      }
      const x = 974 + (s * 508 * 38) / (64 - depth) + (kind < 26 ? -(depth - 25) * 21 : 0) + b,
        y = 355 + 3.3 * depth + 0.111 * depth * depth + 3 * s - (119 + 2.9 * depth) * height + j;
      dot(x, y, d, a, c, kind, s, v, b, j);
    }
    // Lines and suspended grains inside the water. The same particles
    // travel over the crest so an unbroken swell has a moving surface.
    for (let i = 0; i < 36200; i++) {
      const s = range(-1.37, 1.47),
        v = r(),
        d = range(0.65, 2.1),
        shine = 0.61 + 0.27 * cos(s * 119 + v * 3) + 0.22 * cos(s * 44);
      const tone = mix(turquoise, sea, clamp(0.24 + 0.34 * sin(s * 17) + 0.21 * n()));
      mark(s, v, d, range(0.24, 0.87) * shine, tone, 20, n() * 1.5, n() * 2.5);
    }
    for (let m = 0; m < 103; m++) {
      const s = range(-1.29, 1.34),
        weight = range(0.23, 0.74);
      for (let i = 0; i < 126; i++)
        mark(s + n() * 0.0017, r(), range(0.61, 1.71), weight, mix(mint, ice, r()), 21, n(), n());
    }
    for (let i = 0; i < 21200; i++) {
      const s = range(-1.33, 1.6),
        v = r() < 0.31 ? r() : 1 - r() ** 4;
      mark(s, v, range(0.73, 2.31), range(0.28, 0.93), mix(mint, white, r()), 22, n() * 2.15, n() * 2.96);
    }
    for (let i = 0; i < 10500; i++)
      mark(range(-1.23, 1.3), r(), range(0.61, 2.47), range(0.22, 0.91), mix(white, ice, r()), 23, n(), n() * 1.1);
    for (let i = 0; i < 14900; i++)
      mark(range(-1.26, 1.47), r(), range(0.73, 2.32), range(0.18, 0.96), mix(white, mint, r()), 24, n(), n() * 5);
    for (let i = 0; i < 11300; i++)
      mark(
        range(-1.27, 1.38),
        range(16, 42),
        range(0.63, 2.25),
        range(0.12, 0.5),
        mix(ice, sea, r()),
        25,
        n() * 3,
        n() * 1.6,
      );
    // Strand line and branching remnants of the previous wave.
    for (let i = 0; i < 16900; i++) {
      const s = range(-0.925, 0.99),
        v = r() ** 3,
        c = mix(mint, ivory, 0.46 + 0.53 * r());
      mark(s, v, range(0.7, 2.1), range(0.23, 0.82) * (1 - v * 0.56), c, v < 0.16 ? 26 : 27, n() * 3.4, n() * 0.91);
    }
    // A second, smaller pulse follows the first as the foam retreats.
    for (let i = 0; i < 35300; i++) {
      const s = range(-1.43, 1.58),
        v = r(),
        kind = i % 10 < 5 ? 30 : i % 10 < 8 ? 32 : i % 10 === 8 ? 33 : 34;
      dot(
        974 + s * 445,
        385 + v * 97,
        range(0.73, 2.23),
        range(0.29, 0.86),
        kind === 30 ? turquoise : mix(mint, white, r()),
        kind,
        s,
        v,
        n() * 1.65,
        n() * 2.9,
      );
    }
    for (let i = 0; i < 134; i++) {
      const s = range(-0.89, 0.84),
        v = range(0.08, 1.9),
        len = range(0.012, 0.13),
        ph = r() * tau;
      for (let j = 0; j < 65; j++) {
        const t = range(-1, 1);
        mark(
          s + len * t,
          v + 0.09 * sin(5 * t + ph),
          range(0.58, 1.85),
          (0.28 + 0.39 * r()) * (1 - t * t),
          mix(silver, mint, r()),
          28,
          n(),
          n(),
        );
      }
    }
    for (let i = 0; i < 7500; i++) {
      const x = range(160, 1740),
        y = 652 + (x - 970) * 0.039 + abs(n()) * 94;
      const light = 0.28 + 0.55 * bell((x - 1055) / 161) + 0.18 * sin(x * 0.04);
      dot(x, y, range(0.58, 1.85), r() * 0.68 * light, mix(sand, shell, r() * 0.56));
    }
  }

  function passage() {
    const cx = 1108,
      cy = 341,
      R = 141;
    const amber = colour(0xffba74),
      copper = colour(0xef7958),
      mauve = colour(0xb787b5),
      indigo = colour(0x6667a3);
    air(shell, 683, (x, y) => y > 499 || hypot(x - cx, y - cy) < R + 11);
    // The bright upper limb, dark basalt plains and a band of thin haze
    // give the moon a mass of its own. Leave a gap over the far water.
    function basin(x, y) {
      const v = 4 * sin(x * 0.27 + y * 0.18) + 2 * cos(0.47 * x - y * 0.22) + 6 * sin(0.18 * y);
      const p = (a, b, c, d) => bell((x - a + v) / c) * bell((y - b - v * 0.36) / d);
      return clamp(
        p(-67, -42, 44, 48) +
          p(-38, -36, 29, 31) +
          p(26, -56, 34, 32) +
          p(59, -18, 36, 31) +
          p(-67, 32, 39, 26) +
          p(-25, 7, 18, 21) +
          p(88, -48, 16, 14) +
          p(85, 32, 14, 17),
      );
    }
    for (let i = 0; i < 31600; i++) {
      const t = tau * r(),
        radius = sqrt(r()) * R,
        x = cos(t) * radius,
        y = sin(t) * radius;
      const v = clamp(0.6 - (0.52 * y) / R + (0.16 * x) / R + 0.09 * n());
      const veil = 0.78 - 0.34 * bell((y - 78 + sin(x * 0.026) * 5) / 6) - 0.28 * bell((y - 97 - 0.055 * x) / 2);
      const value = veil * (1 - 0.59 * basin(x, y)) * (1 - 0.17 * (radius / R) ** 5);
      const tone = v < 0.5 ? mix(copper, amber, 2 * v) : mix(amber, ivory, 2 * v - 1);
      dot(cx + x, cy + y, range(0.64, 2.04), value * range(0.24, 0.94), tone);
      if (i % 15 === 0) dot(cx + x, cy + y, range(6, 27), value * 0.066, tone, 1);
    }
    for (let i = 0; i < 13700; i++) {
      const t = tau * r(),
        h = r() ** 3 * 121,
        radius = R + n() * 0.49 + h;
      const c = mix(amber, ivory, 0.64 - 0.3 * sin(t));
      dot(
        cx + radius * cos(t),
        cy + radius * sin(t),
        range(0.65, 1.78),
        r() * 0.54 * exp(-h / 25) * (0.75 - 0.5 * sin(t)),
        c,
      );
    }
    // The river opens below the moon. Opposing promontories frame the
    // reflected path and break into islands as they come towards us.
    function headland(left, x0, x1, baseline, height, tint, growth) {
      const edge = left ? 1 : -1,
        span = abs(x1 - x0);
      const top = (u) =>
        baseline -
        height *
          (1 - u) ** 0.76 *
          (0.83 +
            0.13 * sin(11 * u + height) +
            0.11 * cos(u * 23) +
            0.051 * sin(47 * u + 1.78) +
            0.028 * cos(91 * u) +
            0.014 * sin(u * 284));
      for (let i = 0; i < 4400; i++) {
        const u = r(),
          x = x0 + u * span * edge,
          y = top(u),
          d = r() ** 1.74;
        const a =
          (0.24 + 0.45 * r()) *
          (1 - 0.75 * d) *
          (0.96 - 0.58 * u ** 4) *
          (0.64 + 0.24 * sin(x * 0.026) + 0.12 * sin(x * 0.17));
        const l = mix(tint, shell, clamp(0.34 * (1 - d) + 0.36 * u));
        dot(x, y + d * (baseline - y) + n() * 0.84, range(0.63, 1.93), a, l);
        if (i % 4 === 0) dot(x, baseline + n() * 1.27, range(0.74, 2.09), range(0.06, 0.39), l);
        if (i % 3 === 0)
          dot(
            x + n() * 3.1,
            baseline + (baseline - y) * r() * 0.57,
            range(0.62, 1.79),
            a * 0.45,
            tint,
            0,
            4,
            0.5,
            x * 0.01,
            0.29,
          );
      }
      if (growth)
        for (let i = 0; i < 195; i++) {
          const u = r(),
            x = x0 + span * edge * u,
            y = top(u) + 1,
            H = (1 - u * 0.9) * range(5, 29);
          for (let j = 0; j < H * 0.93; j++) {
            const t = r();
            dot(x + n() * t * 0.115 * H, y - (1 - t) * H, range(0.6, 1.76), range(0.12, 0.54), mix(tint, mauve, r()));
          }
        }
    }
    headland(true, 227, 1060, 535, 112, mauve, false);
    headland(false, 1642, 1118, 539, 156, rose, false);
    headland(true, 341, 902, 576, 87, indigo, true);
    headland(false, 1512, 1197, 604, 91, indigo, true);
    headland(true, 388, 722, 666, 82, indigo, true);
    for (let i = 0; i < 284; i++) {
      const t = r() ** 1.41,
        y = 537 + t * 228,
        x = cx + n() * (47 + 83 * t),
        len = range(7, 97) * (1 + t * 0.54);
      const light = (0.33 + 1.11 * bell((x - cx) / 86)) * (1 - 0.83 * t);
      const c = mix(copper, ivory, clamp(0.73 - 0.71 * t + n() * 0.19));
      for (let j = 0; j < 59; j++) {
        const u = range(-1, 1);
        dot(
          x + u * len,
          y + n() * (0.52 + t),
          range(0.54, 2.17),
          light * r() * (1 - u * u),
          c,
          0,
          4 + 7 * t,
          0.53,
          y * 0.29,
          0.32,
        );
      }
    }
    for (let i = 0; i < 4800; i++) {
      const x = range(462, 1655),
        y = 550 + r() ** 2 * 212;
      dot(x, y, range(0.59, 2.01), r() ** 2 * 0.29, mix(iris, rose, r()), 0, 4, 0.74, y * 0.16, 0.25);
    }
    const flockStart = readPoints().length;
    for (const b of [
      [1342, 237, 0.34, 2.5, 0.29],
      [1274, 177, 0.31, 3, 0.33],
      [1150, 304, 0.53, 0.95, 0.28, true],
      [1067, 365, 0.37, 3.15, -0.34, true],
      [1183, 387, 0.33, 1.71, -0.34, true],
      [968, 153, 0.56, 5.12, 0.29],
      [635, 391, 0.5, 5.12, -0.36],
      [767, 299, 1.09, 1.56, -0.28],
      [859, 418, 0.65, 0.71, 0.51],
    ])
      crane(...b);
    if (id === 18) {
      // Project the whole flock farther away without changing a single
      // feather, phase, or point in the landscape.
      const p = readPoints();
      for (let i = flockStart; i < p.length; i += 12) {
        p[i] = 983 + (p[i] - 983) * 0.85;
        p[i + 1] = 316 + (p[i + 1] - 316) * 0.85;
        p[i + 2] *= 0.85;
        p[i + 9] *= 0.85;
      }
    }
  }

  function pond() {
    // Compress the original willow's framing just enough to see the pool.
    // Reflect samples of that exact tree instead of a second set of branches.
    willow();
    const tree = readPoints(),
      level = 575;
    const green = colour(0x91ca82),
      turq = colour(0x5ac2b4),
      glow = colour(0xe7f992);
    for (let i = 0; i < tree.length; i += 12) {
      if (tree[i + 11] !== 0 && Math.abs(tree[i + 11] - 0.37) > 0.0001) continue;
      tree[i] = 974 + (tree[i] - 974) * 0.87;
      tree[i + 1] = level + (tree[i + 1] - 675) * 0.858;
      tree[i + 2] *= 0.93;
      if (tree[i + 1] > level + 2) tree[i + 3] *= 0.08;
    }
    for (let i = 0; i < tree.length; i += 12) {
      if (tree[i + 7] === 1 || tree[i + 1] > level || tree[i + 1] < 94) continue;
      if (r() > (tree[i + 1] > 445 ? 0.61 : 0.175)) continue;
      const z = clamp((level - tree[i + 1]) / 495);
      const y = level + (level - tree[i + 1]) * 0.51;
      const x = tree[i] + (tree[i] - 974) * z * 0.075;
      const c = [255 * tree[i + 4], 255 * tree[i + 5], 255 * tree[i + 6]];
      const a = tree[i + 3] * (1.18 - 0.62 * z);
      dot(x + n() * (1 + z * 4), y + n() * 0.61, tree[i + 2] * 1.2, a, mix(c, turq, 0.44), 41, z, 0, 0, 0);
    }
    // Flecks of light on the small crosswind ripples, densest by the roots.
    for (let i = 0; i < 215; i++) {
      const z = r() ** 1.8,
        y = level + z * 243,
        x = 965 + n() * 230;
      const len = range(4, 56) * (1 + z * 0.64),
        c = mix(ice, green, r());
      for (let j = 0; j < 36; j++) {
        const f = range(-1, 1);
        dot(
          x + f * len,
          y + n() * 0.62,
          range(0.62, 1.86),
          (0.34 + 0.2 * r()) * (1 - z * 0.73) * (1 - f * f),
          c,
          41,
          z,
          0,
          0,
          0,
        );
      }
    }
    const strikes = [
      [706, 610, 144, 0],
      [1245, 600, 118, 1],
      [813, 679, 168, 2],
    ];
    for (const [cx, cy, span, which] of strikes) {
      for (let k = 0; k < 3; k++) {
        for (let j = 0; j < 485; j++) {
          const t = r() * tau,
            width = n() * 0.0068;
          const rad = 0.42 - 0.063 * k + width;
          const c = mix(ice, glow, 0.52 + 0.39 * cos(t)),
            a = (0.17 + 0.68 * abs(sin(t))) * range(0.24, 0.64) * (1 - k * 0.168);
          dot(
            cx + span * cos(t) * rad,
            cy + span * sin(t) * rad * 0.139,
            range(0.65, 1.63),
            a,
            c,
            42,
            which,
            t,
            k,
            width,
          );
        }
      }
      for (let i = 0; i < 130; i++) {
        const t = tau * r(),
          h = r();
        dot(cx + cos(t) * 2, cy - 23 * h, range(0.65, 1.46), r() * 0.43, glow, 43, which, cos(t) * r() * 1.75, h, t);
      }
    }
    for (let i = 0; i < 114; i++) {
      const x = 957 + n() * 212,
        y = 398 + n() * 129;
      glint(x, y, range(1.21, 3.31), range(0.19, 0.8), glow, 8, 7, r() * tau, 0.22);
    }
  }

  function polarSky() {
    const mint = colour(0x68ffbc),
      sea = colour(0x15dba0),
      aqua = colour(0x40cedf),
      periwinkle = colour(0x797ddf),
      orchid = colour(0xd787eb),
      frost = colour(0xbae9fc);
    air(silver, 2540, (x, y) => y > summit(x) - 10);
    for (let i = 0; i < 64; i++) {
      const x = range(552, 1485),
        y = range(48, 370);
      if (y > summit(x) - 25) continue;
      glint(x, y, range(1.65, 3.66), range(0.3, 0.92), mix(ivory, ice, r()));
    }
    // The low, diffuse band continues down beyond the pass. Leave an
    // allowance for drift so no gap opens behind either side of a peak.
    for (let i = 0; i < 29200; i++) {
      const u = r(),
        x = 512 + 1023 * u,
        h = r() ** 1.28;
      const y = 498 - h * (269 + 53 * sin(u * 11 + 1));
      if (y > summit(x) + 36) continue;
      const a = sin(PI * u) ** 0.74 * (1 - h) * range(0.24, 0.81) * clamp((x - 532) / 198);
      const c = mix(mint, periwinkle, clamp(-0.49 + h * 1.89 - 0.16 * sin(14 * u)));
      dot(x, y, range(0.86, 2.22), a * 1.51, c, 54, u, h, 1.5);
      if (i % 6 === 0) dot(x, y, range(12, 26), a * 0.225, c, 55, u, h, 1.5);
    }
    // A sheet seen obliquely turns toward the eye at the bends. Sample
    // evenly along it, so the overlapping rays naturally gather light.
    const folds = [
      [505, 430, 615, 388, 717, 421, 795, 423],
      [795, 423, 916, 426, 888, 373, 969, 355],
      [969, 355, 1078, 331, 988, 218, 1101, 242],
      [1101, 242, 1174, 258, 1219, 408, 1343, 408],
      [1343, 408, 1440, 408, 1540, 286, 1627, 303],
    ];
    for (let i = 0; i < 81300; i++) {
      const v = r() * folds.length,
        u = v / folds.length;
      const j = floor(v),
        k = v - j,
        l = 1 - k,
        f = folds[j];
      const at = (b) => f[b] * l * l * l + 3 * f[b + 2] * l * l * k + 3 * f[b + 4] * l * k * k + f[b + 6] * k * k * k;
      const x = at(0),
        base = at(1) + 3.7 * sin(37 * u) + 1.46 * sin(113 * u);
      const rib = 0.5 + 0.5 * cos(u * 441 + 3.7 * sin(107 * u) + 1.3 * sin(257 * u));
      const plume = 0.5 + 0.5 * sin(47 * u + 1.84 * sin(24 * u));
      const ray = 0.52 + 0.23 * sin(1196 * u + sin(574 * u)) + 0.25 * cos(1651 * u);
      const length = 174 + 74 * plume + 49 * ray + 22 * cos(31 * u);
      const h = r() < 0.31 ? -(r() ** 1.15) * 0.81 : r() ** 1.28;
      const climb = h * length;
      // Rays converge toward the magnetic zenith, well above the picture.
      const px = x + (1033 - x) * climb * 0.00067 - climb * 0.124 + n() * (0.7 + 1.32 * abs(h));
      const py = base - climb + n() * (2.24 + 5.9 * abs(h));
      if (py > summit(px) + 38) continue;
      const edge = sin(PI * u) ** 0.78 * clamp((px - 578) / 175);
      // At the two tightest turns, taper the density as the rays
      // converge, retaining the flare without a vertical seam.
      const velocity = 3 * (l * l * (f[2] - f[0]) + 2 * l * k * (f[4] - f[2]) + k * k * (f[6] - f[4]));
      const light =
        (0.08 + 1.23 * rib * rib + 0.53 * ray) *
        (0.65 + 0.43 * plume) *
        edge *
        (0.07 + 0.93 * clamp(abs(velocity) / 197));
      const fall = h < 0 ? 1.11 * exp(h * 1.71) : (1 - h) ** 1.12;
      const a = range(0.4, 1.24) * light * fall * clamp((py - 47) / 97);
      const low = mix(sea, mint, clamp(0.45 + 0.51 * cos(17 * u) - 1.01 * abs(h)));
      const high = mix(periwinkle, orchid, clamp(0.43 + 0.68 * cos(15 * u)));
      const c =
        h < 0
          ? mix(low, aqua, clamp(-h * 2.2))
          : mix(mix(low, aqua, clamp(2 * h - 0.35)), high, clamp(2.58 * h - 0.58 + 0.16 * sin(27 * u)));
      dot(px, py, range(0.79, 2.22), a, c, 54, u, h, 0);
      if (i % 9 === 0) dot(px, py, range(8, 21), a * 0.226, c, 55, u, h, 0);
    }

    // Narrow facets of snow and broken blue scree lead down from the
    // ridge. Keep the shadow planes close to the colour of the canvas.
    const shadow = colour(0x555798),
      glacier = colour(0x679ad1);
    for (let i = 0; i < 24900; i++) {
      const x = range(324, 1665),
        h = r() ** 2.19 * 177,
        y = summit(x) + h;
      const shade = clamp(0.45 + (summit(x - 10) - summit(x + 10)) * 0.024 + 0.19 * sin(0.085 * x + 0.08 * h));
      const fracture = 0.53 + 0.47 * cos(0.26 * x + 0.22 * h + 1.8 * sin(x * 0.067 + h * 0.12));
      const snow = shade * exp(-h * 0.031) * (0.19 + 0.81 * fracture);
      const c = mix(mix(shadow, glacier, shade), frost, snow);
      const a = range(0.24, 0.76) * (0.32 + shade * 0.56 + snow * 0.87) * (1 - h / 177) * clamp((x - 423) / 282);
      dot(x, y + n() * 0.55, range(0.66, 1.77), a, c);
    }
  }

  function alpine() {
    const polar = id === 19;
    const snow = colour(0xcdefff),
      pine = colour(polar ? 0x225e88 : 0x23959a),
      spruce = colour(polar ? 0x38bead : 0x50cfac),
      dusk = colour(0x8c72cf),
      peach = colour(polar ? 0x79c5bf : 0xf6945e);
    const rock = colour(0x7275af),
      violet = colour(0xbc8be7),
      sun = colour(polar ? 0xffdbb3 : 0xffca7d),
      bark = colour(polar ? 0x6a6187 : 0xa67463);
    if (polar) polarSky();
    else {
      air(silver, 1480, (x, y) => y > 594);
      // A thin crescent and a distant arc of polar light.
      const cx = 1198,
        cy = 211,
        R = 53;
      for (let i = 0; i < 8500; i++) {
        const t = tau * r(),
          d = R * sqrt(r()),
          x = cos(t) * d,
          y = sin(t) * d;
        if (hypot(x + 17, y + 11) < R + 2) continue;
        dot(cx + x, cy + y, range(0.72, 1.96), range(0.22, 0.69), mix(peach, ivory, r() * 0.86));
        if (i % 6 === 0) dot(cx + x, cy + y, range(9, 23), 0.073, sun, 1);
      }
      for (let i = 0; i < 25900; i++) {
        const v = r(),
          x = 380 + v * 1240,
          t = r() ** 2;
        const y = 344 + 73 * sin(6 * v + 0.87) + 32 * sin(v * 11.5) + 39 * sin(v * 17 + 0.5) - t * 218;
        const c = mix(violet, spruce, clamp(1.07 - 1.8 * t - 0.48 * sin(v * 13)));
        const a =
          sin(v * PI) * (0.45 + 0.54 * (0.5 + 0.5 * sin(v * 175 + 2.1 * sin(v * 87)))) * (1 - t) * range(0.12, 0.65);
        dot(x - 36 * t + n() * 0.86, y + n() * 2.44, range(0.7, 2.19), a, c, 51, v, t, 0, 0);
        if (i % 13 === 0) dot(x - 36 * t, y, range(7, 23), a * 0.083, c, 52, v, t, 0, 0);
      }
      // Broken faces of the far ridge. The sunset only reaches the
      // west-facing rock above the band of shadow.
      function ridge(x) {
        const a = abs(x - 716),
          b = abs(x - 1334);
        return (
          547 -
          max(0, 201 - a * 0.82, 222 - b * 0.77, 137 - abs(x - 578) * 0.92, 157 - abs(x - 1478) * 0.78) +
          9 * sin(x * 0.06) +
          4 * sin(x * 0.121) +
          1.8 * sin(x * 0.3)
        );
      }
      for (let i = 0; i < 16900; i++) {
        const x = range(265, 1770),
          h = r() ** 2.13 * 223,
          y = ridge(x) + h;
        const shade = clamp(0.27 + (ridge(x + 14) - ridge(x - 14)) * 0.018 + 0.22 * sin(x * 0.049 + 0.031 * h));
        const c = mix(rock, peach, clamp((1 - h * 0.009) * shade));
        dot(x, y + n() * 0.98, range(0.61, 1.96), (0.17 + 0.52 * r()) * (1 - h / 223) * (0.48 + 0.54 * shade), c);
      }
    }
    const land = (x) =>
      672 + 0.00078 * (x - 1011) ** 2 + 9 * sin(x * 0.034) + 3.4 * cos(x * 0.062) + 1.7 * sin(x * 0.118);
    for (let i = 0; i < 9780; i++) {
      const x = 1002 + n() * 198,
        h = r() ** 2 * 82,
        y = land(x) + h;
      dot(
        x,
        y + n() * 1.7,
        range(0.61, 2.17),
        range(0.13, 0.71) * (1 - h / 82),
        mix(pine, sun, clamp(0.68 + 0.29 * sin(x * 0.04) - h * 0.013)),
      );
    }
    function spruceTree(x, H, lean, brightness) {
      const y = land(x) + 6,
        width = H * 0.0138;
      const trunk = (q) => x + lean * q ** 1.8 + H * 0.005 * sin(9 * q);
      for (let m = 0; m < 9; m++) {
        const a = m / 9,
          b = (m + 1) / 9;
        branch(
          [trunk(a), y - a * H, trunk(a), y - (a + 0.034) * H, trunk(b), y - (a + 0.079) * H, trunk(b), y - b * H],
          width * (1 - a) + 0.34,
          width * (1 - b) + 0.34,
          bark,
          sun,
          brightness * 2.6,
        );
      }
      // Boughs emerge in irregular tiers. The longer low branches sag
      // under their own weight, then turn up where the new growth begins.
      const tiers = Math.round(11 + H * 0.028);
      for (let k = 0; k < tiers; k++) {
        const level = 0.136 + (0.84 * (k + 0.28 * r())) / tiers;
        const family = range(0.8, 1.09);
        for (const side of [-1, 1]) {
          if (k < tiers * 0.18 && r() < 0.34) continue;
          const q = level + range(-0.015, 0.015),
            f = 1 - q;
          const baseX = trunk(q),
            baseY = y - H * q;
          const extent = H * 0.227 * f ** 0.78 * family * range(0.71, 1.12) * (side < 0 ? 1.04 : 0.96);
          const sag = f * range(0.45, 0.78) + 0.02,
            up = range(0.12, 0.29) + (1 - f) * 0.22;
          const xAt = (t) => baseX + extent * t * side;
          const yAt = (t) => baseY + extent * (sag * (1 - (1 - t) ** 1.6) - up * t ** 3);
          const mood = range(0.57, 1.12) * brightness;
          const frost = range(0.17, 0.73);
          // The bark is visible between the tiers.
          branch(
            [baseX, baseY, xAt(0.27), yAt(0.27), xAt(0.76), yAt(0.76), xAt(1), yAt(1)],
            0.58 + f * 2.1,
            0.26,
            bark,
            peach,
            mood * 0.97,
          );
          const twigs = Math.ceil(5 + extent * 0.18);
          for (let j = 0; j < twigs; j++) {
            const u = (j + r() * 0.7) / twigs;
            const len = H * (0.024 + 0.026 * f) * range(0.49, 1.17) * (1.19 - 0.61 * u) * (0.51 + 0.58 * f ** 0.35);
            const high = j % 3 !== 0;
            const tint = mix(pine, spruce, frost);
            const warmth = clamp(0.08 + 0.68 * u + (side > 0 ? 0.06 : -0.26) + 0.11 * r() - 0.19 * f);
            const needleCount = Math.ceil(len * 2.37 + 4);
            for (let m = 0; m < needleCount; m++) {
              const t = r(),
                s = range(-1, 1),
                depth = len * s * (1 - t * 0.79);
              const px = xAt(u) + side * (t * len * 0.69 + depth * 0.21);
              const py = yAt(u) + len * (high ? -0.73 * t + 0.13 * sin(t * PI) : 0.61 * t) + depth * 0.22;
              const bright = high && t > 0.57 && s < 0.3;
              const c = bright ? mix(peach, sun, 0.28 + 0.6 * u) : mix(tint, peach, clamp(warmth * (0.23 + 0.71 * t)));
              const a = (bright ? 0.62 : 0.49) * range(0.48, 1.27) * mood * (0.57 + 0.59 * u);
              dot(px + n() * 0.6, py + n() * 0.63, range(0.68, 2.14), a, c, 53, side * u, px * 0.004 + q, 0.34, 0);
            }
          }
        }
      }
    }
    const forest = polar
      ? [
          [631, 179, 7, 0.3],
          [695, 221, -9, 0.39],
          [810, 173, 8, 0.46],
          [866, 233, -17, 0.63],
          [961, 123, 7, 0.5],
          [1109, 137, -9, 0.41],
          [1206, 315, 11, 0.79],
          [1337, 230, -18, 0.43],
        ]
      : [
          [640, 195, -16, 0.56],
          [753, 291, 9, 0.73],
          [1322, 276, 13, 0.62],
          [1213, 364, -16, 0.9],
          [867, 413, -23, 0.96],
          [1043, 548, -34, 1.17],
        ];
    for (const p of forest) spruceTree(...p);
    for (let i = 0; i < (polar ? 114 : 403); i++) {
      const x = 1015 + n() * 230,
        y = 567 + n() * 129;
      glint(x, y, range(0.73, 2.56), r() * 0.68, mix(peach, sun, r()), 7, 17, r() * tau, range(0.06, 0.15));
    }
  }
  [surf, passage, pond, alpine, surf, passage, alpine][id - 13]();
}
