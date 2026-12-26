/** Snow that lies and rain that has fallen on a ground and on what is built there. */
import { rainRings } from "../waters/rain-rings";

/**
 * The ground as it is seen from above: how high what lies open to the sky is, how much people tread there, and how much of
 * the ground has a roof over it. `half`: metres that it goes out to either side.
 */
export const overheadGlsl = (half: number) => /* glsl */ `
uniform sampler2D uOverhead;
/** Where that is in any map of all this ground. */
vec2 groundUv(vec2 p) { return p / ${(2 * half).toFixed(1)} + 0.5; }
vec4 overheadAt(vec2 p) { return texture2D(uOverhead, groundUv(p)); }
/** From 0, open to the sky, to 1, under something. */
float roofedAt(vec3 at) { return smoothstep(0.2, 0.45, overheadAt(at.xz).r - at.y) * step(max(abs(at.x), abs(at.z)), ${half.toFixed(1)}); }
`;

/** `snowDeep(p)`: metres of it on the ground there; `snowLit(...)`: how it looks. Needs `overheadGlsl`, `common`, `groundNoise` and `landLight`. */
export const snowGlsl = /* glsl */ `
/** Metres that it lies deep where nobody has gone. */
uniform float uDeep;
/** How much of it is trodden there: ragged along the edges. */
float troddenAt(vec2 p, float gone) { return smoothstep(0.2, 0.75, gone + 0.4 * (noise2(p * 2.6) - 0.5) * step(0.01, gone)); }
float snowDeep(vec2 p) {
	vec4 seen = overheadAt(p);
	float open = 1.0 - smoothstep(0.25, 0.8, seen.b);
	return uDeep * open * mix(0.84 + 0.32 * noise2(p * 0.7), 0.1, troddenAt(p, seen.g));
}
/** Metres that those who have just gone there have pressed it down, or heaped it up. */
uniform sampler2D uTreads;
/** The middle of what that shows, how wide it is, and 0 if nobody has. */
uniform vec4 uTreadsAt;
float treadAt(vec2 p) {
	vec2 uv = (p - uTreadsAt.xy) / uTreadsAt.z + 0.5;
	vec2 in_ = step(abs(uv - 0.5), vec2(0.499));
	return textureLod(uTreads, uv, 0.0).r * in_.x * in_.y * uTreadsAt.w;
}
/** The dents of many feet, in metres: each its own way round. */
float footprints(vec2 p) {
	float deep = 0.0;
	for (int k = 0; k < 2; k++) {
		vec2 q = p / 0.36 + float(k) * 7.37;
		vec2 id = floor(q);
		vec2 off = (fract(q) - 0.5 - 0.3 * (vec2(hash(vec3(id, 3.0)), hash(vec3(id, 5.0))) - 0.5)) * 0.36;
		float turn = 6.28 * hash(vec3(id, 7.0 + float(k)));
		off = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * off;
		// A sole and a heel.
		float sole = length((off - vec2(0.0, 0.035)) / vec2(0.047, 0.082));
		float heel = length((off + vec2(0.0, 0.092)) / vec2(0.034, 0.038));
		deep = max(deep, (1.0 - smoothstep(0.75, 1.1, min(sole, heel))) * step(0.3, hash(vec3(id, 11.0))));
	}
	return deep;
}
const vec3 SNOW = vec3(0.86, 0.875, 0.905);
/** Fine glints of its crystals, where one is near enough to see them. */
float glinting(vec2 p, vec3 view, float px) {
	vec2 id = floor(p * 260.0);
	float own = hash(vec3(id, floor(dot(view, vec3(31.0, 17.0, 23.0)))));
	return step(0.9965, own) * (1.0 - smoothstep(0.002, 0.006, px));
}
`;

