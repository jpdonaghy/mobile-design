import { landscapeCore, names } from './catalog.ts';
// Scene constants are shared by both shaders and the renderer.
const constants = names.map((name, i) => `const int ${name.toUpperCase().replaceAll('-', '_')}=${i};`).join('\n');
// An additive point pass over the canvas or the event horizon’s dark center.
// The CPU never walks a moving drawing.
export const vertexSource = `#version 300 es
precision highp float;
layout(location=0) in vec4 grain;
layout(location=1) in vec4 pigment;
layout(location=2) in vec4 wind;
layout(location=3) in vec4 origin;
layout(location=4) in vec4 ink;
uniform vec3 logo;
uniform bool useRamp;
uniform vec3 ramp[5];
uniform float time, ratio, zoom, intro, edgeScale;
const float core = ${landscapeCore.toFixed(1)};
uniform vec2 centre, view, anchor;
uniform highp int scene;
${constants}
out vec4 col;
out float size, focus, beat;
out vec2 shadowCoord;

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
  // Spend more of the same 22-second cycle on the rapidly falling lip.
  u-=.028*sin(6.283185*(u-.410));
  float q=fract(u);
  vec4 flow=smoothFlow(q);
  float toe=flow.r;
  float wet=flow.a;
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
  float release=(q-.357)*8.4;
  float flight=softPositive(release,.089)-softPositive(release-.86,.133);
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
    life*=1.+.013*b+.009*sin(46.*s+j*.38);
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
    a*=(smoothstep(-.042,.20,h))*(1.-smoothstep(.502,.641,q));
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
    p=beach(s,d,(softPositive(h,.053))+.028*rough)+vec2(j,b*3.);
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
}
void main() {
  vec2 p=grain.xy;
  float t=time, a=grain.w;
  float phase=wind.z+t*wind.w;
  focus=pigment.w;
  shadowCoord=vec2(0.);
  if(scene==-1) {
    shadowCoord=vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.-1.;
    p=vec2(974.,384.)+150.*shadowCoord;
  } else if(scene==EVENT_HORIZON && wind.w>0. && !(wind.x==5. && wind.y==7.)){
    float section=fract(phase);
    p+=wind.xy*(section-.5);
    a*=smoothstep(0.,.19,min(section,1.-section))*1.24;
  } else if(scene==SHOREBREAK && focus>=20.){
    surf(p,a,focus,wind,t);
  } else if(scene==WILLOW && focus>=41.){
    pool(p,a,focus,wind,t);
  } else if(scene==NORTHERN_LIGHTS && focus>=54.){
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
  } else if(scene==NORTHERN_LIGHTS && focus==53.){
    p+=wind.x*vec2(.39,1.03)*sin(t*.49+wind.y*3.);
    focus=0.;
  } else if(scene==PASSAGE && (focus==11. || focus==12.)) {
    float h=abs(wind.x),s=sign(wind.x);
    float old=sin(wind.z-.63*h);
    float flap=sin(phase-.63*h);
    float shift=sin(t*.24+wind.z)-sin(wind.z);
    p.x+=wind.y*(h*s*16.*(old*old-flap*flap)+15.*shift);
    p.y+=wind.y*(h*78.66*(old-flap)+7.*(flap-old)+10.*shift);
    float distanceScale=.85;
    p.x-=32.*distanceScale*sin(.17*t);
    p.y-=16.*distanceScale*sin(.22*t+wind.w*4.);
    focus=focus==12.?12.:0.;
  } else if(scene==WILLOW && wind.w==.37) {
    p.x+=wind.x*(sin(phase-wind.y*1.9)+.42*cos(t*.8-2.4*wind.y+p.x*.004));
    p.y+=wind.y*1.6*sin(phase);
  } else if(scene==MOON_JELLY && !(wind.x==5. && wind.y==7.)) {
    // The rim contracts, then opens. The impulse arrives later in the arms.
    float wave=t*.66-p.y*.004;
    float push=sin(wave)+.2*sin(2.*wave+.4);
    float wake=sin(t*.43-p.y*.011+wind.w)*wind.z;
    vec2 v=wind.xy*push+vec2(wake,wake*.24);
    p+=mat2(.844,.536,-.536,.844)*v;
    p+=vec2(6.*sin(.21*t),9.*cos(.32*t));
    a*=.95+.05*cos(wave*2.+p.x*.009);
  } else {
    p+=wind.xy*vec2(sin(phase),cos(phase*1.07));
    if(scene==WISH && wind.x==0.)p+=vec2(-7.,2.)*smoothstep(0.,1.,(881.-p.y)/440.)*sin(t*.37);
    if(scene==TOTALITY && wind.w==.22) a*=.89+.17*sin(t*.56+phase*8.+p.x*.026);
    if(scene==SIGNATURE)a*=.88+.19*sin(p.x*.008-t*.29+p.y*.004);
    if(wind.x==5.)a*=.71+.29*sin(phase*3.);
  }
  vec2 screen=centre+(p-anchor)*zoom;
  if(edgeScale>0.) {
    float dx=p.x-anchor.x;
    screen.x+=(dx-clamp(dx,-core,core))*edgeScale;
  }

  float d=grain.z*zoom*ratio;
  vec3 tint=pigment.rgb;
  if(useRamp) tint=mix(tint,ramp[gl_VertexID % 5],.85);
  if(intro<1. && scene>=0) {
    // Break the stroke from the end of the brush back towards the capital.
    float seed=fract(float(gl_VertexID)*.618034);
    float band=origin.y*.024+origin.x*.006;
    float fold=sin(band+.9*sin(origin.x*.009));
    float delay=.29*clamp((1210.-origin.x)/1000.,0.,1.)+.08*seed+.047*(1.+fold);
    float arrival=scene==NORTHERN_LIGHTS ? min(1.,intro*1.39) : intro;
    float k=clamp((arrival-delay)/(.48+.07*seed),0.,1.);
    float h=k*k*(3.-2.*k);
    float bow=sin(3.141593*h);
    vec2 start=logo.xy+(origin.xy-vec2(720.,408.))*logo.z;
    vec2 path=vec2(fold*44.+30.,-97.+sin(band*.42)*71.);
    if(scene==EVENT_HORIZON || scene==TOTALITY) {
      // Differential turn around the shadow. The outer dust lags the rim.
      vec2 centrePx=centre+(vec2(974.,384.)-anchor)*zoom;
      vec2 q=screen-centrePx;
      float phi=-bow*(.56+175./(length(q)/zoom+97.)+.14*fold);
      float c=cos(phi),s=sin(phi);
      screen=centrePx+mat2(c,s,-s,c)*q;
      path=vec2(24.*fold,-61.+56.*cos(band*.5));
    } else if(scene==SHOREBREAK) {
      path+=vec2(117.*sin(h*4.4),-67.*cos(origin.x*.008+h*3.3));
    } else if(scene==WILLOW || scene==NORTHERN_LIGHTS){
      path.y-=102.*sin(k*2.7)+41.*sin(p.x*.018);
    } else if(scene==MOON_JELLY || scene==WISH) {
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
  // Cull submerged foam and light hidden behind the mountains before rasterization.
  if((scene==SHOREBREAK || scene==NORTHERN_LIGHTS) && a<=0.) gl_Position=vec4(-3.,-3.,0.,1.);
  size=diameter/gl_PointSize;
  beat=sin(t*2.8+grain.x*.82+grain.y*.12);
  col=vec4(tint,a*min(1.,d*d));
}`;

export const fragmentSource = `#version 300 es
precision highp float;
in vec4 col;
in float size,focus,beat;
in vec2 shadowCoord;
uniform highp int scene;
${constants}
uniform float intro;
out vec4 pixel;
void main() {
  if(scene==-1){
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
