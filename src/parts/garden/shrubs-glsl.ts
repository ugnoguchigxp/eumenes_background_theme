import { bounceGlsl } from "../crags/glsl";
import { rockNoiseGlsl } from "../rocks/glsl";

const f = (n: number) => n.toFixed(4);
/** Metres from the eye to where a shrub's own leaves begin to go over into skins with their marks, and are gone. */
export const LEAVES = [7, 10.5] as const;
/** So many of them a square metre has, each so wide from its middle; of what grows wild fewer, and larger. */
export const PER = 1250;
const WIDE = 0.022;

/**
 * Where a shrub's face is, in metres from its foot's middle: `on`: how far round and how far up, 0 to 1.
 * `aAt`: its foot, and its turn; `aSize`: how wide, how deep and how high, and its number; `aSort`: which it is, and 1 if
 * it grows wild.
 */
const shape = /* glsl */ `
attribute vec4 aAt;
attribute vec4 aSize;
attribute vec2 aSort;
float lattice(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yxz + 33.33);
	return fract((p.x + p.y) * p.z);
}
float lumps(vec3 p) {
	vec3 i = floor(p);
	vec3 w = p - i;
	w = w * w * (3.0 - 2.0 * w);
	return mix(
		mix(mix(lattice(i), lattice(i + vec3(1.0, 0.0, 0.0)), w.x), mix(lattice(i + vec3(0.0, 1.0, 0.0)), lattice(i + vec3(1.0, 1.0, 0.0)), w.x), w.y),
		mix(mix(lattice(i + vec3(0.0, 0.0, 1.0)), lattice(i + vec3(1.0, 0.0, 1.0)), w.x), mix(lattice(i + vec3(0.0, 1.0, 1.0)), lattice(i + vec3(1.0)), w.x), w.y),
		w.z);
}
vec3 faceAt(vec2 on) {
	float lift = clamp(on.y, 0.0, 1.0) * 1.5707;
	float wild = aSort.y;
	vec3 way = vec3(cos(on.x * 6.28318), 0.0, sin(on.x * 6.28318)) * pow(cos(lift), mix(mix(0.5, 0.82, fract(aSize.w * 0.377)), 0.6, wild));
	way.y = pow(sin(lift), mix(0.9, 0.78, wild));
	vec3 key = way * vec3(aSize.x, 1.6 * aSize.z, aSize.y) + aSize.w * vec3(1.7, 0.0, 3.1) + 40.0;
	// The shears follow how it has grown, in broad swells: none is a ball. What is not cut grows in heads.
	float off = mix(0.62, 0.7, wild) * (lumps(key * 0.85) - 0.5) + mix(0.16, 0.3, wild) * (lumps(key * 2.1 + 9.0) - 0.5);
	way *= 1.0 + off / max(1.0, 0.45 * aSize.x);
	return vec3(0.5 * aSize.x * way.x, aSize.z * way.y + 0.7 * min(on.y, 0.0), 0.5 * aSize.y * way.z);
}
/** The same face, and which way it looks. */
vec3 faceAt(vec2 on, out vec3 normal) {
	vec3 at = faceAt(on);
	const float e = 0.012;
	float top = step(0.985, on.y);
	vec2 near = vec2(on.x, clamp(on.y, 0.004, 0.97));
	vec3 round_ = faceAt(near + vec2(e, 0.0)) - faceAt(near - vec2(e, 0.0));
	vec3 up = faceAt(near + vec2(0.0, e)) - faceAt(near);
	normal = mix(normalize(cross(up, round_)), vec3(0.0, 1.0, 0.0), top);
	return at;
}
vec3 turned(vec3 v) {
	float c = cos(aAt.w);
	float s = sin(aAt.w);
	return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}
/** How long its leaves are drawn, which the skins' marks give way to: 1 near by, 0 further off. */
float leafy() {
	return 1.0 - smoothstep(${f(LEAVES[0])}, ${f(LEAVES[1])}, distance(cameraPosition, aAt.xyz + vec3(0.0, 0.5 * aSize.z, 0.0)));
}
`;
/** How far the outermost skin lies over the face. */
const skinOf = "mix(0.05, 0.13, aSort.y)";