/** A coat of snow (../../algorithms/snow): each corner where it lies, and how far it is raised from there. */
export const coatVertex = /* glsl */ `
attribute vec3 aLift;
uniform float uCover;
/** How much of it has stayed: it slides off what is tilted. */
uniform float uStays;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
	vec4 world = modelMatrix * vec4(position + aLift * uCover * uStays, 1.0);
	vWorld = world.xyz;
	vNormal = mat3(modelMatrix) * normal;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
/** `light`: `common`, `groundNoise`, `shadowGlsl` and `landLight`; `lamps`: `lampsOn`. */
export const coatFragment = (
	light: string,
	lamps: string,
	overhead: string,
) => /* glsl */ `
${light}
${lamps}
${overhead}
${snowGlsl}
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 flat_ = normalize(vNormal);
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec2 q = vWorld.xz + vWorld.y * vec2(0.7, 0.4);
	float rough = (0.006 * noise2(q * 7.0) + 0.0022 * noise2(q * 31.0)) * (1.0 - smoothstep(0.01, 0.05, px));
	vec3 n = reliefNormal(flat_, dFdx(vWorld), dFdy(vWorld), dFdx(rough), dFdy(rough), 1.0);
	float shade = shadowAt(vWorld, flat_);
	vec3 fall = litWith(n, shade) + lampsOn(vWorld, n);
	vec3 seen = SNOW * (0.95 + 0.07 * noise2(q * 1.3)) * fall;
	seen += uSunColour * uSunStrength * glinting(q, view, px) * (1.0 - shade * uShadowStrength) * 0.6;
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;

/**
 * Rain on what is level: a film that draws out the lights and all that stands there, and puddles that mirror them, in which
 * drops fall. `wetted(seen, at, n, view, px, film, holds, roofed)`: what one sees there then; film: how smooth it is when it is
 * wet; holds: whether puddles stand on it; high: metres that it stands out there. Needs `common`, `groundNoise` and
 * `overheadGlsl`.
 */
export const wetGlsl = /* glsl */ `
${rainRings}
/** How much of the ground they cover; and metres of water over each place, less than 0 where that is dry. */
uniform float uPuddles;
uniform sampler2D uPuddled;
/** What a level ground throws back, ever more blurred; and where a place of the scene is in it. */
uniform sampler2D uWetBack;
uniform mat4 uWetSeen;
vec3 thrownBack(vec3 at, vec3 ray, float blur, float drawn) {
	vec3 sky = skyAt(ray);
	vec3 sum = vec3(0.0);
	vec3 lights = vec3(0.0);
	float all = 0.0;
	for (int k = -3; k <= 3; k++) {
		float off = float(k);
		vec3 one = normalize(vec3(ray.x, max(ray.y + drawn * off, 0.004), ray.z));
		vec4 q = uWetSeen * vec4(at + one * 6.0, 1.0);
		vec2 uv = q.xy / max(q.w, 1e-3);
		vec2 in_ = smoothstep(vec2(-0.02), vec2(0.03), uv) * smoothstep(vec2(1.02), vec2(0.97), uv);
		vec4 there = textureLod(uWetBack, clamp(uv, 0.0, 1.0), blur) * in_.x * in_.y * step(0.0, q.w);
		float much = 1.0 - 0.2 * abs(off);
		sum += much * (there.rgb + sky * (1.0 - min(there.a, 1.0)));
		// (A light is drawn out further than what it stands before.)
		lights += much * there.rgb * smoothstep(0.55, 1.1, max(there.r, max(there.g, there.b)));
		all += much;
	}
	return (sum + 0.55 * lights) / all;
}
vec3 wetted(vec3 seen, vec3 at, vec3 n, vec3 view, float px, float film, float holds, float roofed, float high) {
	float wet = uWet * (1.0 - uCover) * (1.0 - 0.9 * roofed);
	if (wet * max(film, holds) < 0.01) return seen;
	vec2 p = at.xz;
	// (Level in each hollow: so its shore goes round what stands out there, and along the joints.)
	float water = textureLod(uPuddled, groundUv(p), 0.0).r - high + 0.0016 * (noise2(p * 5.1) - 0.5) - 0.06 * (1.0 - holds);
	float puddle = smoothstep(-0.0004, 0.0012 + 0.03 * px, water) * step(0.01, uPuddles) * step(0.001, holds);
	// (The film lies as rough as the stone does: what one sees in it is drawn out and broken.)
	float close = 1.0 - smoothstep(0.01, 0.05, px);
	vec2 rough = (vec2(noise2(p * 37.0), noise2(p * 37.0 + 19.0)) - 0.5) * 0.13 * close;
	vec2 lean = mix(rough, rained(p, px) * 0.8, puddle);
	vec3 face = normalize(n + vec3(lean.x, 0.0, lean.y));
	float up = max(dot(face, view), 0.02);
	float thrown = 0.02 + 0.98 * pow(1.0 - up, 5.0);
	vec3 ray = reflect(-view, face);
	ray.y = abs(ray.y);
	vec3 back = thrownBack(at, ray, mix(2.6, 0.3, puddle), mix(0.075, 0.005, puddle));
	float crumbs = 0.72 + 0.56 * noise2(p * 9.0) * mix(1.0, noise2(p * 61.0) * 2.0, close);
	float shine = mix(film * (0.14 + 0.8 * thrown) * crumbs, min(0.17 + 1.1 * thrown, 0.92), puddle);
	seen *= 1.0 - wet * mix(0.3 * film, 0.58, puddle);
	seen = mix(seen, back, wet * shine);
	// Lamps and lit windows show in it more than all else does.
	float bright = max(max(back.r, max(back.g, back.b)) - 0.55, 0.0);
	return seen + mix(back, vec3(dot(back, vec3(0.3, 0.59, 0.11))), 0.25) * bright * wet * mix(0.45 * film * crumbs, 0.2, puddle);
}
`;

