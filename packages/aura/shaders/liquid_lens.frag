#version 460 core

// A lens of liquid glass: a rounded body that bends, magnifies and splits the colours of a
// picture of what lies beneath it, lit on its rim, with a drop shadow.
//
// The optics are a port of the lens in Liquid Glass UI's engine (MIT,
// https://github.com/bilalgursen/liquid-glass, src/components/liquid-glass/engine.ts): the
// same shape, bevel, bend, light and shadow, statement for statement where the two shading
// languages allow, and the same constants. What differs is what a web build of Flutter cannot
// do: there are no mip levels to read a softer picture from, so two softer pictures are handed
// in (the soft and far panels of uBack), and no screen-space derivatives, so one device pixel is a uniform.
//
// Lengths are in design units unless said otherwise: the lens is designed 120 units tall and
// uUnit is how many logical pixels one unit is on screen. The quad's origin is its top left.

#include <flutter/runtime_effect.glsl>

precision highp float;

// The quad this is drawn on, in logical pixels.
uniform vec2 uSize;
// The body: centre from the quad's top left, half size, corner radius.
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uRadius;
// The radius the bend follows: at least as round as the bend is deep (see uBand).
uniform float uFieldRadius;
// Logical pixels per design unit, and design units per device pixel.
uniform float uUnit;
uniform float uDevicePx;
uniform float uBevel;
// Width of the band that bends, when it does not follow the bevel (0: it does).
uniform float uBand;
// Light.
uniform float uRim;
uniform float uCaustic;
uniform float uInner;
uniform float uTopRefl;
uniform float uTopBase;
uniform float uRimWidth;
uniform float uFresnel;
uniform vec2 uLightDir;
uniform float uLightMix;
// Shadow.
uniform float uShadow;
uniform float uShadowSoft;
uniform float uShadowOffset;
// The colour of the surface the control lies on, the glass's own colour, and its line.
uniform vec3 uSurface;
uniform vec3 uColor;
uniform vec3 uBorder;
uniform float uBorderWidth;
uniform float uBorderAlpha;
// Refraction.
uniform float uRefract;
uniform float uMag;
uniform float uDisp;
uniform float uBlurCenter;
uniform float uBlurEdge;
uniform float uBlurShift;
// 1 = the glass is its own flat colour, 0 = perfectly clear.
uniform float uFrost;
uniform float uBendCurve;
uniform float uEdgeBand;
uniform float uSaturation;
// How a blur level becomes a share of the soft picture, and the least of it any reading takes.
uniform float uSoftScale;
uniform float uSoftFloor;
// Light let in at one point: centre from the lens centre, reach, amount.
uniform vec4 uGlow;
// White laid over the glass where a press landed: centre, radius, how white.
uniform vec4 uLight;
// What the rim mirrors: on its line, in the band inside it, the band's depth, the dimming.
uniform vec4 uMirror;
// How far the rim looks, the gain of what it sees, the far side's brightness and tint.
uniform vec4 uSeen;
// How much of the front layer (labels in the selected colour) rides on the glass.
uniform float uFrontMix;
// Glass this one melts into, as two drops of water do (the reference's COHESION, one neighbour
// of its four), in this glass's units: its centre from this glass's centre and its half size;
// its corner radius, the softness of the bridge between the two (0: there is no such glass),
// 1 where it is drawn over this glass, and how far the two have joined (0 to 1).
uniform vec4 uNear;
uniform vec4 uNearShape;
// What the two share across the bridge: that glass's colour and frost, its soft floor and its
// saturation.
uniform vec4 uNearTint;
uniform vec2 uNearLook;
// And how it bends the picture: its bevel, its bend, how much it magnifies and splits colour;
// its blur at the centre and at the edge, and the band its bend keeps to (0: its bevel).
uniform vec4 uNearBend;
uniform vec3 uNearBlur;
// A pane of glass behind this one, seen through it: its centre from this glass's centre and its
// half size; then its corner radius, how far this glass moves it inward (0: none), the depth
// from the wall over which that comes in, and the colour split on its edge. Lengths in this
// glass's units.
uniform vec4 uBehind;
uniform vec4 uBehindLook;
// Where the picture beneath lies, in logical pixels from the quad's top left: its top left and
// its size. A size of 0 is the quad itself, read exactly as it always was; another is a picture
// taken a little ahead of glass that moves, read where the glass now stands.
uniform vec4 uBackRect;
// The sides that are cut, 1 or 0: left, top, right, bottom. A cut side is an edge that is not
// the glass's own (a sheet's sides and foot are the screen's): there it neither bends nor is lit.
uniform vec4 uCut;
// 1 where the ground beneath is not known (no backdrop is declared): where the picture has
// nothing painted, the glass is clear and what is on screen beneath shows through it.
uniform float uClear;