const paints = /* glsl */ `
uniform float uBloom;
/** A shrub's leaves: \`age\` 0 the old ones, 1 this year's. */
vec3 leafPaint(vec2 sort, float key, float age, float broad) {
	vec3 dark = vec3(0.105, 0.15, 0.07);
	vec3 pale = vec3(0.27, 0.335, 0.145);
	if (sort.x > 2.5) {
		dark = vec3(0.085, 0.13, 0.072);
		pale = vec3(0.215, 0.285, 0.145);
	} else if (sort.x > 1.5) {
		dark = vec3(0.145, 0.195, 0.08);
		pale = vec3(0.315, 0.38, 0.165);
	} else if (sort.x > 0.5) {
		dark = vec3(0.145, 0.18, 0.07);
		pale = vec3(0.4, 0.42, 0.18);
	}
	vec3 colour = mix(dark, pale, age) * (0.88 + 0.24 * fract(key * 7.31));
	if (sort.x > 1.5 && sort.x < 2.5) {
		// It goes red from its tips inwards, some sooner than others; and bare, it is a mass of fine red twigs.
		float red = smoothstep(0.25, 0.75, uAutumn * (1.15 + 0.5 * age + 0.4 * broad) - 0.3 * fract(key * 3.7));
		colour = mix(colour, mix(vec3(0.23, 0.085, 0.065), vec3(0.47, 0.215, 0.145), age), red);
		colour = mix(colour, mix(vec3(0.13, 0.085, 0.07), vec3(0.3, 0.2, 0.16), age), uBare);
	} else if (sort.x < 0.5) colour = mix(colour, mix(vec3(0.15, 0.1, 0.055), vec3(0.34, 0.2, 0.11), age), 0.42 * uBare * (0.6 + 0.8 * broad));
	return colour;
}
/** The colour an azalea flowers in: red, pink, mauve or white. */
vec3 petals(float key) {
	float pick = fract(key * 5.77);
	if (pick < 0.3) return vec3(0.53, 0.27, 0.23);
	if (pick < 0.62) return vec3(0.6, 0.38, 0.45);
	if (pick < 0.8) return vec3(0.49, 0.34, 0.49);
	return vec3(0.7, 0.685, 0.645);
}
/** How much of it is in flower there. */
float flowering(vec2 sort, float key, float broad) {
	if (sort.x > 0.5 || sort.y > 0.5) return 0.0;
	return smoothstep(0.15, 0.6, uBloom * (0.72 + 0.5 * fract(key * 9.13)) + 0.5 * broad - 0.2);
}
`;

