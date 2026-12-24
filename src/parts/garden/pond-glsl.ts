import { WATER } from "./pond-shape";

const f = (n: number) => n.toFixed(4);

/** How the pond's face lies: hardly moved by the wind, and by each drop of the rain. Needs `common` and `groundNoise`. */
const ripples = /* glsl */ `
uniform float uWind;
uniform float uRain;
/** Rings of the drops that fell on squares \`size\` metres wide. */
vec2 rings(vec2 p, float size, float key) {
	vec2 q = p / size;
	vec2 id = floor(q);
	float beat = 1.35;
	float own = hash(vec3(id, key));
	float t = uClock / beat + own;
	float drop = floor(t);
	float age = fract(t);
	vec2 at = id + 0.25 + 0.5 * vec2(hash(vec3(id, key + drop * 1.7)), hash(vec3(id, key + 5.0 + drop * 2.3)));
	vec2 off = (q - at) * size;
	float far = length(off);
	float ring = far - age * 0.24;
	float lets = step(hash(vec3(id, key + drop * 3.1)), uRain) * step(1e-3, uRain);
	float fades = (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.06, age);
	// (None comes over its square's edge.)
	vec2 to = min(q - id, 1.0 - (q - id));
	fades *= smoothstep(0.0, 0.12, min(to.x, to.y));
	return lets * fades * 0.42 * sin(ring * 190.0) * exp(-ring * ring * 5200.0) * off / max(far, 1e-3);
}
/** How it leans at \`p\` on the land; \`px\`: metres that a pixel covers there. */
vec2 ripplesAt(vec2 p, float px) {
	float e = max(0.05, px);
	vec2 slow = p * 0.75 + vec2(uClock * 0.05, uClock * 0.034);
	vec2 other = p * 2.3 - vec2(uClock * 0.11, -uClock * 0.07);
	float force = 0.003 + 0.017 * uWind * smoothstep(0.35, 0.75, noise2(p * 0.09 + uClock * 0.03));
	// (Of ripples narrower than a pixel none is seen by itself.)
	vec2 seen = 1.0 - smoothstep(vec2(0.1, 0.035), vec2(0.6, 0.16), vec2(px));
	vec2 lean = seen.x * force * (vec2(noise2(slow + vec2(e, 0.0)), noise2(slow + vec2(0.0, e))) - noise2(slow)) / e;
	lean += seen.y * 0.34 * force * (vec2(noise2(other + vec2(e, 0.0)), noise2(other + vec2(0.0, e))) - noise2(other)) / e;
	float close = 1.0 - smoothstep(0.012, 0.05, px);
	if (uRain > 0.001 && close > 0.0) lean += close * (rings(p, 0.52, 3.0) + rings(p + 0.31, 0.37, 11.0));
	return lean;
}
/** How much of the light is thrown back by it, and does not go in, along a ray that rises by \`up\`. */
float thrownBack(float up) { return 0.02 + 0.98 * pow(1.0 - clamp(up, 0.0, 1.0), 5.0); }
/** What is left of what lies \`deep\` under it. */
float clearTo(float deep, float up) { return exp(-deep * 2.3 / sqrt(1.0 - (1.0 - up * up) / 1.77)); }
`;

