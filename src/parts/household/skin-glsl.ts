/**
 * How the stuffs of a household look near by (./kinds.ts): weave, grain, glaze and the like, worked out from the place
 * on the thing in millimetres. What is finer than a pixel fades into its mean, so that nothing glitters far off.
 */
import { looks, type Look } from "./kinds";
import { LEAST, ON, OWN } from "./pile";

/** Texels along each side of the cube of noise, and how many of its waves go into it. */
export const CUBE = 64;
const WAVES = 16;

/**
 * Four numbers to each place in a cube that joins on to itself: soft noise; how far the nearest of a crowd of points
 * lies, and how much further the next (none on the line between two); and a number of that point's own.
 */
export function noiseCube(random: () => number) {
	const out = new Uint8Array(CUBE ** 3 * 4);
	const lattice = Float32Array.from({ length: WAVES ** 3 }, random);
	const points = Float32Array.from({ length: WAVES ** 3 * 4 }, random);
	const wrap = (i: number) => (i + WAVES) % WAVES;
	const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
	const step = WAVES / CUBE;
	let at = 0;
	for (let c = 0; c < CUBE; c++)
		for (let b = 0; b < CUBE; b++)
			for (let a = 0; a < CUBE; a++) {
				const [x, y, z] = [
					(a + 0.5) * step,
					(b + 0.5) * step,
					(c + 0.5) * step,
				];
				const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
				const [u, v, w] = [ease(x - i), ease(y - j), ease(z - k)];
				let soft = 0;
				for (let n = 0; n < 8; n++) {
					const [p, q, r] = [n & 1, (n >> 1) & 1, n >> 2];
					soft +=
						lattice[
							(wrap(k + r) * WAVES + wrap(j + q)) * WAVES + wrap(i + p)
						]! *
						(p ? u : 1 - u) *
						(q ? v : 1 - v) *
						(r ? w : 1 - w);
				}
				let [near, next, own] = [9, 9, 0];
				for (let r = -1; r < 2; r++)
					for (let q = -1; q < 2; q++)
						for (let p = -1; p < 2; p++) {
							const cell =
								((wrap(k + r) * WAVES + wrap(j + q)) * WAVES + wrap(i + p)) * 4;
							const away =
								(i + p + points[cell]! - x) ** 2 +
								(j + q + points[cell + 1]! - y) ** 2 +
								(k + r + points[cell + 2]! - z) ** 2;
							if (away < near) {
								next = near;
								near = away;
								own = points[cell + 3]!;
							} else if (away < next) next = away;
						}
				const far = Math.sqrt(near);
				out[at++] = 255 * soft;
				out[at++] = 255 * Math.min(1, far);
				out[at++] = 255 * Math.min(1, Math.sqrt(next) - far);
				out[at++] = 255 * own;
			}
	return out;
}

/** For the vertex shader: `skinned()` hands on what the fragments need. Wants `uStuff`, the table of all stuffs. */
export const skinVertex = /* glsl */ `
attribute vec4 aOn;
uniform highp sampler2D uStuff;
varying vec3 vOn;
/** Its colour in linear light and its roughness; whether it is metal, how it is drawn, what it hides, and whether it is thin. */
flat varying vec4 vStuff;
flat varying vec4 vKind;
flat varying float vOwn;
void skinned() {
	vOn = aOn.xyz * ${ON.toFixed(1)};
	int all = int(aOn.w - ${LEAST.toFixed(1)} + 0.5);
	vOwn = float(all / ${OWN}) / 128.0;
	int row = (all % ${OWN}) * 2;
	vStuff = texelFetch(uStuff, ivec2(row, 0), 0);
	vKind = texelFetch(uStuff, ivec2(row + 1, 0), 0);
}
`;

const cases = (of: Partial<Record<Look, string>>) =>
	looks
		.map((name, i) => [of[name], i] as const)
		.filter(([body]) => body)
		.map(([body, i]) => `\tcase ${i}: ${body} break;`)
		.join("\n");

