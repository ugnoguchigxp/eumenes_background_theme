import { cane, KEPT, THICK } from "./bamboo";
import { SPRAY } from "./bamboo-pictures";
import { throughLeaves } from "./glsl";

const f = (n: number) => n.toFixed(4);

/** Metres from the eye at which a cane's sprays begin to be fewer and larger, and where the coarse cane takes over. */
export const THINS = 10;
export const COARSE = 21;

/** `aCane`: a cane's foot and its size; `aBends`: how far its top leans out over x and z, its turn and a chance; `aAge`. */
const bent = /* glsl */ `
attribute vec4 aCane;
attribute vec4 aBends;
attribute float aAge;
uniform float uClock;
uniform float uWind;
/** Where a place on the cane comes to, \`up\` (0 to 1) of the way to its top; \`at\` counts from its foot. */
vec3 bent(vec3 at, float up) {
	float c = cos(aBends.z);
	float s = sin(aBends.z);
	at = vec3(at.x * c - at.z * s, at.y, at.x * s + at.z * c) * aCane.w;
	// It stands straight for a good part of its height, and bows further up.
	float bows = pow(up, 2.3);
	vec2 lean = aBends.xy;
	vec2 sway = vec2(sin(uClock * 0.83 + aBends.w * 40.0 + aCane.x * 0.21), cos(uClock * 0.71 + aBends.w * 23.0 + aCane.z * 0.19));
	lean += (0.07 + 0.5 * uWind) * (sway + 0.35 * sin(uClock * 2.3 + aBends.w * 90.0 + up * 3.0));
	at.xz += lean * bows;
	at.y -= dot(lean, lean) * bows * bows * ${f(0.62 / cane.high)};
	return at;
}
vec3 turned(vec3 way) {
	float c = cos(aBends.z);
	float s = sin(aBends.z);
	return vec3(way.x * c - way.z * s, way.y, way.x * s + way.z * c);
}
`;
const stem = /* glsl */ `
${bent}
attribute vec3 aPart;
/** Half its width there: of two canes as high one is thicker than the other; their branches are alike. */
float halfWide() {
	return aPart.y * aCane.w * mix(mix(${f(THICK[0])}, ${f(THICK[1])}, fract(aBends.w * 7.31)), 1.0, aPart.z);
}
/** Its middle there, over the garden's own ground. */
vec3 middleOf() { return bent(position - normal * aPart.y, aPart.x) + aCane.xyz; }
`;
export const stemVertex = /* glsl */ `
${stem}
/** Metres to a pixel, a metre off. */
uniform float uPixel;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vStem;
varying vec3 vOwn;
void main() {
	vec4 world = modelMatrix * vec4(middleOf(), 1.0);
	float dist = distance(cameraPosition, world.xyz);
	vNormal = turned(normal);
	// Never thinner than two pixels, of which it then covers a share; and its branches go thin before the coarse cane
	// comes, which has none.
	float own = halfWide() * (1.0 - aPart.z * smoothstep(${f(COARSE - 8)}, ${f(COARSE)}, dist));
	float radius = max(own, uPixel * dist * (1.0 - aPart.z));
	world.xyz += vNormal * radius;
	vWorld = world.xyz;
	vStem = vec3(position.y, aPart.x, aPart.z);
	vOwn = vec3(aBends.w, aAge, own / max(radius, 1e-5));
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
/** What little of the sky's light finds its way between the canes: \`up\` from the ground (0) to the tops (1). */
const shaded = /* glsl */ `
float skyThrough(float up) { return mix(0.78, 1.0, smoothstep(0.25, 1.0, up)); }
`;
export const stemFragment = (light: string) => /* glsl */ `
${light}
${shaded}
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vStem;
varying vec3 vOwn;
void main() {
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 n = normalize(vNormal);
	float px = fwidth(vStem.x);
	// Knots: a ridge with a dark line under it, and below that a ring of white bloom. Shorter from one to the next by the ground.
	float y = vStem.x;
	float row = (y + 0.55 * (1.0 - exp(-y * 1.1))) / ${f(cane.knot)} + vOwn.x * 7.0;
	float in_ = fract(row) * ${f(cane.knot)};
	float line = max(0.012, 1.3 * px);
	float dark = (1.0 - smoothstep(0.4 * line, line, in_)) * 0.012 / line;
	// (Further off than it is a pixel high each would come and go: there a cane is of one colour.)
	float told = 1.0 - smoothstep(0.012, 0.05, px);
	dark = mix(0.05, dark, told);
	float bloom = mix(0.07, smoothstep(${f(cane.knot - 0.055)}, ${f(cane.knot - 0.012)}, in_), told);
	float own = mix(0.5, hash(vec3(floor(row), floor(vOwn.x * 997.0), 3.0)), 1.0 - smoothstep(0.06, 0.2, px));
	float round_ = atan(vNormal.z, vNormal.x);
	float streaks = noise2(vec2(round_ * 9.0 + vOwn.x * 60.0, y * 1.4));
	float fine = noise2(vec2(round_ * 40.0 + vOwn.x * 60.0, y * 7.0)) * (1.0 - smoothstep(0.004, 0.02, px));
	vec3 young = vec3(0.385, 0.455, 0.28);
	vec3 aged = vec3(0.55, 0.53, 0.335);
	vec3 dry = vec3(0.61, 0.54, 0.4);
	vec3 colour = mix(mix(young, aged, smoothstep(0.05, 0.5, vOwn.y)), dry, smoothstep(0.62, 0.8, vOwn.y));
	colour *= 0.88 + 0.12 * own + 0.18 * streaks + 0.1 * (fine - 0.5);
	colour = mix(colour, vec3(0.62, 0.64, 0.57), 0.42 * bloom * (1.0 - 0.7 * vOwn.y));
	colour *= 1.0 - 0.6 * dark;
	// Lichen and dirt from the ground up.
	colour *= mix(0.68, 1.0, smoothstep(0.0, 0.9, y + 0.4 * streaks));
	if (vStem.z > 0.5) colour = vec3(0.36, 0.39, 0.22);
	float shade = shadowAt(vWorld, n);
	vec3 straight = uSunColour * (sunFacing(n) * uSunStrength * (1.0 - 0.92 * shade * uShadowStrength));
	vec3 rest = (litWith(n, shade) - straight) * skyThrough(vStem.y);
	vec3 lit = straight + rest * vec3(1.03, 1.03, 0.88) + ${throughLeaves("0.7")};
	vec3 seen = colour * lit;
	// (It is smooth: the sky shows on it where one looks along it.)
	float rim = pow(1.0 - max(dot(view, n), 0.0), 3.0);
	seen += lit * (0.07 + 0.12 * uWet) * rim;
	seen = mix(seen, vec3(0.88, 0.89, 0.92) * lit, uCover * 0.5 * smoothstep(0.5, 0.95, bloom) * step(vStem.z, 0.5));
	// (In quarters, by a cane's own lot: a share between two of a pixel's samples would be strewn over the pixels, and a
	// far cane a row of dots.)
	float covers = max(0.25, floor(vOwn.z * 4.0 + fract(vOwn.x * 57.0)) * 0.25);
	gl_FragColor = vec4(fogged(seen, dist, view), max(covers, vStem.z));
}
`;

const sprays = /* glsl */ `
attribute vec2 aCorner;
attribute vec3 aDown;
attribute vec3 aSide;
attribute vec4 aPart;
varying vec3 vSpray;
/** 1 where all of a cane's sprays are drawn; those that are left further off are the larger for it. */
float keeps(float dist) { return mix(1.0, ${f(KEPT)}, smoothstep(${f(THINS)}, ${f(COARSE)}, dist)); }
/** A spray's corner, counted from the cane's foot; it is drawn \`larger\` than it is by so much. */
vec3 sprayAt(float dist, float larger) {
	float left = keeps(dist);
	// (It grows small before it goes.)
	float there = 1.0 - smoothstep(left - 0.1, left, aPart.y * (1.0 - step(0.999, left)) - 0.001);
	float size = aPart.z * aCane.w * there / sqrt(left) * larger;
	vec3 foot = bent(position, aPart.x);
	float flutter = 0.1 * (0.25 + uWind) * sin(uClock * (2.0 + 1.7 * aPart.y) + aPart.y * 80.0 + aBends.w * 30.0);
	vec3 down = normalize(turned(aDown) + flutter * vec3(0.4, 1.0, 0.3));
	vSpray = vec3(aCorner.x * 0.5 + 0.5, aCorner.y, aPart.w);
	return foot + (down * aCorner.y + turned(aSide) * aCorner.x * 0.5) * size;
}
`;
export const leafVertex = /* glsl */ `
${bent}
${sprays}
varying vec3 vWorld;
varying vec3 vFace;
varying vec3 vOwn;
void main() {
	vec3 foot = (modelMatrix * vec4(aCane.xyz, 1.0)).xyz;
	float dist = distance(cameraPosition, foot + vec3(0.0, 0.5 * position.y, 0.0));
	// (Far off it stands for those behind it, too: a grove is a wall that no sky shows through.)
	vec4 world = modelMatrix * vec4(aCane.xyz + sprayAt(dist, 1.0 + 0.45 * smoothstep(25.0, 80.0, dist)), 1.0);
	vWorld = world.xyz;
	vFace = cross(turned(aDown), turned(aSide));
	vOwn = vec3(aPart.x, fract(aPart.y * 57.0 + aBends.w), aAge);
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;
const cut = /* glsl */ `
uniform lowp sampler2DArray uCaneSprays;
varying vec3 vSpray;
/** The spray's picture there, \`dist\` metres off, and how much of a pixel its leaves cover. */
vec4 sprayed(float dist, out float cover) {
	vec4 seen = texture(uCaneSprays, vSpray);
	vec2 texels = fwidth(vSpray.xy) * ${f(SPRAY)};
	float far = log2(max(max(texels.x, texels.y), 1.0));
	// (Leaves finer than a pixel have no edges: they cover a share of it.)
	cover = mix(clamp((seen.a - 0.5) / max(fwidth(seen.a), 0.02) + 0.5, 0.0, 1.0), min(1.0, seen.a * mix(1.4, 3.4, smoothstep(25.0, 80.0, dist))), smoothstep(0.6, 2.0, far));
	return seen;
}
`;
export const leafFragment = (light: string) => /* glsl */ `
${light}
${shaded}
${cut}
varying vec3 vWorld;
varying vec3 vFace;
varying vec3 vOwn;
void main() {
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	float cover;
	vec4 leaf = sprayed(dist, cover);
	if (cover < 0.12) discard;
	vec3 view = toEye / dist;
	vec3 n = normalize(vFace);
	if (dot(n, view) < 0.0) n = -n;
	// (Leaves of all turns lie there: none is as dark or as light as its card's own face.)
	vec3 round_ = normalize(n + vec3(0.0, 0.55, 0.0));
	vec3 colour = mix(vec3(0.24, 0.32, 0.165), vec3(0.375, 0.44, 0.235), 0.55 * leaf.r + 0.45 * vOwn.y);
	colour = mix(colour, vec3(0.56, 0.52, 0.32), 0.28 * vOwn.z + 0.5 * smoothstep(0.9, 0.97, vOwn.y));
	// Its middle rib, folded a little: one half is lighter than the other.
	colour *= 1.0 + 0.12 * sign(leaf.g - 0.5) * (1.0 - smoothstep(0.004, 0.012, fwidth(vSpray.y)));
	float sun = uSunStrength * smoothstep(0.02, 0.2, uSunDir.y);
	/** The further down in the crowns, the less sun gets there: by chance, for it comes in between them. */
	float lets = smoothstep(0.1, 0.95, vOwn.x * 0.8 + 0.5 * vOwn.y - 0.12);
	float straight = max(dot(round_, uSunDir), 0.0);
	float through = 0.75 * max(dot(-n, uSunDir), 0.0) + 0.5 * pow(max(dot(-view, uSunDir), 0.0), 3.0);
	vec3 rest = mix(uGroundAmbient, uSkyAmbient, 0.35 + 0.65 * max(round_.y, 0.0)) * skyThrough(vOwn.x);
	vec3 lit = rest + uSunColour * sun * lets * straight;
	vec3 seen = colour * lit + colour * vec3(1.16, 1.12, 0.62) * uSunColour * (sun * lets * through);
	seen *= 1.0 - 0.14 * uWet;
	seen = mix(seen, vec3(0.86, 0.87, 0.9) * lit, uCover * 0.62 * smoothstep(0.25, 0.8, round_.y) * step(0.3, vOwn.y));
	gl_FragColor = vec4(fogged(seen, dist, view), cover);
}
`;

/** What throws the sun's shadows: the coarse cane. */
export const stemCastVertex = /* glsl */ `
${stem}
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(middleOf() + turned(normal) * halfWide(), 1.0); }
`;
export const stemCastFragment = "void main() { gl_FragColor = vec4(1.0); }";
export const leafCastVertex = /* glsl */ `
${bent}
${sprays}
void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(aCane.xyz + sprayAt(1e3, 1.0), 1.0); }
`;
export const leafCastFragment = /* glsl */ `
${cut}
void main() {
	float cover;
	sprayed(0.0, cover);
	if (cover < 0.4) discard;
	gl_FragColor = vec4(1.0);
}
`;