export const skinVertex = /* glsl */ `
${shape}
varying vec3 vAt;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vSort;
varying vec3 vTip;
void main() {
	vec3 n;
	vec3 at = faceAt(position.xy, n);
	vAt = at + vec3(aSize.w * 3.7, 0.0, aSize.w * 1.3);
	vNormal = turned(n);
	vWorld = aAt.xyz + turned(at + n * position.z * ${skinOf});
	vSort = vec3(aSort, aSize.w);
	vTip = vec3(position.z, leafy(), at.y);
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
export const skinFragment = (light: string) => /* glsl */ `
${light}
${rockNoiseGlsl}
${bounceGlsl}
${paints}
varying vec3 vAt;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vSort;
/** Which skin, how much of its leaves are drawn over it, and how high it is there. */
varying vec3 vTip;
void main() {
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	float wild = vSort.y;
	vec2 fine = mix(vec2(19.0, 47.0), vec2(7.0, 21.0), wild);
	vec2 seen = 1.0 - smoothstep(vec2(0.2), vec2(0.7), px * fine);
	// (What is too fine to be seen there is not worked out.)
	vec4 sprays = seen.x > 0.0 ? rockNoise(vAt * fine.x) : vec4(0.0);
	vec4 single = seen.y > 0.0 ? rockNoise(vAt.zxy * fine.y + 7.0).xzwy : vec4(0.0);
	vec4 heads = rockNoise(vAt.yzx * mix(6.5, 3.1, wild) + 13.0).xwyz;
	// (Further off it is of one colour, lighter on top: marks as large as a hand would be a soldier's coat.)
	float told = 1.0 - smoothstep(0.012, 0.05, px);
	float tufts = 0.5 + 0.14 * heads.x * (1.0 - smoothstep(0.03, 0.08, px)) + 0.38 * sprays.x * seen.x + 0.4 * single.x * seen.y;
	float least = mix(0.2, 0.74, vTip.x) * (1.0 - 0.7 * uCover) + 0.9 * vTip.y * step(0.4, vTip.x);
	float cover = vTip.x > 0.01 ? clamp((tufts - least) / max(fwidth(tufts), 1e-4) + 0.5, 0.0, 1.0) : 1.0;
	if (cover < 0.1) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 lies = normalize(vNormal);
	vec3 n = normalize(lies + ((0.1 + 0.14 * told) * heads.yzw + 0.5 * (sprays.yzw * seen.x + single.yzw * seen.y)) * (1.0 - 0.6 * uCover));
	float broad = rockNoise(vAt * 0.9 + 3.0).x;
	float age = clamp(0.4 + 0.14 * broad + (0.06 + 0.16 * told) * heads.x + 0.22 * smoothstep(0.2, 0.95, lies.y) + 0.3 * sprays.x * seen.x + 0.3 * single.x * seen.y, 0.0, 1.0);
	vec3 colour = leafPaint(vSort.xy, vSort.z, age, broad);
	float flowers = flowering(vSort.xy, vSort.z, broad) * mix(0.55, smoothstep(0.35, 0.6, tufts), seen.x);
	// (Where no leaf is told from the next, one skin showing through the other would be a soldier's coat.)
	float skin = mix(0.72, vTip.x, seen.x);
	colour = mix(colour, petals(vSort.z), flowers * skin);
	// Between the leaves it is dark, and darkest at the foot.
	float deep = clamp(0.35 + 0.65 * skin + 0.5 * (tufts - 0.5), 0.0, 1.15);
	colour *= mix(mix(0.3, 1.12, deep), 1.0, 0.8 * uCover) * mix(0.55, 1.0, smoothstep(0.0, 0.45, vTip.z)) * (1.0 - 0.3 * vTip.y);
	float shade = shadowAt(vWorld, lies);
	vec3 lit = litWith(n, shade) + 0.6 * bounced(n);
	lit += uSunColour * uSunStrength * 0.22 * vTip.x * pow(max(dot(-view, uSunDir), 0.0), 3.0) * (1.0 - shade * uShadowStrength);
	gl_FragColor = vec4(fogged(weathered(colour * lit, normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.35 * uCover)), view, lit, 0.9), dist, view), cover);
}
`;

/** Its leaves near by: a square on the tip of each twig. */
export const leavesVertex = /* glsl */ `
${shape}
attribute vec4 aLeaf;
varying vec2 vOn;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vFace;
varying vec3 vSide;
varying vec3 vSort;
varying vec3 vOwn;
void main() {
	float large = CLUMPS > 0 ? 1.0 : leafy();
	float wild = aSort.y;
	float per = ${f(PER)} * mix(1.0, 0.3, wild) * (aSort.x > 2.5 ? 0.6 : 1.0);
	float area = 1.7 * (aSize.x + aSize.y) * (0.5 * aSize.z + 0.25 * aSize.x);
	float many = area * per;
	gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
	vOn = position.xy;
	vWorld = vNormal = vFace = vSide = vSort = vOwn = vec3(0.0);
	if (large <= 0.0 || aLeaf.z * SPRIGS > many) return;
	vec3 face;
	vec3 at = faceAt(aLeaf.xy, face);
	vec3 n = normalize(face + 0.95 * (vec3(lattice(aLeaf.wzx * 917.0), lattice(aLeaf.zxw * 631.0), lattice(aLeaf.xwz * 773.0)) - 0.5));
	vec3 side = normalize(cross(n, vec3(0.31, 0.12, 0.94)));
	vec3 up = cross(side, n);
	// (A large shrub has no more of them than the largest that has enough: they are larger there.)
	float size = ${f(WIDE)} * mix(1.0, 1.9, wild) * (aSort.x > 2.5 ? 1.45 : 1.0) * sqrt(max(1.0, many / SPRIGS)) * (0.75 + 0.5 * aLeaf.w) * smoothstep(0.0, 0.6, large);
	float deep = 0.2 + 0.8 * fract(aLeaf.w * 7.7);
	vec3 world = at + n * 0.2 * size + face * deep * ${skinOf} * 0.8 + (side * position.x + up * position.y) * size;
	vWorld = aAt.xyz + turned(world);
	vNormal = turned(n);
	vFace = turned(face);
	vSide = turned(side);
	vSort = vec3(aSort, aSize.w);
	vOwn = vec3(aLeaf.w, deep, at.y);
	gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;
export const leavesFragment = (light: string) => /* glsl */ `
${light}
${rockNoiseGlsl}
${bounceGlsl}
${paints}
varying vec2 vOn;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vFace;
varying vec3 vSide;
varying vec3 vSort;
/** A chance of its own, how far out it sits, and how high up. */
varying vec3 vOwn;
void main() {
	float r = length(vOn);
	if (r > 1.0) discard;
	float round_ = atan(vOn.y, vOn.x) + vOwn.x * 40.0;
	float broad = rockNoise(vWorld * 0.9 + 3.0).x;
	float blooms = step(fract(vOwn.x * 17.3), 0.62 * flowering(vSort.xy, vSort.z, broad)) * step(0.35, vOwn.y);
	// Leaves about the twig's tip, or a flower of five petals.
	float many = blooms > 0.5 ? 5.0 : (vSort.x > 2.5 ? 5.0 : 6.0) + step(0.5, fract(vOwn.x * 5.1));
	float slice = 6.28318 / many;
	float number = floor(round_ / slice + 0.5);
	float off = round_ - number * slice;
	vec2 on = r * vec2(cos(off), sin(off));
	float t = clamp((on.x - 0.06) / 0.94, 0.0, 1.0);
	float broadness = blooms > 0.5 ? 0.62 : vSort.x > 0.5 && vSort.x < 1.5 ? 0.44 : 0.4;
	float within = broadness * pow(t, 0.55) * pow(1.0 - t, blooms > 0.5 ? 0.3 : 0.62) * 1.45 - abs(on.y);
	float pixel = max(length(dFdx(vOn)), length(dFdy(vOn)));
	float cover = clamp(within / max(pixel, 1e-4) + 0.5, 0.0, 1.0);
	// (Where a leaf is but a pixel or two they are told apart no more.)
	float told = 1.0 - smoothstep(0.2, 0.45, pixel);
	cover = mix(0.75 * smoothstep(1.0, 0.8, r), cover, told);
	if (CLUMPS > 0) {
		// Further off it is a whole bough, ragged at its edge, with holes in it.
		vec3 own = vec3(vOn * 3.4, vOwn.x * 90.0);
		vec4 holes = rockNoise(own);
		float ragged = 0.62 + 0.55 * holes.x + 0.4 * rockNoise(own * 2.6).x - r;
		cover = clamp(ragged / max(fwidth(ragged), 1e-3) + 0.5, 0.0, 1.0);
		told = 0.0;
	}
	if (cover < 0.1) discard;
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	vec3 side = normalize(vSide);
	vec3 flat_ = normalize(vNormal);
	vec3 up = cross(side, flat_);
	float turn = number * slice - vOwn.x * 40.0;
	vec3 along = side * cos(turn) + up * sin(turn);
	vec3 across = cross(flat_, along);
	// Each leaf hangs outwards a little, and is folded along its middle.
	float fold = clamp(on.y / max(broadness * 0.6, 0.01), -1.0, 1.0);
	vec3 n = normalize(flat_ + told * (0.35 * along * (t - 0.2) - 0.28 * fold * across));
	n = normalize(mix(n, normalize(vFace), 0.5));
	float age = clamp(0.27 + 0.4 * vOwn.y + 0.3 * broad + 0.3 * (fract(vOwn.x * 11.7 + told * number * 0.37) - 0.5), 0.0, 1.0);
	vec3 colour = leafPaint(vSort.xy, vSort.z, age, broad);
	colour *= 1.0 + told * (0.2 * smoothstep(0.05, 0.0, abs(on.y)) * smoothstep(0.9, 0.3, t) - 0.12 * smoothstep(0.35, 0.0, t));
	float gloss = vSort.x > 2.5 ? 0.35 : 0.12;
	if (blooms > 0.5) {
		colour = petals(vSort.z) * (0.86 + 0.2 * t);
		gloss = 0.0;
	}
	// The deeper it sits, the less light comes to it; least at the foot.
	colour *= mix(mix(0.6, 1.04, vOwn.y), 1.0, 0.7 * uCover) * mix(0.55, 1.0, smoothstep(0.0, 0.45, vOwn.z));
	float shade = shadowAt(vWorld, normalize(vFace));
	vec3 lit = litWith(n, shade) + 0.6 * bounced(n);
	float sun = 1.0 - shade * uShadowStrength;
	lit += uSunColour * uSunStrength * 0.35 * pow(max(dot(-view, uSunDir), 0.0), 2.0) * sun;
	vec3 seen = weathered(colour * lit, normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.5 * uCover)), view, lit, 0.9);
	seen += lit * (gloss + 0.3 * uWet) * 0.22 * pow(max(dot(reflect(-view, n), normalize(uSunDir + vec3(0.0, 0.6, 0.0))), 0.0), 9.0);
	gl_FragColor = vec4(fogged(seen, dist, view), cover);
}
`;

export const shrubCastVertex = /* glsl */ `
${shape}
void main() {
	gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + turned(faceAt(position.xy)), 1.0);
}
`;
export const shrubCastFragment = "void main() { gl_FragColor = vec4(1.0); }";