/**
 * `skinAt()`: what the thing is like at this fragment. Its height is millimetres above its smooth face, for the light
 * to fall on. It has to be called outside of all branches.
 */
export const skinFragment = /* glsl */ `
varying vec3 vOn;
flat varying vec4 vStuff;
flat varying vec4 vKind;
flat varying float vOwn;
/** ./skin-glsl.ts, noiseCube. */
uniform sampler3D uNoise;
struct Skin {
	vec3 colour;
	float rough;
	float metal;
	float height;
	/** Of cloth: the fluff that catches light from behind. */
	float fuzz;
	/** How much light comes through from the other side. */
	float through;
	/** How much of what is behind it is hidden. */
	float hides;
};
/** Millimetres of the thing to a pixel. */
float skinPixel;
float skinRun;
vec4 noiseAt(vec3 at, float size) {
	return textureLod(uNoise, at / (size * ${WAVES}.0), log2(max(skinPixel * ${(CUBE / WAVES).toFixed(1)} / size, 1e-3)));
}
/** Noise of waves so many millimetres long, and finer ones, each half as long and 'rough' times as strong. */
float noiseOf(vec3 at, float size, int finer, float rough) {
	float sum = 0.0;
	float all = 0.0;
	float much = 1.0;
	for (int i = 0; i <= finer; i++) {
		sum += much * noiseAt(at + float(i) * 37.7, size).r;
		all += much;
		much *= rough;
		size *= 0.5;
	}
	return sum / all;
}
/** How much is to be seen of what comes again after so many millimetres. */
float seen(float pitch) {
	return 1.0 - smoothstep(0.22, 0.6, skinPixel / pitch);
}
/** Threads over and under one another: their height from 0 to 1. */
float woven(vec2 at, float pitch, float wild) {
	at += (noiseAt(vec3(at, 0.0), pitch * 7.0).r - 0.5) * wild * pitch * 14.0;
	vec2 wave = sin(at * 3.14159 / pitch);
	float over = (wave.x * wave.y + 1.0) * 0.5;
	float height = max(pow(abs(wave.x) * over, 0.6), pow(abs(wave.y) * (1.0 - over), 0.6));
	float slub = noiseAt(vec3(at * vec2(0.12, 1.0), 0.0), pitch * 1.4).r;
	return mix(0.62, height * 0.85 + slub * 0.3, seen(pitch));
}
/** A weave for what is not laid out as cloth: threads along all three ways, two of which show on any side. */
float threads(vec3 at, float pitch) {
	at += noiseAt(at, pitch * 6.0).r * pitch * 0.35;
	vec3 wave = sin(at * 6.28318 / pitch);
	return 0.5 + 0.2 * (wave.x + wave.y + wave.z) * seen(pitch);
}
/** The grain of wood that runs along x: rings and pores. */
float grained(vec3 at) {
	at += vOwn * vec3(311.0, 173.0, 97.0);
	// (Where it has grown past a knot the grain bends.)
	at.yz += (noiseAt(at * vec3(0.05, 0.4, 0.4), 26.0).rg - 0.5) * 9.0;
	float rings = noiseOf(at * vec3(0.045, 1.0, 1.0), 6.5, 3, 0.62);
	float pores = noiseOf(at * vec3(0.1, 1.0, 1.0), 0.7, 1, 0.5);
	return (rings - 0.5) * 1.15 + 0.5 + (pores - 0.5) * 0.42 * seen(0.9);
}
Skin skinAt() {
	vec3 across = max(abs(dFdx(vOn)), abs(dFdy(vOn)));
	skinPixel = max(across.x, max(across.y, across.z)) + 1e-5;
	Skin s = Skin(vStuff.rgb, vStuff.a, vKind.x, 0.0, 0.0, vKind.w * 0.4, vKind.z);
	vec3 at = vOn;
	/** Lighter or darker than its colour, and its height from 0 to 1 of so many millimetres. */
	float tone = 1.0;
	float h = 0.0;
	float deep = 0.0;
	switch (int(vKind.y + 0.5)) {
${cases({
	glaze: `
		tone = mix(0.9, 1.08, noiseOf(at, 16.0, 2, 0.5));
		h = noiseAt(at, 9.0).r; deep = 0.16;`,
	brushed: `s.rough *= mix(0.75, 1.35, noiseOf(at * vec3(0.06, 1.0, 1.0), 0.22, 1, 0.5));`,
	weave: `
		h = woven(at.xy, 0.75, 0.12); deep = 0.22;
		tone = mix(0.62, 1.08, h); s.fuzz = 0.15;`,
	canvas: `
		h = woven(at.xy, 0.8, 0.09); deep = 0.25;
		tone = mix(0.58, 1.08, h); s.fuzz = 0.1;`,
	linen: `
		h = woven(at.xy, 0.95, 0.2); deep = 0.3;
		tone = mix(0.55, 1.12, h); s.fuzz = 0.1;`,
	felt: `
		h = woven(vec2(at.x + at.y * 0.35, at.y - at.x * 0.35), 1.1, 0.12); deep = 0.35;
		tone = mix(0.66, 1.1, h); s.fuzz = 0.25;`,
	fabric: `
		h = threads(at, 1.8); deep = 0.5;
		tone = mix(0.84, 1.1, h); s.fuzz = 0.1;`,
	basket: `
		h = threads(at, 5.5); deep = 1.4;
		tone = mix(0.82, 1.12, h);`,
	nap: `
		h = noiseOf(at, 0.5, 2, 0.5) * 0.7 + noiseAt(at, 9.0).r * 0.3; deep = 0.4;
		tone = mix(0.72, 1.18, h); s.fuzz = 0.5;`,
	terry: `
		h = noiseOf(at, 1.3, 1, 0.5); deep = 0.9;
		tone = mix(0.76, 1.1, h); s.fuzz = 0.4;`,
	cord: `
		h = mix(0.75, (max(sin((at.x + at.y) * 3.6), sin((at.x - at.y) * 3.6)) + 1.0) * 0.5, seen(1.7)); deep = 0.22;
		tone = mix(0.66, 1.06, h); s.fuzz = 0.15;`,
	knit: `
		h = abs(sin(at.x * 0.55 + abs(at.y) * 0.5)) * 0.7 + noiseOf(vec3(at.xy, 0.0), 0.7, 2, 0.5) * 0.4; deep = 0.6;
		tone = mix(0.55, 1.2, h); s.fuzz = 0.35;`,
	spun: `
		h = noiseOf(at, 0.7, 2, 0.5) * 0.6 + noiseOf(at, 3.0, 1, 0.5) * 0.4; deep = 0.5;
		tone = mix(0.62, 1.2, h); s.fuzz = 0.35;`,
	wound: `
		h = mix(0.64, abs(sin(at.y * 6.0)), seen(0.52)); deep = 0.14;
		tone = mix(0.6, 1.12, h);`,
	bound: `
		vec3 wave = sin(at * 8.4);
		h = ((wave.x + wave.y) * wave.z + 2.0) * 0.25;
		h = mix(0.5, h, seen(0.75)); deep = 0.1;
		tone = mix(0.72, 1.16, h);`,
	rubber: `
		tone = mix(0.92, 1.06, noiseOf(at, 22.0, 1, 0.5));
		s.rough *= mix(0.8, 1.4, noiseOf(at, 5.0, 2, 0.5));`,
	leather: `
		tone = mix(0.78, 1.18, noiseOf(at, 12.0, 3, 0.5));
		h = min(noiseAt(at, 0.9).b * 4.0, 1.0) * 0.6 + noiseOf(at, 0.6, 2, 0.5) * 0.4; deep = 0.07;`,
	grain: `h = noiseOf(at, 0.35, 1, 0.5); deep = 0.03;`,
	straw: `
		h = noiseOf(vec3(at.x * 0.05, at.y, vOwn * 90.0), 0.45, 2, 0.6); deep = 0.35;
		tone = mix(0.5, 1.3, h * 0.65 + vOwn * 0.35);`,
	film: `h = noiseOf(at * vec3(0.35, 1.0, 1.0), 9.0, 1, 0.5); deep = 1.2;`,
	tissue: `h = noiseOf(at, 0.8, 2, 0.5); deep = 0.08; s.through = 0.55;`,
	clay: `
		tone = mix(0.8, 1.16, noiseOf(at, 18.0, 3, 0.5) * 0.7 + noiseOf(at, 0.7, 1, 0.5) * 0.3);
		h = noiseOf(at, 0.8, 3, 0.5); deep = 0.09;`,
	wood: `h = grained(at); deep = 0.09; tone = mix(0.52, 1.42, h);`,
	woodIn: `h = grained(at.zxy); deep = 0.09; tone = mix(0.52, 1.42, h);`,
	woodUp: `h = grained(at.yzx); deep = 0.09; tone = mix(0.52, 1.42, h);`,
	woodEnd: `
		float ring = length(at + (noiseOf(at, 12.0, 2, 0.5) - 0.5) * 14.0);
		tone = mix(0.78, 1.12, 0.5 + 0.5 * sin(ring * 1.9) * seen(3.3));`,
	speckle: `tone = mix(0.93, 1.06, noiseOf(at, 1.4, 2, 0.7));`,
	plaster: `
		h = noiseOf(at, 9.0, 4, 0.6); deep = 0.12;
		tone = mix(0.97, 1.03, h);`,
	peel: `
		h = noiseAt(at, 1.5).r; deep = 0.22;
		tone = mix(0.9, 1.1, noiseOf(at, 22.0, 1, 0.5));`,
	leafy: `
		tone = mix(0.84, 1.14, noiseOf(at, 7.0, 3, 0.6));
		h = noiseOf(at, 2.0, 1, 0.5); deep = 0.1;`,
	earth: `
		h = noiseOf(at, 3.2, 4, 0.7); deep = 1.2;
		tone = mix(0.35, 1.7, h);`,
	granite: `
		tone = mix(0.3, 1.5, noiseAt(at, 2.4).a);
		h = noiseOf(at, 2.4, 2, 0.5); deep = 0.1;`,
	marble: `
		vec3 bend = at + (noiseAt(at, 90.0).rgb - 0.5) * 120.0;
		float vein = abs(noiseOf(bend, 130.0, 2, 0.5) - 0.5);
		float cloud = noiseOf(at, 170.0, 2, 0.5) - 0.5;
		// (White has dark veins in it, and black has white ones.)
		float dark = step(0.3, vStuff.g);
		tone = 1.0 + cloud * 0.12 + smoothstep(0.045, 0.0, vein) * mix(2.6, -0.26, dark);`,
	leaves: `
		h = noiseOf(at * vec3(0.02, 1.0, 0.02), 0.32, 0, 0.5) * 0.7 + noiseOf(at * vec3(0.02, 1.0, 0.02), 2.4, 1, 0.5) * 0.3; deep = 0.15;
		tone = mix(0.6, 1.24, h);`,
	fibre: `tone = mix(0.88, 1.1, noiseOf(at * vec3(0.3, 1.0, 1.0), 1.6, 3, 0.5));`,
	foam: `
		h = noiseAt(at, 1.5).g; deep = 0.5;
		tone = mix(0.55, 1.12, h);`,
	streaked: `tone = mix(0.72, 1.3, noiseOf(at * vec3(1.0, 0.08, 1.0), 2.4, 3, 0.7));`,
	crumb: `
		h = noiseOf(at, 1.8, 3, 0.75); deep = 0.7;
		tone = mix(0.78, 1.12, h);`,
	clouded: `tone = mix(0.35, 1.7, noiseOf(at, 9.0, 2, 0.5));`,
	net: `
		vec3 line = pow(abs(sin(at * 1.57)), vec3(6.0));
		s.hides = mix(0.42, min(max(line.x, max(line.y, line.z)) + 0.12, 1.0), seen(2.0));`,
})}
	}
	s.colour *= max(tone, 0.0);
	s.height = h * deep;
	return s;
}
`;
