'use strict';
// An additive point pass over the canvas or the event horizon’s dark center.
// The CPU never walks a moving drawing.
const vertexSource = `#version 300 es
precision highp float;
layout(location=0) in vec4 grain;
layout(location=1) in vec4 pigment;
layout(location=2) in vec4 wind;
layout(location=3) in vec4 origin;
layout(location=4) in vec4 ink;
uniform vec3 logo;
uniform float time, ratio, zoom, exposure, intro;
uniform vec2 centre, view, anchor;
uniform highp int scene;
out vec4 col;
out float size, focus, beat;
out vec2 shadowCoord;
// The camera follows a peeling break. A particle ascends the sloping face,
// rolls over the lip, then leaves it on a free trajectory. The section is
// progressively smaller at the distant shoulder.
vec2 curl(float u,float v,float t) {
  float s=1.-.68*v*v;
  float k=u<.6?u/.6:(u-.6)*2.5;
  float j=1.-k;
  vec4 b=vec4(j*j*j,3.*j*j*k,3.*j*k*k,k*k*k);
  float x=dot(b,u<.6?vec4(51,580,1052,1032):vec4(1032,1015,800,735));
  float y=dot(b,u<.6?vec4(585,729,628,393):vec4(393,184,187,338));
  float lip=smoothstep(.38,1.,u);
  float swell=sin(t*.62-4.2*v);
  float roll=sin(t*.96-7.*v+.7);
  float scallop=sin(37.*v-t*.63)+.42*sin(82.*v-t*1.24);
  x+=lip*(26.*swell+9.*roll+8.*scallop);
  y+=lip*(21.*roll-9.*swell+10.*scallop)+12.*sin(5.*u+t*.56-v*3.);
  return vec2(954.+(x-954.)*s+v*527.,614.+(y-614.)*s+v*9.);
}

${globalThis.afterlightEffects || ''}
void main() {
  vec2 p=grain.xy;
  float t=time, a=grain.w;
  float phase=wind.z+t*wind.w;
  focus=pigment.w;
  shadowCoord=vec2(0.);
  if(scene==-8) {
    shadowCoord=vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.-1.;
    p=vec2(974.,384.)+150.*shadowCoord;
  } else if(scene==8 && wind.w>0. && !(wind.x==5. && wind.y==7.)){
    float section=fract(phase);
    p+=wind.xy*(section-.5);
    a*=smoothstep(0.,.19,min(section,1.-section))*1.24;
  ${globalThis.afterlightMotion || ''}
  } else if(scene==9 && focus>=4.) {
    float u=wind.x,v=wind.y;
    if(focus==8.) {
      float k=wind.y;
      float angle=k*p.x+sqrt(33.*k)*t+wind.z;
      float crossWave=.021*p.x+sqrt(.021*33.)*t+wind.z*2.7;
      p+=vec2(-.79*u*sin(angle)-4.*sin(crossWave),-u*cos(angle)-7.*cos(crossWave));
      a*=.7+.26*cos(angle)+.22*sin(crossWave);
    } else if(focus==6. || focus==7.) {
      float drift=wind.z;
      float life=fract(u+t*(focus==7.?.24:.218));
      float age=life*(1.-.64*v*v);
      if(focus==6.){
        p=curl(1.,v,t-life*2.8)+vec2(-84.*drift,123.*drift+167.*life)*age+wind.w;
        a*=1.-smoothstep(.23,1.,life);
      } else {
        p=curl(.814,v,t-life*3.1)+vec2(wind.w+drift*177.*life,-259.*life*drift+237.*life*life);
        a*=smoothstep(0.,.09,life)*(1.-smoothstep(.24,.96,life));
      }
    } else {
      float h=fract(u+t*(.068+.007*v));
      p=curl(h,v,t)+wind.zw;
      float gleam=smoothstep(.57,.96,h);
      a*=smoothstep(.0,.23,h)*(.7+.7*gleam);
      if(focus==5.) a*=.48+.64*smoothstep(.51,.79,h);
      if(focus==9.) a*=1.93*(1.-smoothstep(.59,.85,h))*(.72+.51*sin(h*26.+v*30.-t*1.56));
      a*=.87+.21*sin(v*57.+h*16.-t*.39);
    }
    focus=focus==14.?1.:0.;
  } else if((scene==10 || scene==14 || scene==18) && (focus==11. || focus==12.)) {
    float h=abs(wind.x),s=sign(wind.x);
    float old=sin(wind.z-.63*h);
    float flap=sin(phase-.63*h);
    float shift=sin(t*.24+wind.z)-sin(wind.z);
    p.x+=wind.y*(h*s*16.*(old*old-flap*flap)+15.*shift);
    p.y+=wind.y*(h*78.66*(old-flap)+7.*(flap-old)+10.*shift);
    float distanceScale=scene==18?.85:1.;
    p.x-=32.*distanceScale*sin(.17*t);
    p.y-=16.*distanceScale*sin(.22*t+wind.w*4.);
    focus=focus==12.?12.:0.;
  } else if(scene==11 && focus==15.) {
    float h=fract(wind.z+t*.093+wind.x*.015);
    p=wind.xy+(p-wind.xy)/wind.z*h;
    a*=sin(3.14159*h);
    focus=0.;
  } else if((scene==11 || scene==15) && wind.w==.37) {
    p.x+=wind.x*(sin(phase-wind.y*1.9)+.42*cos(t*.8-2.4*wind.y+p.x*.004));
    p.y+=wind.y*1.6*sin(phase);
  } else if(scene==12 && wind.w==.25) {
    p+=wind.xy*sin(phase);
  } else if(scene==0 && !(wind.x==5. && wind.y==7.)) {
    // The rim contracts, then opens. The impulse arrives later in the arms.
    float wave=t*.66-p.y*.004;
    float push=sin(wave)+.2*sin(2.*wave+.4);
    float wake=sin(t*.43-p.y*.011+wind.w)*wind.z;
    vec2 v=wind.xy*push+vec2(wake,wake*.24);
    p+=mat2(.844,.536,-.536,.844)*v;
    p+=vec2(6.*sin(.21*t),9.*cos(.32*t));
    a*=.95+.05*cos(wave*2.+p.x*.009);
  } else if(scene==2) {
    p.x+=wind.x*sin(t*.27+p.y*.005+wind.z);
    p.y+=wind.y*sin(t*wind.w+p.x*.007+wind.z)+4.*cos(p.x*.013-t*.35+wind.z);
    a*=.93+.16*sin(t*.54-p.x*.007+wind.z);
  } else if(scene==3 && wind.w==0.) {
    float flex=smoothstep(0.,1.,(675.-p.y)/430.);
    float gust=sin(t*.42+p.x*.004)+.35*sin(t*.82+p.x*.011);
    p+=vec2(-6.3,2.9)*gust*flex*flex;
  } else if(scene==5 && wind.w<.20 && wind.x==0.) {
    vec2 q=p-vec2(1012.,381.);
    float ang=atan(q.y,q.x);
    float v=1.-smoothstep(0.,1.,abs(length(q)-129.)/110.);
    a*=.94+.17*sin(ang*4.-t*.51+wind.z);
    float turn=.025*sin(t*.28+wind.z)*v;
    p+=vec2(-q.y,q.x)*turn;
  } else {
    p+=wind.xy*vec2(sin(phase),cos(phase*1.07));
    if(scene==4 && wind.x>=8.) {
      p.x+=16.*sin(t*.13+wind.z*.6);
      p.y+=7.*sin(t*.47+wind.z*1.8);
    }
    if(scene==6 && wind.x==0.)p+=vec2(-7.,2.)*smoothstep(0.,1.,(881.-p.y)/440.)*sin(t*.37);
    if(scene==1 && wind.w==.22) a*=.89+.17*sin(t*.56+phase*8.+p.x*.026);
    if(scene==7)a*=.88+.19*sin(p.x*.008-t*.29+p.y*.004);
    if(wind.x==5.)a*=.71+.29*sin(phase*3.);
  }
  vec2 screen=centre+(p-anchor)*zoom;

  float d=grain.z*zoom*ratio;
  vec3 tint=pigment.rgb;
  if(intro<1. && scene>=0) {
    // Break the stroke from the end of the brush back towards the capital.
    float seed=fract(float(gl_VertexID)*.618034);
    float band=origin.y*.024+origin.x*.006;
    float fold=sin(band+.9*sin(origin.x*.009));
    float delay=.29*clamp((1210.-origin.x)/1000.,0.,1.)+.08*seed+.047*(1.+fold);
    float arrival=scene==19 ? min(1.,intro*1.39) : intro;
    float k=clamp((arrival-delay)/(.48+.07*seed),0.,1.);
    float h=k*k*(3.-2.*k);
    float bow=sin(3.141593*h);
    vec2 start=logo.xy+(origin.xy-vec2(720.,408.))*logo.z;
    vec2 path=vec2(fold*44.+30.,-97.+sin(band*.42)*71.);
    if(scene==8 || scene==5 || scene==1) {
      // Differential turn around the shadow. The outer dust lags the rim.
      vec2 centrePx=centre+(vec2(974.,384.)-anchor)*zoom;
      vec2 q=screen-centrePx;
      float phi=-bow*(.56+175./(length(q)/zoom+97.)+.14*fold);
      float c=cos(phi),s=sin(phi);
      screen=centrePx+mat2(c,s,-s,c)*q;
      path=vec2(24.*fold,-61.+56.*cos(band*.5));
    } else if(scene==9 || scene==13 || scene==17 || scene==2) {
      path+=vec2(117.*sin(h*4.4),-67.*cos(origin.x*.008+h*3.3));
    } else if(scene==11 || scene==12 || scene==3 || scene==15 || scene==16 || scene==19){
      path.y-=102.*sin(k*2.7)+41.*sin(p.x*.018);
    } else if(scene==0 || scene==6) {
      path.x+=73.*sin(h*3.4+origin.y*.018);
      path.y+=70.*cos(origin.x*.005);
    }
    screen=mix(start,screen,h)+bow*zoom*(path+vec2(seed-.5,fract(seed*79.)-.5)*47.);
    float smallSize=mix(min(2.,origin.z)*logo.z,min(2.,grain.z)*zoom,h)*ratio;
    float radius=mix(origin.z*logo.z*ratio,d,h);
    d=mix(radius,smallSize,smoothstep(0.,.119,bow));
    a=mix(origin.w,a,h)*(1.+.13*bow);
    tint=mix(ink.rgb,pigment.rgb,h);
    if(h<.04) focus=ink.w;
    else if(h<.96)focus=0.;
  }
  gl_Position=vec4((screen/view*2.-1.)*vec2(1.,-1.),0.,1.);
  // Keep subpixel dots round by giving the smooth edge room in the sprite.
  float diameter=max(1.0,d);
  gl_PointSize=(focus==0. || focus==12.) ? ceil(diameter+1.65) : max(2.,d);
  // Cull submerged foam and light hidden by the range before rasterization.
  if((scene==17 || scene==19) && a<=0.) gl_Position=vec4(-3.,-3.,0.,1.);
  size=diameter/gl_PointSize;
  beat=sin(t*2.8+grain.x*.82+grain.y*.12);
  col=vec4(tint,a*exposure*min(1.,d*d));
}`;