/** Where drops hit what lies open to the sky: a few of them thrown up again, for a moment. */
export const splashVertex = (overhead: string) => /* glsl */ `
uniform float uClock;
uniform float uRain;
${overhead}
/** Its own number, from 0 to 1, and three more. */
attribute vec4 aSeed;
varying vec2 vAt;
varying float vAge;
varying float vOwn;
varying vec3 vWorld;
const float SIDE = 20.0;
const float LASTS = 0.42;
float own(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
void main() {
	float t = uClock / LASTS + aSeed.x * 7.0;
	float turn = floor(t);
	// (It is over long before the next one.)
	vAge = fract(t) * 1.9;
	vec2 there = vec2(own(vec3(aSeed.y, turn, 1.0)), own(vec3(aSeed.z, turn, 2.0))) * SIDE;
	vec2 middle = cameraPosition.xz + normalize(vec2(-viewMatrix[0][2], -viewMatrix[2][2]) + 1e-5) * (0.5 * SIDE - 1.0);
	there += SIDE * floor((middle - there) / SIDE + 0.5);
	float high = overheadAt(there).r;
	vec3 at = vec3(there.x, high + 0.004, there.y);
	float far = length(cameraPosition - at);
	float shown = step(vAge, 1.0) * step(aSeed.w, uRain) * step(-0.9, high) * step(far, 24.0) * step(max(abs(there.x), abs(there.y)), 27.0);
	vAt = position.xy;
	vOwn = own(vec3(aSeed.xy, turn));
	vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
	vec2 size = (0.7 + 0.6 * aSeed.w) * vec2(0.05, 0.08) * (1.0 + 0.035 * far) * shown;
	vWorld = at + right * position.x * size.x + vec3(0.0, (position.y * 0.5 + 0.5) * size.y, 0.0);
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
export const splashFragment = (light: string, lamps: string) => /* glsl */ `
${light}
${lamps}
varying vec2 vAt;
varying float vAge;
varying float vOwn;
varying vec3 vWorld;
void main() {
	float there = 0.0;
	for (int k = 0; k < 5; k++) {
		vec3 own = fract(sin(vec3(1.0, 2.0, 3.0) * (vOwn * 91.7 + float(k) * 12.9)) * 4375.85);
		vec2 at = vec2((float(k) * 0.5 - 1.0 + 0.5 * (own.x - 0.5)) * vAge, -0.95 + (3.2 + 4.0 * own.y) * vAge * (1.0 - vAge));
		there = max(there, 1.0 - smoothstep(0.05 + 0.05 * own.z, 0.14 + 0.09 * own.z, length((vAt - at) * vec2(1.0, 1.5))));
	}
	// The rim that it goes up from.
	float rim = abs(length(vec2(vAt.x, (vAt.y + 0.93) * 4.0)) - 0.25 - 0.7 * vAge);
	there = max(there, 0.7 * (1.0 - smoothstep(0.05, 0.22, rim)));
	float much = there * (1.0 - vAge * vAge) * 0.45;
	if (much < 0.01) discard;
	vec3 view = normalize(cameraPosition - vWorld);
	vec3 seen = 0.12 + 0.6 * uSkyAmbient + 0.5 * skyAt(vec3(0.0, 0.3, 0.95)) + lampsOn(vWorld, vec3(0.0, 1.0, 0.0));
	gl_FragColor = vec4(fogged(seen, length(cameraPosition - vWorld), view), much);
}
`;
