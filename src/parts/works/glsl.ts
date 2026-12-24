import { bounceGlsl } from "../crags/glsl";
import { mossGlsl } from "../woodland/floor";
import {
	boards,
	EARTHEN,
	FROTH,
	KNOT,
	lattice,
	SLAT,
	stuffs,
	type Stuff,
} from "./shape";

const f = (n: number) => n.toFixed(4);

export const workVertex = /* glsl */ `
uniform vec2 uBase;
attribute vec4 aLook;
attribute vec2 aGrain;
varying vec3 vWorld;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec4 vLook;
varying vec2 vGrain;
void main() {
	vec4 world = modelMatrix * vec4(position, 1.0);
	vWorld = world.xyz;
	vPlace = world.xyz + vec3(uBase.x, 0.0, uBase.y);
	vNormal = normal;
	vLook = aLook;
	vGrain = aGrain;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const is = (...names: Stuff[]) =>
	names.map((name) => `stuff == ${stuffs.indexOf(name)}`).join(" || ");

/**
 * What a piece looks like close to, for any light to fall on: `colour`, how much it shines (`gloss`) and, for what is
 * round, `n`. Goes by `stuff`, `seed`, `n`, `px` (metres a pixel covers) and `close` (1 near by); needs `common`,
 * `groundNoise`, `mossGlsl` and what `workVertex` hands on.
 */
export const workSkin = /* glsl */ `	vec2 g = vGrain;
	/** How much of its grain, along it and across, a pixel covers. */
	vec2 covered = fwidth(g);
	vec3 at = vPlace;
	float patchy = fbm2(at.xz * 1.3 + at.y * 0.9);
	vec3 colour = vec3(0.5);
	/** How dark a crack is there; how much moss may grow; how much it shines. */
	float moss = 0.0;
	float gloss = 0.0;
	if (${is("plank", "bleached")}) {
		// Long grain, that opens into cracks as it dries, and the grey of years outside.
		float lines = noise2(vec2(g.x * 1.4 + seed, g.y * 62.0));
		float broad = noise2(vec2(g.x * 0.5 + seed, g.y * 13.0));
		float crack = smoothstep(0.1, 0.0, abs(noise2(vec2(g.x * 0.9 + seed * 3.0, g.y * 21.0)) - 0.5)) * smoothstep(0.45, 0.7, noise2(vec2(g.x * 1.3, g.y * 4.0 + seed)));
		vec3 pale = stuff == ${stuffs.indexOf("plank")} ? vec3(0.55, 0.5, 0.42) : vec3(0.7, 0.67, 0.61);
		vec3 dark = stuff == ${stuffs.indexOf("plank")} ? vec3(0.34, 0.29, 0.23) : vec3(0.47, 0.44, 0.4);
		colour = mix(dark, pale, clamp(0.25 + 0.55 * broad + 0.4 * (lines - 0.5) * close, 0.0, 1.0));
		colour *= 1.0 - 0.6 * crack * (0.35 + 0.65 * close);
		moss = stuff == ${stuffs.indexOf("plank")} ? 0.3 : 0.12;
	} else if (${is("bark")}) {
		float furrow = noise2(vec2(g.x * 1.1 + seed, g.y * 9.0)) * 0.65 + noise2(vec2(g.x * 3.1, g.y * 24.0 + seed)) * 0.35;
		colour = mix(vec3(0.17, 0.135, 0.105), vec3(0.43, 0.36, 0.29), smoothstep(0.25, 0.75, furrow));
		colour *= 0.85 + 0.3 * noise2(vec2(g.x * 17.0, g.y * 40.0)) * close;
		moss = 1.25;
	} else if (${is("stone")}) {
		colour = mix(vec3(0.46, 0.45, 0.42), vec3(0.6, 0.58, 0.53), fbm2(at.xz * 3.0 + at.y * 2.3 + seed));
		colour *= 0.85 + 0.3 * noise2(at.xz * 47.0 + at.y * 39.0) * close + 0.12 * noise2(at.xz * 11.0 + at.y * 9.0);
		moss = 0.8;
	} else if (${is("brick")}) {
		// Courses of brick, every other one half a brick on, and the mortar between.
		vec2 b = vec2(at.y / 0.075, (abs(n.x) > abs(n.z) ? at.z : at.x) / 0.23);
		b.y += 0.5 * mod(floor(b.x), 2.0);
		vec2 in_ = abs(fract(b) - 0.5);
		vec2 wide = vec2(px / 0.075, px / 0.23);
		float mortar = max(smoothstep(0.41 - wide.x, 0.45 + wide.x, in_.x), smoothstep(0.465 - wide.y, 0.48 + wide.y, in_.y));
		float own = hash(vec3(floor(b), 3.0));
		colour = mix(vec3(0.42, 0.29, 0.245), vec3(0.55, 0.4, 0.335), own) * (0.86 + 0.28 * noise2(at.xz * 33.0 + at.y * 31.0) * close);
		colour = mix(colour, vec3(0.56, 0.54, 0.49), mortar * (1.0 - smoothstep(0.03, 0.12, px)));
		colour *= 0.72 + 0.4 * fbm2(vec2(at.x + at.z, at.y * 0.35) * 0.5);
		moss = 0.75;
	} else if (${is("rope")}) {
		colour = vec3(0.52, 0.46, 0.38) * (0.72 + 0.5 * mix(0.5, abs(fract(g.x * 34.0 + g.y * 20.0) - 0.5) * 2.0, close));
	} else if (${is("iron")}) {
		colour = mix(vec3(0.2, 0.19, 0.185), vec3(0.38, 0.26, 0.19), smoothstep(0.4, 0.7, noise2(at.xz * 23.0 + at.y * 19.0)));
		gloss = 0.35;
	} else if (${is("whitewash")}) {
		// Lime wash over stone, grey below and streaked with rust from its rails; with seed 1 it is kept white.
		float kept = step(0.5, vLook.z);
		colour = mix(vec3(0.82, 0.81, 0.77), vec3(0.85, 0.86, 0.86), kept) * (0.9 + 0.14 * noise2(vec2(g.y * 2.1, at.y * 2.6)));
		colour = mix(colour, vec3(0.6, 0.57, 0.52), (1.0 - 0.75 * kept) * smoothstep(0.55, 0.78, fbm2(vec2(g.y * 0.9, at.y * 0.3))));
		colour = mix(colour, vec3(0.58, 0.45, 0.35), (0.5 - 0.3 * kept) * smoothstep(0.66, 0.85, noise2(vec2(g.y * 2.6, at.y * 0.12))));
	} else if (${is("plaster")}) {
		colour = vec3(0.79, 0.775, 0.735) * (0.94 + 0.08 * fbm2(vec2(g.x * 0.7 + seed, g.y * 0.9)) + 0.03 * noise2(g * 47.0) * close);
	} else if (${is("roof")}) {
		colour = mix(vec3(0.41, 0.31, 0.28), vec3(0.5, 0.39, 0.34), noise2(g * 5.0));
		gloss = 0.15;
	} else if (${is("steel")}) {
		colour = vec3(0.6, 0.61, 0.6) * (0.92 + 0.14 * noise2(vec2(g.x * 3.0, g.y * 9.0)));
		colour = mix(colour, vec3(0.45, 0.37, 0.3), 0.6 * smoothstep(0.7, 0.85, noise2(at.xz * 5.0 + at.y * 7.0)));
		gloss = 0.3;
	} else if (${is("painted")}) {
		// Plates of steel under white paint: seams from pole to pole and round, and rust run down from them.
		float round_ = atan(n.x, n.z);
		float seam = max(1.0 - smoothstep(0.01, 0.03 + px * 0.2, abs(fract(round_ * 2.228) - 0.5)), 1.0 - smoothstep(0.02, 0.06 + px, abs(fract(g.x / 3.4) - 0.5) * 3.4));
		colour = vec3(0.8, 0.8, 0.77) * (0.95 + 0.08 * noise2(vec2(round_ * 9.0 + seed, at.y * 0.7)));
		colour *= 1.0 - 0.13 * seam * (1.0 - smoothstep(0.1, 0.4, px));
		float run = noise2(vec2(round_ * 21.0 + seed, at.y * 0.11)) * 0.7 + noise2(vec2(round_ * 60.0, at.y * 0.4 + seed)) * 0.3;
		colour = mix(colour, vec3(0.52, 0.42, 0.34), 0.55 * smoothstep(0.62, 0.84, run));
		gloss = 0.22;
	} else if (${is("vermilion")}) {
		// Red paint gone dull in the salt wind.
		colour = vec3(0.56, 0.3, 0.26) * (0.9 + 0.16 * noise2(vec2(g.y * 2.1, at.y * 2.6)));
		colour = mix(colour, vec3(0.6, 0.47, 0.42), 0.6 * smoothstep(0.55, 0.8, fbm2(vec2(g.y * 0.9, at.y * 0.5))));
		// (With a number over 100 it is some hundred years old, on a temple: brown, and here and there worn to the wood.)
		if (vLook.z > 99.5) {
			float lines = noise2(vec2(g.x * 1.2 + seed, g.y * 34.0));
			colour = mix(vec3(0.38, 0.235, 0.195), vec3(0.5, 0.315, 0.26), 0.55 * noise2(vec2(g.x * 0.7 + seed, g.y * 5.0)) + 0.45 * lines * close);
			colour = mix(colour, vec3(0.42, 0.355, 0.29), 0.75 * smoothstep(0.5, 0.78, fbm2(vec2(g.x * 0.8 + seed, g.y * 7.0 + at.y * 0.4))));
		}
	} else if (${is("mole")}) {
		float over = at.y - vLook.z + 0.35 * (noise2(at.xz * 0.9 + at.y) - 0.5);
		float side = 1.0 - abs(n.y);
		colour = vec3(0.6, 0.61, 0.6) * (0.9 + 0.13 * noise2(vec2((at.x + at.z) * 0.7, at.y * 0.35)) + 0.06 * noise2(at.xz * 5.0 + at.y * 4.0) * close);
		// Lifts of a man's height, and what the rain has run down its side.
		colour *= 1.0 - 0.1 * step(0.95, fract(at.y / 1.3 + 0.2)) * (1.0 - smoothstep(0.1, 0.35, px)) * side;
		float run = noise2(vec2((at.x + at.z) * 1.9, at.y * 0.2)) * 0.6 + noise2(vec2((at.x - at.z) * 4.7, at.y * 0.35 + 7.0)) * 0.4;
		colour *= 1.0 - 0.13 * smoothstep(0.35, 0.8, run) * side;
		colour *= 1.0 - 0.42 * (1.0 - smoothstep(0.45, 1.0, over));
		colour = mix(colour, vec3(0.23, 0.26, 0.17), 0.8 * (1.0 - smoothstep(0.1, 0.55, over)));
	} else if (${is("concrete")}) {
		// Cast in lifts one over the other; the rain has washed it dark from the rim down.
		float round_ = atan(n.x, n.z);
		colour = vec3(0.61, 0.6, 0.57) * (0.95 + 0.07 * hash(vec3(floor(at.y / 2.6), 4.0, 1.0)));
		float washed = noise2(vec2(round_ * 26.0 + seed, at.y * 0.05)) * 0.6 + noise2(vec2(round_ * 71.0, at.y * 0.12 + seed)) * 0.4;
		colour *= 1.0 - 0.3 * smoothstep(0.5, 0.8, washed);
		colour *= 1.0 - 0.07 * step(0.94, fract(at.y / 2.6)) * (1.0 - smoothstep(0.2, 0.6, px));
	} else if (${is("polished", "floor")}) {
		float lines = 0.0;
		if (${is("floor")}) {
			// Board by board, each of its own piece of wood; their ends meet over the joists, by turns.
			vec2 b = vec2(g.x / ${f(boards.long)}, g.y / ${f(boards.wide)} + 0.5);
			b.x += 0.5 * mod(floor(b.y) + 1.0, 2.0);
			float own = hash(vec3(floor(b), 6.0));
			// (A gap finer than the picture is as dark as its share of a pixel.)
			vec2 off = (0.5 - abs(fract(b) - 0.5)) * vec2(${f(boards.long)}, ${f(boards.wide)});
			vec2 wide = max(vec2(${f(boards.gap)}), 1.2 * covered);
			vec2 gaps = (1.0 - smoothstep(0.35 * wide, 0.65 * wide, off)) * ${f(boards.gap)} / wide * step(0.5, n.y);
			seed = floor(own * 90.0) * 7.3;
			g.y = (fract(b.y) - 0.5) * ${f(boards.wide)};
			colour = vec3(0.94 + 0.12 * own) * (1.0 - 0.75 * max(gaps.x, gaps.y));
		} else {
			colour = vec3(1.0);
		}
		lines = noise2(vec2(g.x * 1.1 + seed, g.y * 47.0));
		float broad = noise2(vec2(g.x * 0.35 + seed, g.y * 9.0));
		colour *= mix(vec3(0.235, 0.19, 0.15), vec3(0.37, 0.305, 0.245), clamp(0.2 + 0.6 * broad + 0.45 * (lines - 0.5) * close, 0.0, 1.0));
		gloss = 0.3;
	} else if (${is("fall")}) {
		// Water that falls: strands that go down with it, white where they are thick and dark where the stone shows between.
		// (Or the pool that it falls into, which it churns: froth that drifts outwards and is gone.)
		bool pool = vLook.z > ${f(FROTH - 0.5)};
		vec2 q = vec2(g.x * mix(1.5, 4.0, float(pool)) - uClock * mix(2.6, 0.55, float(pool)), g.y * mix(9.0, 6.0, float(pool)) + seed * 3.0);
		float strands = 0.5 * noise2(q) + 0.3 * noise2(vec2(q.x * 2.3 - uClock * 1.1, g.y * 27.0 + 5.0)) + 0.2 * noise2(vec2(q.x * 5.0, g.y * 63.0));
		if (pool) {
			strands -= 0.55 * smoothstep(0.1, 0.75, length(g * vec2(1.0, 0.9)));
			if (strands < 0.24) discard;
		}
		colour = mix(vec3(0.4, 0.44, 0.44), vec3(0.79, 0.81, 0.82), smoothstep(0.24, 0.62, strands));
		gloss = 0.3;
	} else if (${is("loam")}) {
		colour = mix(vec3(0.43, 0.365, 0.26), vec3(0.53, 0.455, 0.335), fbm2(g * 1.3 + seed));
		colour *= 0.94 + 0.12 * noise2(g * 37.0 + seed) * close;
		// Straws in it, lying any way.
		float straw = max(smoothstep(0.83, 0.9, noise2(vec2(g.x * 70.0 + g.y * 16.0, g.y * 160.0) + seed)), smoothstep(0.84, 0.9, noise2(vec2(g.x * 170.0, g.y * 60.0 - g.x * 24.0) + 7.0)));
		colour = mix(colour, vec3(0.62, 0.55, 0.41), 0.5 * straw * close);
	} else if (${is("earthen")}) {
		// (Along the wall, whichever way that runs, and up from its foot.)
		float foot = g.y + ${f(EARTHEN / 2)};
		colour = mix(vec3(0.59, 0.555, 0.49), vec3(0.69, 0.66, 0.6), fbm2(vec2(g.x * 0.8, foot * 1.4) + seed));
		// The oil it was mixed with has run out under the eaves, here further down and there less.
		float run = noise2(vec2(g.x * 1.7 + seed, foot * 0.35)) * 0.6 + noise2(vec2(g.x * 5.3, foot * 0.8 + seed)) * 0.4;
		float down = 0.35 + 1.3 * noise2(vec2(g.x * 1.1 + seed, 8.0));
		run = smoothstep(0.42, 0.8, run) * (1.0 - smoothstep(0.15 * down, down, ${f(EARTHEN)} - foot));
		colour = mix(colour, vec3(0.42, 0.38, 0.31), 0.6 * run);
		// The rain splashes up from the ground.
		colour *= 1.0 - 0.3 * (1.0 - smoothstep(0.04, 0.42, foot + 0.22 * (noise2(vec2(g.x * 2.7 + seed, 3.0)) - 0.5)));
		// It was rammed in layers of a hand's breadth.
		colour *= 1.0 - 0.05 * smoothstep(0.86, 0.94, fract(foot / 0.1 + 0.1 * noise2(vec2(g.x * 1.9, 5.0)))) * (1.0 - smoothstep(0.006, 0.02, px));
		colour *= 0.94 + 0.12 * noise2(vec2(g.x, foot) * 41.0 + seed) * close;
	} else if (${is("tile")}) {
		colour = vec3(0.265, 0.275, 0.285) * (0.93 + 0.14 * hash(vec3(floor(g.x / 0.24), seed, 2.0)));
		colour *= 1.0 - 0.18 * smoothstep(0.44, 0.5, abs(fract(g.x / 0.24) - 0.5)) * (1.0 - smoothstep(0.02, 0.1, px));
		gloss = 0.2;
		moss = 0.1;
	} else if (${is("paper")}) {
		colour = vec3(0.78, 0.76, 0.7) * (0.97 + 0.05 * noise2(g * 19.0) * close);
		// The bars before it, as wide as a pixel at the least and by so much the paler.
		vec2 cell = vec2(${f(lattice.wide)}, ${f(lattice.high)});
		vec2 off = abs(fract(g / cell + 0.5) - 0.5) * cell;
		vec2 wide = max(vec2(${f(lattice.bar)}), 1.2 * covered);
		vec2 bars = (1.0 - smoothstep(0.35 * wide, 0.65 * wide, off)) * ${f(lattice.bar)} / wide;
		colour = mix(colour, vec3(0.36, 0.3, 0.24), 1.0 - (1.0 - bars.x) * (1.0 - bars.y));
	} else if (${is("dressed")}) {
		colour = mix(vec3(0.41, 0.405, 0.385), vec3(0.5, 0.49, 0.46), fbm2(at.xz * 2.1 + at.y * 1.7 + seed));
		colour *= 0.88 + 0.24 * noise2(at.xz * 61.0 + at.y * 53.0) * close + 0.1 * noise2(at.xz * 9.0 + at.y * 7.0);
		moss = 0.13;
	} else if (${is("shingle")}) {
		// Sheet over sheet: on its back only their ends show, in rows; on its edge they lie like leaves in a book.
		float back = smoothstep(0.35, 0.7, n.y);
		float rows = noise2(vec2(g.x * 5.0 + seed, g.y * 34.0)) * 0.6 + noise2(vec2(g.x * 17.0, g.y * 90.0 + seed)) * 0.4 * close;
		float leaves = noise2(vec2(g.x * 2.3 + seed, at.y * 150.0)) * close + 0.5 * (1.0 - close);
		colour = mix(vec3(0.2, 0.165, 0.135), vec3(0.36, 0.31, 0.255), mix(leaves, rows, back));
		colour *= 0.86 + 0.24 * noise2(at.xz * 1.7);
		moss = 0.55 * back;
	} else if (${is("bamboo")}) {
		float knot = abs(fract(g.x / ${f(KNOT)} + seed * 0.137) - 0.5) * ${f(KNOT)};
		colour = mix(vec3(0.44, 0.39, 0.27), vec3(0.58, 0.52, 0.38), noise2(vec2(g.x * 0.9 + seed, g.y * 24.0)));
		colour *= 0.92 + 0.14 * noise2(vec2(g.x * 2.0, g.y * 130.0 + seed)) * close;
		// (The dark line under a knot is as wide as a pixel at the least, and by so much the paler.)
		float line = max(0.005, 1.2 * covered.x);
		colour *= 1.0 - 0.55 * (1.0 - smoothstep(0.4 * line, line, knot)) * 0.005 / line;
		gloss = 0.16;
		moss = 0.12;
	} else if (${is("slats")}) {
		// Each round to the front, with a knot at its own height; from afar only their mean is left.
		float side = g.x / ${f(SLAT)};
		float own = hash(vec3(floor(side), seed, 7.0));
		float off = fract(side) - 0.5;
		float seen = 1.0 - smoothstep(0.25, 0.7, covered.x / ${f(SLAT)});
		float knot = abs(fract((g.y + own * 3.0) / ${f(KNOT)}) - 0.5) * ${f(KNOT)};
		float line = max(0.005, 1.2 * covered.y);
		colour = mix(vec3(0.43, 0.38, 0.27), vec3(0.56, 0.505, 0.375), mix(0.5, own, seen));
		colour *= 0.9 + 0.2 * noise2(vec2(g.x * 3.0, g.y * 1.3) + seed);
		colour *= 1.0 - 0.5 * seen * (1.0 - smoothstep(0.4 * line, line, knot)) * 0.005 / line;
		colour *= mix(0.82, 1.06 - 1.5 * pow(abs(off) * 2.0, 5.0) * 0.5, seen);
		// (Its width lies along the ground, whichever way the fence runs.)
		n = normalize(n + 1.1 * seen * off * normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5)));
		gloss = 0.1;
		moss = 0.15;
	}
	colour *= vLook.y;
	if (moss > 0.0) {
		float fluff = noise2(at.xz * 41.0 + at.y * 29.0);
		float grown = clamp(moss * smoothstep(0.35, 0.95, 0.4 * n.y + 2.3 * (patchy - 0.5) + 0.4 * (fluff - 0.5) + mix(0.2, 0.55, step(1.0, moss))), 0.0, 1.0) * smoothstep(0.0, 0.8, moss + 0.4 * n.y);
		colour = mix(colour, mossColour(at.xz + at.y * 0.7, px), grown * 0.9);
	}