const fragmentSource = `#version 300 es
precision highp float;
in vec4 col;
in float size,focus,beat;
in vec2 shadowCoord;
uniform highp int scene;
uniform float intro;
out vec4 pixel;
void main() {
  if(scene==-8){
    float radius=length(shadowCoord)*150.;
    float cover=(1.-smoothstep(147.,149.,radius))*smoothstep(.43,.91,intro);
    pixel=vec4(vec3(.009,.011,.026)*cover,cover);
    return;
  }
  vec2 uv=2.*gl_PointCoord-1.;
  float r2=dot(uv,uv), f;
  if(focus==1.) f=max(0.,exp2(-7.*r2)-.008);
  else if(focus==2.) {
    vec2 k=abs(uv);
    f=pow(max(0.,1.-min(k.x,k.y)*22.),3.)*pow(max(0.,1.-max(k.x,k.y)),2.);
  } else if(focus==3.) {
    float u=abs(uv.x), y=(.58*beat-.18)*u+.32*u*u-.09;
    f=(1.-smoothstep(.04,.36,abs(uv.y-y)))*(1.-smoothstep(.25,.98,u));
  } else {
    float aa=clamp(fwidth(r2),.07,.65);
    f=1.-smoothstep(max(0.,size*size-.48*aa),size*size+.52*aa,r2);
  }
  pixel=vec4(col.rgb*col.a*f,focus==12.?min(1.,col.a*f*2.):0.);
}`;