// What lies beneath, sharp; the same a little soft; the same very soft; what rides on top.
uniform sampler2D uBack;
uniform sampler2D uFront;

out vec4 fragColor;

vec2 toUv(vec2 d) {
  vec2 uv = uBackRect.z > 0.0 ? (d * uUnit - uBackRect.xy) / uBackRect.zw : d * uUnit / uSize;
  return clamp(uv, vec2(0.0005), vec2(0.9995));
}

// The picture beneath comes three times in one image, one above the other: sharp, soft, far.
// One image is one picture to take, and taking pictures is what a frame of moving backdrop
// costs. A panel is read a little inside its top and bottom, so its neighbour never bleeds in.
vec4 panel(vec2 uv, float index) {
  float edge = 0.75 * uDevicePx / max(uBackRect.z > 0.0 ? uBackRect.w : uSize.y, 1.0);
  return texture(uBack, vec2(uv.x, (clamp(uv.y, edge, 1.0 - edge) + index) / 3.0));
}

// The picture beneath at a blur level: level 0 is sharp, and each level doubles the patch.
// softFloor: the least share of the soft picture the reading takes. Where nothing is painted it
// is the ground: uSurface, or for clear glass black and white in turn (insideClear).
vec3 backdrop(vec2 uv, float lod, float softFloor, vec3 ground) {
  vec4 c = panel(uv, 0.0);
  float t = max(clamp((exp2(lod) - 1.0) * uSoftScale, 0.0, 1.0), softFloor);
  if (t > 0.002) {
    c = mix(c, panel(uv, 1.0), t);
  }
  return c.rgb + (1.0 - c.a) * ground;
}

// What surrounds a point of the rim, very soft.
vec3 around(vec2 d, vec3 ground) {
  vec4 c = panel(toUv(d), 2.0);
  return c.rgb + (1.0 - c.a) * ground;
}

// The sharp bend: the picture at p pushed by bend, its colours split slightly.
// Glass over a ground it does not know (uClear) splits the colours where the picture is whole,
// and not across its edge: what lies beyond the edge is not in the picture to split, and one
// channel of it cannot show through without the others.
vec3 bentClear(vec2 p, vec2 bend, float split, float lod, float softFloor, vec3 ground) {
  vec4 r = panel(toUv(p + bend * (1.0 + split)), 0.0);
  vec4 g = panel(toUv(p + bend), 0.0);
  vec4 b = panel(toUv(p + bend * (1.0 - split)), 0.0);
  float t = max(clamp((exp2(lod) - 1.0) * uSoftScale, 0.0, 1.0), softFloor);
  if (t > 0.002) {
    r = mix(r, panel(toUv(p + bend * (1.0 + split)), 1.0), t);
    g = mix(g, panel(toUv(p + bend), 1.0), t);
    b = mix(b, panel(toUv(p + bend * (1.0 - split)), 1.0), t);
  }
  vec3 apart = vec3(r.r, g.g, b.b) + (1.0 - vec3(r.a, g.a, b.a)) * ground;
  vec3 whole = g.rgb + (1.0 - g.a) * ground;
  return mix(apart, whole, clamp(4.0 * max(abs(r.a - g.a), abs(b.a - g.a)), 0.0, 1.0));
}

vec3 bent(vec2 p, vec2 bend, float split, float lod, float softFloor, vec3 ground) {
  vec3 c;
  if (uClear > 0.5) {
    c = bentClear(p, bend, split, lod, softFloor, ground);
  } else {
    c = vec3(
      backdrop(toUv(p + bend * (1.0 + split)), lod, softFloor, ground).r,
      backdrop(toUv(p + bend), lod, softFloor, ground).g,
      backdrop(toUv(p + bend * (1.0 - split)), lod, softFloor, ground).b);
  }
  return c;
}

