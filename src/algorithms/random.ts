/** Random numbers that keys alone decide. */

/** A number drawn from a list of numbers: what a thing is picked by is what it is, not its turn. */
export function hash(...keys: number[]) {
	let h = 0x9e3779b9;
	for (const key of keys) {
		h = Math.imul(h ^ (key | 0), 0x85ebca6b);
		h ^= h >>> 13;
		h = Math.imul(h, 0xc2b2ae35);
		h ^= h >>> 16;
	}
	return h >>> 0;
}
/** A run of numbers from 0 to 1 that the keys alone decide. */
export function randomOf(...keys: number[]) {
	let a = hash(...keys);
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * The same numbers for the same seed, each from 0 up to 1. (What was made with these keeps to them, so as
 * to stay as it is. Anything new takes `randomOf`: from seeds that lie close together these begin much alike.)
 */
export function createRandom(seed: number) {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 4294967296;
	};
}