class Afterlight {
  constructor(canvas, onReady, lettering) {
    this.canvas = canvas;
    this.id = -1;
    this.wanted = -1;
    this.exposure = 1;
    this.speed = 1;
    this.running = false;
    this.time = 0;
    this.intro = 1;
    this.stats = { fps: 0, js: 0, gpu: null, build: 0, count: 0 };
    this.measure = false;
    this.lastFrame = 0;
    this.frames = 0;
    this.started = performance.now();
    this.onReady = onReady;
    this.lettering = lettering;
    this.gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (this.gl) this.init();
    else this.ctx = canvas.getContext('2d', { alpha: false });
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.cancel();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.init();
      if (this.points) this.upload();
      this.update();
    });
    if (location.protocol !== 'file:' && window.Worker) {
      try {
        this.worker = new Worker('plates.js');
        this.worker.onmessage = (e) => this.accept(e.data);
        this.worker.onerror = () => {
          this.worker.terminate();
          this.worker = null;
          this.select(this.wanted);
        };
      } catch {
        this.worker = null;
      }
    }
  }
  init() {
    const g = this.gl;
    const shader = (type, text) => {
      const s = g.createShader(type);
      g.shaderSource(s, text);
      g.compileShader(s);
      return s;
    };
    const program = g.createProgram(),
      vs = shader(g.VERTEX_SHADER, vertexSource),
      fs = shader(g.FRAGMENT_SHADER, fragmentSource);
    g.attachShader(program, vs);
    g.attachShader(program, fs);
    g.linkProgram(program);
    if (!g.getProgramParameter(program, g.LINK_STATUS))
      throw new Error(g.getShaderInfoLog(vs) + g.getShaderInfoLog(fs) + g.getProgramInfoLog(program));
    g.deleteShader(vs);
    g.deleteShader(fs);
    g.useProgram(program);
    this.u = {};
    for (const name of ['time', 'scene', 'ratio', 'zoom', 'exposure', 'view', 'centre', 'anchor', 'intro', 'logo'])
      this.u[name] = g.getUniformLocation(program, name);
    if (globalThis.afterlightEffects) {
      this.profileTexture = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, this.profileTexture);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, 1, 1, 0, g.RGBA, g.FLOAT, null);
    }
    this.origins = g.createBuffer();
    this.originLoaded = false;
    const buffer = (this.buffer = g.createBuffer());
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    for (let k = 0; k < 3; k++) {
      g.enableVertexAttribArray(k);
      g.vertexAttribPointer(k, 4, g.FLOAT, false, 48, k * 16);
    }
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.disable(g.DEPTH_TEST);
    this.ext = g.getExtension('EXT_disjoint_timer_query_webgl2');
    this.query = null;
  }
  async select(id) {
    this.wanted = id;
    if (this.id === id) {
      this.onReady(id);
      return;
    }
    const lettering = id === 7 || (this.transitions && this.gl) ? this.lettering : null;
    if (this.worker) {
      this.worker.postMessage({ id, lettering });
      return;
    }
    if (id >= 8 && typeof drawSecond === 'undefined') await import('./second.js');
    if (id !== this.wanted) return;
    const start = performance.now(),
      points = drawPlate(id, lettering);
    const from = id !== 7 && lettering ? letterOrigins(points, lettering) : null;
    this.accept({ id, points, from, profile: id >= 13 ? plateProfile(id) : null, cost: performance.now() - start });
  }
  accept({ id, points, from, profile, cost }) {
    if (id !== this.wanted) return;
    // Keep the scrutinized instant when toggling the two wave models.
    const matchWave = (this.id === 17 && id === 13) || (this.id === 13 && id === 17);
    this.finishIntro();
    this.from = from;
    this.profile = profile;
    this.originLoaded = false;
    this.id = id;
    this.points = points;
    if (!matchWave) this.time = 0;
    this.stats.count = points.length / 12;
    this.stats.build = cost;
    this.stats.gpu = null;
    this.stats.js = 0;
    this.stats.fps = 0;
    this.started = performance.now();
    this.frames = 0;
    if (this.gl && !this.lost) this.upload();
    this.update();
    this.onReady(id);
  }
  scrub(k) {
    if (!this.from || !this.gl || this.lost) return;
    if (k >= 1) this.finishIntro();
    else {
      if (this.intro === 1) this.attachOrigins();
      this.scrubbing = true;
      this.intro = Math.max(0, k);
      this.onIntro?.(this.intro);
    }
    if (!this.running) this.update();
  }
  replay() {
    this.scrubbing = false;
    if (!this.from || !this.gl || this.lost) return;
    this.intro = 0;
    // Let the first full crest arrive as the lettering settles.
    if (this.id === 13 || this.id === 17) this.time = -4.56;
    this.elapsed = 0;
    this.attachOrigins();
    this.onIntro?.(0);
    this.update();
  }
  attachOrigins() {
    const g = this.gl;
    g.bindBuffer(g.ARRAY_BUFFER, this.origins);
    if (!this.originLoaded) g.bufferData(g.ARRAY_BUFFER, this.from, g.STATIC_DRAW);
    this.originLoaded = true;
    for (let i = 0; i < 2; i++) {
      g.vertexAttribPointer(i + 3, 4, g.FLOAT, false, 32, i * 16);
      g.enableVertexAttribArray(i + 3);
    }
  }
  finishIntro() {
    this.scrubbing = false;
    if (this.intro === 1) return;
    this.intro = 1;
    if (this.gl && !this.lost) {
      this.gl.disableVertexAttribArray(3);
      this.gl.disableVertexAttribArray(4);
    }
    this.onIntro?.(1);
  }
  upload() {
    const g = this.gl;
    if (this.intro < 1) this.attachOrigins();
    if (this.profile) {
      const full = this.id === 17;
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, full ? g.NEAREST : g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, full ? g.NEAREST : g.LINEAR);
      g.texImage2D(
        g.TEXTURE_2D,
        0,
        full ? g.RGBA32F : g.RGBA16F,
        this.profile.length / 4,
        1,
        0,
        g.RGBA,
        g.FLOAT,
        this.profile,
      );
    }
    g.bindBuffer(g.ARRAY_BUFFER, this.buffer);
    g.bufferData(g.ARRAY_BUFFER, this.points, g.STATIC_DRAW);
    if (this.query) {
      g.deleteQuery(this.query);
      this.query = null;
    }
  }
  resize(w, h, dpr = window.devicePixelRatio || 1) {
    this.w = w;
    this.h = h;
    this.ratio = Math.min(dpr, 2, Math.sqrt(4400000 / (w * h)));
    this.canvas.width = Math.round(w * this.ratio);
    this.canvas.height = Math.round(h * this.ratio);
    this.update();
  }
  compose(id = this.id) {
    const w = this.w,
      h = this.h;
    const narrow = w / h < 0.93;
    let anchor = [960, 404],
      centre = [w * 0.664, h * 0.456],
      zoom = Math.min(w / 1440, h / 883);
    if (id === 3) {
      centre[0] = w * 0.69;
      zoom *= 0.91;
    }
    if (id === 6) {
      centre[1] = h * 0.493;
      zoom *= 0.92;
    }
    if (narrow) {
      const anchors = [
        [965, 399],
        [965, 408],
        [918, 458],
        [960, 437],
        [905, 392],
        [990, 388],
        [902, 360],
        [720, 408],
        [974, 384],
        [946, 417],
        [954, 408],
        [966, 430],
        [971, 435],
        [973, 459],
        [969, 400],
        [963, 434],
        [967, 405],
        [973, 459],
        [969, 400],
        [977, 402],
      ];
      anchor = anchors[id];
      centre = [w * 0.51, h * (this.clean ? 0.47 : 0.387)];
      zoom = Math.min(
        w / [755, 760, 829, 1005, 960, 780, 779, 1160, 803, 845, 968, 881, 860, 960, 920, 940, 880, 960, 920, 968][id],
        h / 1270,
      );
    } else if (id === 7) {
      anchor = [720, 408];
      centre = [w * 0.545, h * 0.445];
      zoom = Math.min(w / 1500, h / 975);
    } else if (this.clean) {
      centre = [w * 0.55, h * 0.47];
      zoom = Math.min(w / 1160, h / 845);
    }
    if (this.proof) {
      if (id === 7) centre = [w * 0.5, h * 0.477];
      else {
        centre = [narrow ? w * 0.74 : w * 0.77, h * (narrow ? 0.68 : 0.53)];
        zoom *= narrow ? 0.95 : 1.07;
      }
    }
    return { anchor, centre, zoom };
  }
  paint() {
    if (!this.points || this.lost || !this.w) return;
    const { anchor, centre, zoom } = this.compose(),
      g = this.gl,
      u = this.u;
    if (!g) {
      this.still(anchor, centre, zoom);
      return;
    }
    const start = performance.now();
    const e = this.ext;
    if (this.measure && e && this.query && g.getQueryParameter(this.query, g.QUERY_RESULT_AVAILABLE)) {
      if (!g.getParameter(e.GPU_DISJOINT_EXT)) {
        const ms = g.getQueryParameter(this.query, g.QUERY_RESULT) / 1e6;
        this.stats.gpu = this.stats.gpu === null ? ms : this.stats.gpu * 0.8 + ms * 0.2;
      }
      g.deleteQuery(this.query);
      this.query = null;
    }
    const test = this.measure && e && !this.query && this.frames % 6 === 0;
    if (test) {
      this.query = g.createQuery();
      g.beginQuery(e.TIME_ELAPSED_EXT, this.query);
    }
    g.viewport(0, 0, this.canvas.width, this.canvas.height);
    g.clearColor(18 / 255, 21 / 255, 36 / 255, 1);
    g.clear(g.COLOR_BUFFER_BIT);
    g.uniform1f(u.time, this.time);
    g.uniform1f(u.intro, this.intro);
    if (this.intro < 1) {
      const logo = this.compose(7);
      g.uniform3f(u.logo, logo.centre[0], logo.centre[1], logo.zoom);
    }
    g.uniform1i(u.scene, this.id);
    g.uniform1f(u.ratio, this.ratio);
    g.uniform1f(u.zoom, zoom);
    g.uniform1f(u.exposure, this.exposure);
    g.uniform2f(u.view, this.w, this.h);
    g.uniform2fv(u.centre, centre);
    g.uniform2fv(u.anchor, anchor);
    if (this.id === 8) {
      g.uniform1i(u.scene, -8);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.uniform1i(u.scene, 8);
    }
    g.drawArrays(g.POINTS, 0, this.stats.count);
    if (test) g.endQuery(e.TIME_ELAPSED_EXT);
    this.stats.js = this.stats.js * 0.9 + (performance.now() - start) * 0.1;
    this.frames++;
    if (start - this.started >= 1000) {
      this.stats.fps = Math.round((1000 * this.frames) / (start - this.started));
      this.frames = 0;
      this.started = start;
    }
  }
  still([x0, y0], [cx, cy], zoom) {
    // A single image, drawn only when its inputs change. Splats are
    // accumulated in an opaque bitmap for devices without WebGL.
    const w = this.canvas.width,
      h = this.canvas.height,
      p = this.points;
    const bitmap = this.ctx.createImageData(w, h),
      bytes = bitmap.data;
    const pixels = new Uint32Array(bytes.buffer);
    pixels.fill(0xff241512);
    if (this.id === 8) {
      const x = ((974 - x0) * zoom + cx) * this.ratio,
        y = ((384 - y0) * zoom + cy) * this.ratio,
        R = 148 * zoom * this.ratio;
      for (let v = max0(y - R); v < Math.min(y + R, h); v++) {
        const dx = Math.sqrt(Math.max(0, R * R - (v - y) ** 2));
        if (x + dx > 0 && x - dx < w)
          pixels.fill(0xff070302, v * w + max0(x - dx), v * w + Math.min(w, Math.ceil(x + dx)));
      }
      function max0(v) {
        return Math.max(0, Math.ceil(v));
      }
    }
    for (let i = 0; i < p.length; i += 12) {
      if (this.id === 19 && p[i + 7] >= 54 && p[i + 1] + 0.4 * p[i + 2] >= summit(p[i])) continue;
      const x = ((p[i] - x0) * zoom + cx) * this.ratio,
        y = ((p[i + 1] - y0) * zoom + cy) * this.ratio;
      const radius = Math.max(0.64, Math.min(34, p[i + 2] * zoom * this.ratio * 0.5)),
        falloff = p[i + 7] === 1 || p[i + 7] === 14 || p[i + 7] === 52 || p[i + 7] === 55 ? 3 : 1;
      for (let v = Math.max(0, Math.floor(y - radius)); v < Math.min(h, y + radius); v++)
        for (let u = Math.max(0, Math.floor(x - radius)); u < Math.min(w, x + radius); u++) {
          const d = ((u + 0.5 - x) ** 2 + (v + 0.5 - y) ** 2) / (radius * radius);
          if (d >= 1) continue;
          const f = p[i + 3] * this.exposure * 255 * (1 - d) ** falloff;
          const off = (v * w + u) * 4;
          const transmittance = p[i + 7] === 12 ? Math.max(0, 1 - (2 * f) / 255) : 1;
          for (let c = 0; c < 3; c++) bytes[off + c] = bytes[off + c] * transmittance + p[i + 4 + c] * f;
        }
    }
    this.ctx.putImageData(bitmap, 0, 0);
  }
  cancel() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
    this.lastFrame = 0;
  }
  update() {
    this.cancel();
    if (document.hidden || this.lost || this.covered) return;
    this.paint();
    if (this.points && this.running && this.gl) this.schedule();
  }
  schedule() {
    const interval = 1000 / (this.w < 650 ? 20 : 30);
    this.timer = setTimeout(
      () => {
        this.raf = requestAnimationFrame((now) => {
          if (document.hidden || this.lost || this.covered || !this.running) return;
          if (!this.lastFrame || now - this.lastFrame >= interval - 2) {
            const dt = this.lastFrame ? Math.min(0.15, (now - this.lastFrame) / 1000) * this.speed : 0;
            this.time += dt;
            if (this.intro < 1 && !this.scrubbing) {
              this.elapsed += dt;
              const progress = (this.elapsed - 0.74) / 3.75;
              if (progress >= 1) this.finishIntro();
              else {
                this.intro = Math.max(0, progress);
                this.onIntro?.(this.intro);
              }
            }
            this.lastFrame = now;
            this.paint();
          }
          this.schedule();
        });
      },
      Math.max(0, interval - 14 - (performance.now() - this.lastFrame)),
    );
  }
}