float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// A smooth union of two distances: within k of each other they run together.
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}

bool cutting() {
  return dot(uCut, vec4(1.0)) > 0.0;
}

// The body with cut sides: each runs a device pixel past its edge, so the glass is whole up to
// the quad's edge there, and a corner between two cut sides is square.
float cutShape(vec2 p) {
  vec4 grow = uCut * uDevicePx;
  vec2 q = p - (grow.zw - grow.xy) * 0.5;
  vec2 b = uHalf + (grow.xy + grow.zw) * 0.5;
  vec2 sides = vec2(q.x > 0.0 ? uCut.z : uCut.x, q.y > 0.0 ? uCut.w : uCut.y);
  return roundRect(q, b, sides.x * sides.y > 0.0 ? 0.0 : uRadius);
}

// This glass alone, and the glass it melts into.
float selfShape(vec2 p) {
  return cutting() ? cutShape(p) : roundRect(p, uHalf, uRadius);
}

// How much of the rim's bend and light is kept where the way out of the glass is dir: none
// facing a cut side, all facing a side that is not; round a corner that turns into a cut side
// it fades.
float uncut(vec2 dir) {
  float facing = dot(uCut, vec4(max(-dir.x, 0.0), max(-dir.y, 0.0), max(dir.x, 0.0), max(dir.y, 0.0)));
  return 1.0 - smoothstep(0.5, 1.0, facing);
}

// How far a cut side is moved out, where the glass is drawn as if that side were not there.
const float kFar = 4096.0;

// The body as if its cut sides were not there: each runs far out, and only the glass's own sides
// and the corners between two of them remain.
float keptShape(vec2 p) {
  vec4 grow = uCut * kFar;
  return roundRect(p - (grow.zw - grow.xy) * 0.5, uHalf + (grow.xy + grow.zw) * 0.5, uRadius);
}

// How far p lies from the nearest cut side.
float fromCut(vec2 p) {
  vec4 d = mix(vec4(kFar), vec4(uHalf + p, uHalf - p), uCut);
  return min(min(d.x, d.y), min(d.z, d.w));
}

float nearBox(vec2 p) {
  return roundRect(p - uNear.xy, uNear.zw, uNearShape.x);
}

// Its own shape, melted into glass within reach with softness k.
float joined(vec2 p, float k) {
  float s = selfShape(p);
  if (k > 0.0) {
    s = melt(nearBox(p), s, k);
  }
  return s;
}

// The shape: its own, melted into glass within reach.
float shape(vec2 p) {
  return joined(p, uNearShape.y);
}

// The body with corners at least as round as the bend is deep, joined with softness k.
float fieldJoined(vec2 p, float k) {
  float f = roundRect(p, uHalf, uFieldRadius);
  if (k > 0.0) {
    f = melt(nearBox(p), f, k);
  }
  return f;
}

float field(vec2 p) {
  return fieldJoined(p, uNearShape.y);
}

// The reference darkens linear colour; on sRGB values the same factor is k^(1/2.2).
float dim(float k) {
  return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2);
}

vec3 dim3(vec3 k) {
  return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2));
}

float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}