export const waterVertex = /* glsl */ `
uniform vec2 uBase;
attribute float aDeep;
varying vec3 vWorld;
varying vec2 vPlace;
varying float vDeep;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vPlace = world.xz + uBase;
	vDeep = aDeep;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
export const waterFragment = (light: string) => /* glsl */ `
${light}
${ripples}
/** The land and all on it as the water shows it, where that is in this picture, and how far that one goes to its sides. */
uniform sampler2D uMirror;
uniform mat4 uMirrored;
uniform vec2 uMirrorReach;
varying vec3 vWorld;
varying vec2 vPlace;
varying float vDeep;
void main() {
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec2 lean = ripplesAt(vPlace, px);
	vec3 n = normalize(vec3(-lean.x, 1.0, -lean.y));
	float up = max(dot(n, view), 0.02);
	vec3 back = reflect(-view, n);
	back.y = abs(back.y);
	vec4 clip = uMirrored * vec4(vWorld, 1.0);
	vec2 uv = clip.xy / clip.w;
	// A face that leans throws it back twice as far off.
	vec2 ahead = -normalize(view.xz + 1e-5);
	uv += uMirrorReach * vec2(dot(lean, vec2(-ahead.y, ahead.x)), -dot(lean, ahead));
	// Further off what it shows is drawn out up and down, by all the ripples in a pixel.
	float drawn = uMirrorReach.y * (0.0015 + 0.0085 * uWind) * smoothstep(0.05, 0.3, px);
	vec4 seen = vec4(0.0);
	for (int k = 0; k < 4; k++)
		seen += 0.25 * texture2D(uMirror, clamp(uv + vec2(0.0, drawn * (float(k) - 1.5)), 0.002, 0.998));
	seen.rgb /= max(seen.a, 1e-3);
	vec3 mirrored = mix(skyAt(back), seen.rgb, seen.a);
	mirrored += uSunColour * uGlint * (1.0 - seen.a) * 9.0 * pow(max(dot(back, uSunDir), 0.0), 900.0);
	float back_ = thrownBack(up);
	float deep = max(vDeep, 0.0);
	float through = clearTo(deep, up);
	// Green and brown with what lives in it.
	float shade = shadowAt(vWorld, vec3(0.0, 1.0, 0.0));
	vec3 murk = vec3(0.105, 0.125, 0.072) * (uSkyAmbient + uSunColour * uSunStrength * max(uSunDir.y, 0.0) * 0.8 * (1.0 - 0.85 * shade * uShadowStrength));
	// (Over its last finger's breadth it is but wet ground.)
	float edge = smoothstep(0.0, 0.035, vDeep);
	vec3 own = mirrored * back_ + murk * (1.0 - back_) * (1.0 - through);
	float covers = 1.0 - (1.0 - back_) * through;
	gl_FragColor = vec4(mix(own, fogged(own / max(covers, 1e-3), dist, view) * covers, step(20.0, dist)), covers) * edge;
}
`;

/** Of the model (scripts/garden/carp.py): how high its middle line lies over its fins' tips. */
const UP = 0.118;
/** `aFish`: where one is, x and z, how deep and which way it goes; `aSwims`: its size, the beat of its tail, its kind, a number. */
export const carpVertex = /* glsl */ `
uniform float uClock;
attribute vec4 aFish;
attribute vec4 aSwims;
varying vec3 vOn;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vKind;
varying float vDeep;
void main() {
	vec3 p = position - vec3(0.0, ${f(UP)}, 0.0);
	// Bent from side to side, more towards its tail; its head hardly.
	float back = 0.3 - p.z;
	float bend = 0.16 * back * back * sin(aSwims.y - back * 6.5);
	float turn = 0.32 * back * cos(aSwims.y - back * 6.5) * -0.9;
	vOn = p;
	p.x += bend;
	vec3 n = normal;
	n.xz = vec2(n.x, n.z + turn * n.x);
	p *= aSwims.x;
	float c = cos(aFish.w);
	float s = sin(aFish.w);
	// (Its nose is along z; \`aFish.w\` counts from x to z.)
	vec3 at = vec3(p.z * c + p.x * s, p.y, p.z * s - p.x * c);
	vNormal = vec3(n.z * c + n.x * s, n.y, n.z * s - n.x * c);
	vDeep = max(0.01, aFish.z - at.y);
	// From above it looks nearer than it is.
	vec3 world = vec3(aFish.x + at.x, ${f(WATER)} - 0.76 * vDeep, aFish.y + at.z);
	vWorld = world;
	vKind = aSwims.zw;
	gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
	// What hides the water there hides it, and nothing else does: it is as far away as the water over it, its back before its belly.
	vec3 toEye = cameraPosition - world;
	vec3 over = world + toEye * clamp((${f(WATER)} - world.y) / max(toEye.y, 1e-3), 0.0, 1.0);
	over += normalize(toEye) * (0.02 + 0.1 * (p.y + 0.12));
	vec4 there = projectionMatrix * viewMatrix * vec4(over, 1.0);
	gl_Position.z = there.z / there.w * gl_Position.w;
}
`;
export const carpFragment = (light: string) => /* glsl */ `
${light}
${ripples}
varying vec3 vOn;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vKind;
varying float vDeep;
void main() {
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 n = normalize(vNormal);
	float key = vKind.y * 31.0;
	// Its colours lie on it in patches from its head to its tail; its belly has none.
	float upper = smoothstep(-0.03, 0.02, vOn.y);
	float body = 1.0 - smoothstep(0.05, 0.075, abs(vOn.x));
	float patches = noise2(vec2(vOn.z * 7.5 + key, vOn.x * 9.0 + 0.4 * vOn.y * 9.0)) + 0.25 * (noise2(vec2(vOn.z * 23.0 + key, vOn.x * 27.0)) - 0.5);
	float spots = noise2(vec2(vOn.z * 13.0 - key, vOn.x * 17.0 + 7.0)) + 0.2 * (noise2(vec2(vOn.z * 31.0 + key, vOn.x * 37.0)) - 0.5);
	vec3 white = vec3(0.76, 0.735, 0.69);
	vec3 red = vec3(0.63, 0.29, 0.17);
	vec3 black = vec3(0.105, 0.105, 0.115);
	vec3 colour = white;
	float kind = floor(vKind.x + 0.5);
	float on = upper * body;
	if (kind < 0.5) colour = mix(white, red, on * smoothstep(0.47, 0.52, patches));
	else if (kind < 1.5) {
		colour = mix(white, red, on * smoothstep(0.5, 0.55, patches));
		colour = mix(colour, black, on * smoothstep(0.66, 0.7, spots));
	} else if (kind < 2.5) {
		colour = mix(black, red, on * smoothstep(0.5, 0.55, patches));
		colour = mix(colour, white, on * smoothstep(0.64, 0.68, spots));
	} else if (kind < 3.5) colour = vec3(0.61, 0.51, 0.3) * (0.92 + 0.16 * noise2(vOn.zx * 60.0));
	else colour = vec3(0.17, 0.165, 0.145) * (0.85 + 0.3 * noise2(vOn.zx * 70.0));
	// Fins let the light through.
	colour = mix(colour, colour * 0.8 + 0.06, 1.0 - body);
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	vec2 lean = ripplesAt(vWorld.xz, px);
	float up = max(view.y, 0.02);
	float shade = shadowAt(vec3(vWorld.x, ${f(WATER)}, vWorld.z), vec3(0.0, 1.0, 0.0));
	// The light comes down to it in ripples too.
	float nets = 1.0 + 0.35 * clamp((lean.x + lean.y) * 30.0, -1.0, 1.0);
	vec3 lit = uSkyAmbient * (0.55 + 0.45 * n.y) + uSunColour * uSunStrength * max(dot(n, uSunDir), 0.0) * nets * (1.0 - 0.9 * shade * uShadowStrength);
	float covers = clearTo(vDeep, up) * exp(-vDeep * 0.9) * (1.0 - thrownBack(up));
	gl_FragColor = vec4(colour * lit * vec3(0.92, 1.0, 0.86), 1.0) * covers;
}
`;
