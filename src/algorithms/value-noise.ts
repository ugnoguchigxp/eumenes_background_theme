/**
 * Chance that comes out the same for the same seed, and smooth noise made of it. Its twin in GLSL, to within
 * float rounding, is with the parts (../parts/value-noise.ts): both use the same integer hash.
 */

/** Cell coordinates are shifted by this so they stay positive in both languages. */
export const OFFSET = 1 << 20;

/** An integer hash (Chris Wellons' lowbias32): the same bits in JavaScript and in GLSL. */
export function hashU(value: number) {
	let x = value >>> 0;
	x ^= x >>> 16;
	x = Math.imul(x, 0x7feb352d);
	x ^= x >>> 15;
	x = Math.imul(x, 0x846ca68b);
	x ^= x >>> 16;
	return x >>> 0;
}

/** 0 up to 1 for one cell of the grid. */
export function hash2(ix: number, iy: number, seed: number) {
	const x = (ix + OFFSET) >>> 0;
	const y = (iy + OFFSET) >>> 0;
	return (
		hashU(
			((Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)) + seed) >>> 0,
		) / 4294967295
	);
}

/** Two numbers mixed into one well-spread seed. */
export function mixSeed(a: number, b: number) {
	return hashU((Math.imul(a >>> 0, 0x9e3779b1) ^ hashU(b >>> 0)) >>> 0);
}

/** The same numbers for the same seed, each from 0 up to 1. */
export function random(seed: number) {
	let state = hashU(seed) || 1;
	return () => {
		state = hashU((state + 0x6d2b79f5) >>> 0);
		return state / 4294967296;
	};
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth value noise, 0 up to 1. */
export function noise2(x: number, y: number, seed: number) {
	const ix = Math.floor(x);
	const iy = Math.floor(y);
	const fx = fade(x - ix);
	const fy = fade(y - iy);
	const a = hash2(ix, iy, seed);
	const b = hash2(ix + 1, iy, seed);
	const c = hash2(ix, iy + 1, seed);
	const d = hash2(ix + 1, iy + 1, seed);
	return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Four octaves of value noise, 0 up to about 1. */
export function fbm2(x: number, y: number, seed: number) {
	let sum = 0;
	let amplitude = 0.5;
	let scale = 1;
	for (let i = 0; i < 4; i++) {
		sum += amplitude * noise2(x * scale + i * 17.3, y * scale - i * 9.1, seed);
		scale *= 2.03;
		amplitude *= 0.5;
	}
	return sum / 0.9375;
}

/** Sharp crests where the noise crosses its middle: rock ridges and dunes. */
export function ridge2(x: number, y: number, seed: number) {
	const n = noise2(x, y, seed) * 2 - 1;
	const m = noise2(x * 2.1 + 5.2, y * 2.1 - 3.7, seed) * 2 - 1;
	return (1 - Math.abs(n)) ** 2 * 0.7 + (1 - Math.abs(m)) ** 2 * 0.3;
}