// The glass itself at one pixel: bend, light and line, over ground where nothing is painted.
// over: how far this point has gone over to the glass it melts into, 0 to 1 across the bridge.
vec3 glassAt(vec2 local, float dist, float over, vec3 ground) {
  // Across the bridge the two share their tint, their blur and their bend: none of the other's
  // deep in this glass, half on the line between them. Both quads find the same values on that
  // line, so it does not show.
  float bevel = mix(uBevel, uNearBend.x, over);
  float refract = mix(uRefract, uNearBend.y, over);
  float disp = mix(uDisp, uNearBend.w, over);
  float blurCenter = mix(uBlurCenter, uNearBlur.x, over);
  float blurEdge = mix(uBlurEdge, uNearBlur.y, over);
  float bendBand = mix(uBand, uNearBlur.z, over);
  float frost = mix(uFrost, uNearTint.a, over);
  vec3 color = mix(uColor, uNearTint.rgb, over);
  float softFloor = mix(uSoftFloor, uNearLook.x, over);
  float saturation = mix(uSaturation, uNearLook.y, over);
  float ny = local.y / uHalf.y;
  float nx = local.x / uHalf.x;
  float ly = local.y;
  float aa = max(uDevicePx, 1e-4);

  // Surface normal from the bevel height field.
  float e = 1.25;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * uEdgeBand, -dist);
  // The way out of the glass. Where two bodies have run together it turns round along the line
  // between them: there it shortens to nothing instead of flipping, and the bend and the light
  // that follow it fade with it. Everywhere else it is one unit long, as it always was.
  // It is read from a softer joining of the two than the outline's: the turn then takes a wide
  // band, and the picture is not squeezed into a line where the two bends meet head on.
  float wide = uNearShape.y * 3.0;
  float d0 = wide > 0.0 ? joined(local, wide) : dist;
  vec2 slope = vec2(joined(local + vec2(e, 0.0), wide) - d0, joined(local + vec2(0.0, e), wide) - d0) / e;
  vec2 dir = slope / max(length(slope), 0.6);

  // Refraction: magnify the middle, bend inwards at the rim, split colours slightly. A lens
  // with square corners (uBand > 0) bends deeper than its corner radius: the bend then follows
  // a shape whose corners are at least that round, or its direction would break along the
  // diagonals. Mask and light keep the real shape.
  float bendEdge = edge;
  vec2 bendDir = dir;
  if (bendBand > 0.0) {
    float fd = field(local);
    float f0 = wide > 0.0 ? fieldJoined(local, wide) : fd;
    vec2 fieldSlope =
        vec2(fieldJoined(local + vec2(e, 0.0), wide) - f0, fieldJoined(local + vec2(0.0, e), wide) - f0) / e;
    vec2 fieldDir = fieldSlope / max(length(fieldSlope), 0.6);
    // How much of the bend keeps to a band: all of it in glass that has one, none in glass
    // that has not, and by their shares across a bridge between the two.
    float banded = mix(step(1e-4, uBand), step(1e-4, uNearBlur.z), over);
    bendDir = mix(dir, fieldDir, banded);
    bendEdge = mix(edge, 1.0 - smoothstep(0.0, bendBand, -fd), banded);
  }
  // Each glass magnifies about its own middle. Across a bridge each hands over to the other,
  // so on the line between them both have moved the picture by the same amount: there is no
  // step in what is seen through the two.
  float ownMag = uMag * (1.0 - over);
  float theirMag = uNearBend.z * over;
  vec2 magnified = local
      - local * (1.0 - 1.0 / (ownMag * h + 1.0))
      - (local - uNear.xy) * (1.0 - 1.0 / (theirMag * h + 1.0));
  vec2 bend = -bendDir * refract * pow(bendEdge, uBendCurve);
  // Facing a cut side the picture is read straight, and the light below is not there. What a
  // corner lacks in roundness against the bend's depth, the edge runs out over straight, toward
  // the cut side.
  float kept = 1.0;
  float awayFromCut = kFar;
  if (cutting()) {
    awayFromCut = fromCut(local);
    float lack = uFieldRadius - uRadius;
    float run = lack > 0.0 ? smoothstep(0.0, lack, awayFromCut) : 1.0;
    bend *= uncut(bendDir) * run;
    kept = uncut(dir) * run;
  }
  float split = disp * 0.35;
  float lod = max(mix(blurCenter, blurEdge, pow(bendEdge, 1.3)) + uBlurShift, 0.0);
  vec3 glass = bent(uCenter + magnified, bend, split, lod, softFloor, ground);
  // A pane behind the glass keeps its place under the wall and is moved inward further in, fast
  // at first and then evenly. So its edge bends sharply where it meets the wall, swoops, and
  // runs level inside, and what lies beyond the pane shows between that edge and the wall. Past
  // the pane's edge and on its rim the glass shows the picture as it is, moved; further into
  // the pane, its own view.
  if (uBehindLook.y > 0.0) {
    float shift = uBehindLook.y * (1.0 - exp(-max(-dist, 0.0) / uBehindLook.z));
    float sd = roundRect(local + dir * shift - uBehind.xy, uBehind.zw, uBehindLook.x);
    float rim = 3.0 / uUnit;
    float seen = smoothstep(-rim, -0.4 * rim, sd);
    if (seen > 0.0) {
      glass = mix(glass, bent(uCenter + local, dir * shift, uBehindLook.w, 0.0, 0.0, ground), seen);
    }
  }
  if (saturation != 1.0) {
    glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, saturation), 0.0);
  }

  // Top reflection.
  float top = (1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase;
  glass *= dim3(1.0 - vec3(1.0, 1.0, 0.72) * top);

  // Frosted resting state: a still lens is its own flat colour.
  glass = mix(glass, color, frost);

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  if (cutting()) {
    innerBand *= kept;
    deepBand *= kept;
    ring *= kept;
  }
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * uInner * 2.2);
  glass *= dim(1.0 - deepBand * left * uInner * 2.0);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * uInner * 1.5);

  // Rim light + fresnel; leans a little towards the pointer when there is one.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, 1.0) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  if (cutting()) {
    rimLine *= kept;
    fresnel *= kept;
  }
  float fall = exp(-(ly / 30.0) * (ly / 30.0));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, uLightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);

  // What this point of the glass mirrors. The bevel is a curved mirror: its very edge looks
  // far out, the way the rim faces there, and the look shortens with depth, down to nothing at
  // the band's inner end. What the glass lies on is gathered the same way on the rim's inner
  // side: the mirror shows what differs from that.
  // The band is deeper than a corner is round. Read by the nearest edge, it would end in a step
  // along the corner's diagonal where a cut side becomes the nearer, so with cut sides it is the
  // nearest own side's, as if the cut side were not there, and it runs out toward the cut side
  // over the corner the bend follows.
  vec2 mirrorDir = dir;
  float mirrorDist = dist;
  float runOut = 1.0;
  if (cutting()) {
    mirrorDist = keptShape(local);
    vec2 keptSlope = vec2(keptShape(local + vec2(e, 0.0)) - mirrorDist, keptShape(local + vec2(0.0, e)) - mirrorDist) / e;
    mirrorDir = keptSlope / max(length(keptSlope), 0.6);
    runOut = smoothstep(0.0, uFieldRadius, awayFromCut);
  }
  float into = clamp(-mirrorDist / max(uMirror.z, 1e-3), 0.0, 1.0);
  float look = uSeen.x * (1.0 - into);
  vec2 rimAt = uCenter + local - mirrorDir * mirrorDist;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float share = 0.25 + 0.1 * float(i) - 0.025 * float(i) * (float(i) - 1.0);
    float ahead = look * (0.4 + 0.3 * float(i));
    seen += around(rimAt + mirrorDir * ahead, ground) * share;
    under += around(rimAt - mirrorDir * min(ahead, inside), ground) * share;
  }
  vec3 lies = abs(under - ground);
  under = mix(ground, under, smoothstep(0.08, 0.24, max(max(lies.r, lies.g), lies.b)));
  // The light is white where it lands; the far side and the bottom are lit by what bounces
  // back from the surroundings, and take their colour (white from anything dark or grey).
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uSeen.w);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uSeen.z, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim));

  // Reflection: a neighbour of another colour shows on the rim that faces it; a darker one
  // dims it a little.
  vec3 differs = (seen - under) * uSeen.y;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  float band = (1.0 - into) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  if (cutting()) {
    band *= runOut;
  }
  float mirror = min(max(rimLine * uMirror.x, band), 1.0) * much;
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  // Glow: light let in at one point. It paints nothing: it brightens what is there. The
  // reference multiplies the colour up, which on its grey grounds is the same as adding grey
  // light; on a tinted ground a multiply turns the tint loud (navy comes up lavender), so here
  // the light added is without colour.
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    float glowAt = uGlow.w * exp(-dot(gd, gd));
    float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
    glass += vec3(pow(glassL, 1.0 / (1.0 + glowAt)) - glassL);
  }

  // The light of a press: white laid over the glass, strongest where the press landed.
  if (uLight.w > 0.0) {
    float white = uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0);
    glass = mix(glass, vec3(1.0), min(white, 1.0));
  }

  // Caustic: warm light gathering inside the bottom edge. (Its last use of down: facing a cut
  // foot, it is not there.)
  if (cutting()) {
    down *= kept;
  }
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic;

  // A flat line just inside the edge.
  glass = mix(glass, uBorder, smoothstep(-uBorderWidth - aa, -uBorderWidth + aa, dist) * uBorderAlpha * step(1e-4, uBorderWidth));

  return glass;
}