`;

/**
 * Rain on level stone: a film all over it that the sky shows in, and puddles where it is worn hollow, in which drops
 * fall. `rained(seen, p, n, view, px)`: what one sees there then; p: metres on the land. Needs `common` and `groundNoise`.
 */
export const rainedGlsl = /* glsl */ `
vec3 rained(vec3 seen, vec2 p, vec3 n, vec3 view, float px) {
	float level = uWet * (1.0 - uCover) * smoothstep(0.95, 0.995, n.y);
	if (level <= 0.0) return seen;
	float hollow = 0.62 * noise2(p * 0.83 + 13.0) + 0.38 * noise2(p * 2.3 + 5.0);
	float puddle = smoothstep(0.55, 0.6 + 2.0 * px, hollow);
	// (The film lies as rough as the stone does: what one sees in it is drawn out and broken.)
	vec2 rough = (vec2(noise2(p * 41.0), noise2(p * 41.0 + 19.0)) - 0.5) * 0.34 * (1.0 - smoothstep(0.01, 0.05, px));
	vec2 beats = (vec2(noise2(p * 17.0 + uClock * 5.0), noise2(p * 17.0 + 31.0 - uClock * 5.0)) - 0.5) * 0.05 * (1.0 - smoothstep(0.02, 0.08, px));
	vec2 lean = mix(rough, beats, puddle);
	vec3 face = normalize(vec3(lean.x, 1.0, lean.y));
	float up = max(dot(face, view), 0.02);
	float thrown = 0.02 + 0.98 * pow(1.0 - up, 5.0);
	vec3 back = reflect(-view, face);
	back.y = abs(back.y);
	// (The film is thin, and the trees stand in the way of the lowest sky.)
	float open = 0.45 + 0.55 * smoothstep(0.05, 0.45, back.y);
	seen *= 1.0 - level * mix(0.1, 0.42, puddle);
	return mix(seen, skyAt(back) * open, level * mix(0.55 * thrown + 0.05, min(1.0, 1.3 * thrown + 0.13), puddle));
}
`;
/** `light`: `common`, `groundNoise`, `shadowGlsl` and `landLight`. */
export const workFragment = (light: string) => /* glsl */ `
${light}
${rainedGlsl}
${mossGlsl}
${bounceGlsl}
varying vec3 vWorld;
varying vec3 vPlace;
varying vec3 vNormal;
varying vec4 vLook;
varying vec2 vGrain;
void main() {
	int stuff = int(vLook.x + 0.5);
	float seed = floor(vLook.z + 0.5) * 7.3;
	vec3 n = normalize(vNormal);
	vec3 toEye = cameraPosition - vWorld;
	float dist = length(toEye);
	vec3 view = toEye / dist;
	if (!gl_FrontFacing) n = -n;
	float px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
	float close = 1.0 - smoothstep(0.004, 0.03, px);
${workSkin}	float shade = shadowAt(vWorld, n);
	vec3 light = (litWith(n, shade) + bounced(n)) * mix(0.55, 1.0, vLook.w);
	// By day, in the shade, a white wall has less of the sky's blue than of what the ground and the floors throw back.
	if (${is("plaster")}) light = mix(light, dot(light, vec3(0.3, 0.59, 0.11)) * vec3(1.03, 1.0, 0.95), 0.7 * shade * (1.0 - uNight));
	// (What a veranda's roof keeps dry has neither rain nor snow on it.)
	bool sheltered = ${is("polished", "floor", "paper")};
	// (On a roof of tiles snow lies in the hollows as well as on the rounds: as on one slope.)
	vec3 lies = ${is("tile")} ? normalize(mix(n, vec3(0.0, 1.0, 0.0), 0.6 * uCover * step(0.15, n.y))) : n;
	vec3 seen = sheltered ? colour * light : weathered(colour * light, lies, view, light, 0.7);
	if (gloss > 0.0) {
		vec3 h = normalize(uSunDir + view);
		seen += uSunColour * uSunStrength * pow(max(dot(n, h), 0.0), 40.0) * gloss * (1.0 - shade * uShadowStrength);
		seen = mix(seen, skyAt(reflect(-view, n)) * 0.7, gloss * 0.4 * pow(1.0 - max(dot(view, n), 0.0), 2.0));
	}
	// Behind the paper a lamp burns low by night.
	if (${is("paper")}) seen = mix(seen, colour * vec3(1.02, 0.74, 0.42) * (0.66 + 0.3 * noise2(at.xz * 0.23)), 0.85 * uNight);
	if (${is("lamp")}) {
		// Panes with the sky in them, and by night a slow light behind.
		seen = mix(vec3(0.12, 0.14, 0.15), skyAt(reflect(-view, n)) * 0.8, 0.35 + 0.5 * pow(1.0 - max(dot(view, n), 0.0), 2.0));
		seen += vec3(0.95, 0.83, 0.6) * uNight * (0.35 + 0.65 * smoothstep(0.2, 1.0, sin(uClock * 0.7)));
	}
	if (${is("stone", "dressed", "brick", "concrete")}) seen = rained(seen, at.xz, n, view, px);
	gl_FragColor = vec4(fogged(seen, dist, view), 1.0);
}
`;