// The glass at one pixel over the shadow where its edge thins, on the ground it lies on.
// cover: how much of the glass this quad draws here, where it shares a body with other glass.
vec4 inside(vec2 px, vec2 local, float dist, float mask, float cover, float over, vec4 outsideCol) {
  vec3 glass = glassAt(local, dist, over, uSurface);
  vec4 col = outsideCol * (1.0 - mask) + vec4(clamp(glass, 0.0, 1.0), 1.0) * (mask * cover);
  // The front layer (labels in the selected colour) sits on the frosted lens and fades as it clears.
  vec4 fg = texture(uFront, clamp(px / uSize, vec2(0.0005), vec2(0.9995))) * mask * cover * uFrontMix;
  return fg + col * (1.0 - fg.a);
}

// The same over a ground it does not know (uClear). The glass is drawn twice, over black and
// over white: over black is what it lays on the ground, and the two differ by how much of the
// ground comes through. Where the picture has nothing, that is all of it but the light, the
// shading and the tint the glass adds, so the ground shows through unbent; where the picture is
// whole, none of it, and the glass is as inside() draws it.
vec4 insideClear(vec2 px, vec2 local, float dist, float mask, float cover, float over, vec4 outsideCol) {
  vec3 overBlack = clamp(glassAt(local, dist, over, vec3(0.0)), 0.0, 1.0);
  vec3 overWhite = clamp(glassAt(local, dist, over, vec3(1.0)), 0.0, 1.0);
  float through = clamp(dot(overWhite - overBlack, vec3(1.0 / 3.0)), 0.0, 1.0);
  // What is laid on is never brighter than it covers: light over the ground is a white veil.
  float laid = max(1.0 - through, max(overBlack.r, max(overBlack.g, overBlack.b)));
  vec4 col = outsideCol * (1.0 - mask) + vec4(overBlack, laid) * (mask * cover);
  vec4 fg = texture(uFront, clamp(px / uSize, vec2(0.0005), vec2(0.9995))) * mask * cover * uFrontMix;
  return fg + col * (1.0 - fg.a);
}

void main() {
  vec2 px = FlutterFragCoord().xy;
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);
  float ny = local.y / uHalf.y;

  // Drop shadow: tight + ambient, kept near the glass, faded before the quad's edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  float outside = smoothstep(-4.0, 14.0, dist);
  float near = 1.0 - smoothstep(-6.0, uShadowSoft, shape(local - vec2(0.0, uShadowOffset)));
  float far = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, shape(local - vec2(0.0, uShadowOffset * 1.6)));
  float border = min(min(px.x, px.y), min(uSize.x - px.x, uSize.y - px.y));
  float sh = clamp((near + far) * uShadow * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 7.0, border);
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  // Melted into other glass, two quads draw one body: each its own side of the line where the
  // two glasses are as near. Along that line they cross-fade over a few pixels: the one beneath
  // draws its glass a little past the line and the one above fades in over it. The shadow the
  // two cast together is shared the same way.
  float cover = 1.0;
  float over = 0.0;
  if (uNearShape.y > 0.0) {
    float side = selfShape(local) - nearBox(local);
    over = clamp(0.5 + side / uNearShape.y, 0.0, 1.0);
    float fade = 4.0 / uUnit;
    cover = uNearShape.z > 0.5 ? 1.0 - step(fade + 2.0 * uDevicePx, side) : 1.0 - smoothstep(-fade, fade, side);
    outsideCol *= mix(1.0, clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0), uNearShape.w);
  }

  float aa = max(uDevicePx, 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  // Outside the glass the shadow is the whole pixel. (One exit from main: a second `return`
  // beside texture reads does not compile everywhere.)
  if (mask * cover <= 0.0) {
    fragColor = outsideCol * (1.0 - mask);
  } else if (uClear > 0.5) {
    fragColor = insideClear(px, local, dist, mask, cover, over, outsideCol);
  } else {
    fragColor = inside(px, local, dist, mask, cover, over, outsideCol);
  }
}
