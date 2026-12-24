/** What covers the ground, square by square: how high the houses stand round about, and where there is room for a tree. */
import { randomOf } from "../random";
import { noise2 } from "../value-noise";
import { isWithin, type City, type Outline, type Relief } from "./city";

type Squares = Omit<Relief, "height">;
/** Goes through the squares whose middle lies within an outline, holes left out. */
function fill(
	{ x, z, metres, across, along }: Squares,
	rings: readonly ArrayLike<number>[],
	each: (at: number) => void,
) {
	let [low, high] = [Infinity, -Infinity];
	for (let i = 1; i < rings[0]!.length; i += 2) {
		low = Math.min(low, rings[0]![i]!);
		high = Math.max(high, rings[0]![i]!);
	}
	const first = Math.max(0, Math.ceil((low - z) / metres - 0.5));
	const last = Math.min(along - 1, Math.floor((high - z) / metres - 0.5));
	const hits: number[] = [];
	for (let k = first; k <= last; k++) {
		const line = z + (k + 0.5) * metres;
		hits.length = 0;
		for (const ring of rings)
			for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
				const [ax, az, bx, bz] = [
					ring[j]!,
					ring[j + 1]!,
					ring[i]!,
					ring[i + 1]!,
				];
				if (az > line !== bz > line)
					hits.push(ax + ((bx - ax) * (line - az)) / (bz - az));
			}
		hits.sort((a, b) => a - b);
		for (let h = 0; h + 1 < hits.length; h += 2) {
			const from = Math.max(0, Math.ceil((hits[h]! - x) / metres - 0.5));
			const to = Math.min(
				across - 1,
				Math.floor((hits[h + 1]! - x) / metres - 0.5),
			);
			for (let i = from; i <= to; i++) each(k * across + i);
		}
	}
}
const squaresOf = ({ x, z, metres, across, along }: Relief, size: number) => ({
	x,
	z,
	metres: size,
	across: Math.ceil(((across - 1) * metres) / size),
	along: Math.ceil(((along - 1) * metres) / size),
});
const roofsOf = ({ buildings, corners }: City) =>
	buildings.flatMap(({ roofs }) =>
		roofs.map(({ from, count, top }) => ({
			ring: corners.place.subarray(from * 2, (from + count) * 2),
			top,
		})),
	);

/** How high the houses stand round about each place, on the average, open ground counted too: by it one tells how deep in a street a place lies. The middles of its squares are what it knows. */
export function crowdOf(city: City): Relief {
	const squares = squaresOf(city.relief, 10);
	const { across, along } = squares;
	let height = new Float32Array(across * along);
	for (const { ring, top } of roofsOf(city))
		fill(squares, [ring], (at) => {
			height[at] = Math.max(height[at]!, top);
		});
	// The mean over some 70 metres, the near counting more.
	for (const step of [1, across, 1, across]) {
		const next = new Float32Array(height.length);
		for (let at = 0; at < height.length; at++) {
			let sum = 0;
			for (let k = -2; k <= 2; k++) sum += height[at + k * step] ?? 0;
			next[at] = sum / 5;
		}
		height = next;
	}
	return { ...squares, height };
}

export type Tree = { x: number; z: number; high: number; seed: number };
/** Trees in the parks, thick in some places and thin in others: not measured, but none stands in a road, in water or in a house. */
export function treesOf(city: City, seed: number): Tree[] {
	const squares = squaresOf(city.relief, 4);
	const green = new Uint8Array(squares.across * squares.along);
	const lay = (outlines: Outline[], value: number) => {
		for (const rings of outlines)
			fill(squares, rings, (at) => (green[at] = value));
	};
	lay(city.parks, 1);
	lay(city.waters, 0);
	lay(city.roads, 0);
	for (const { ring } of roofsOf(city))
		fill(squares, [ring], (at) => (green[at] = 0));
	const trees: Tree[] = [];
	for (let k = 0; k < squares.along; k++)
		for (let i = 0; i < squares.across; i++) {
			if (!green[k * squares.across + i]) continue;
			const [x, z] = [squares.x + (i + 0.5) * 4, squares.z + (k + 0.5) * 4];
			const random = randomOf(i, k, seed);
			const thick =
				noise2(x / 130, z / 130, seed) * 0.7 +
				noise2(x / 35, z / 35, seed + 1) * 0.3;
			if (random() > (thick - 0.36) * 0.8) continue;
			trees.push({
				x: x + (random() - 0.5) * 4,
				z: z + (random() - 0.5) * 4,
				high: 8 + 9 * random(),
				seed: random(),
			});
		}
	return trees;
}

export type Tank = { x: number; y: number; z: number; wide: number };
/** Water tanks on the older roofs: not measured, but as common as they are. `y` is the roof they stand on, over the sea. */
export function tanksOf({ buildings, corners }: City, seed: number): Tank[] {
	return buildings.flatMap(({ ground, year, roofs, kind }, own) => {
		const high = Math.max(...roofs.map(({ top }) => top));
		const random = randomOf(own, seed, 7);
		// (Below some six floors the street's own pressure does.)
		if (high < 20 || high > 160 || year > 1985 || kind === "house") return [];
		if (random() > 0.55) return [];
		const highest = roofs.filter(({ level, top }) => level && top > high - 9);
		if (!highest.length) return [];
		const { from, count, top } = highest.reduce((a, b) =>
			b.count > a.count ? b : a,
		);
		const ring = corners.place.subarray(from * 2, (from + count) * 2);
		let [x, z] = [0, 0];
		for (let i = 0; i < count; i++) {
			x += ring[i * 2]! / count;
			z += ring[i * 2 + 1]! / count;
		}
		// Somewhere between the middle and a corner.
		const to = Math.floor(random() * count);
		const off = 0.4 * random();
		x += (ring[to * 2]! - x) * off;
		z += (ring[to * 2 + 1]! - z) * off;
		// (The middle of a roof round a court is the court.)
		if (!isWithin([ring], x, z)) return [];
		return [{ x, y: ground + top, z, wide: 3 + 1.6 * random() }];
	});
}

/** A house on another shore: its middle, its turn about +y in radians, and its sides. */
export type FarHouse = {
	x: number;
	z: number;
	turn: number;
	wide: number;
	deep: number;
	high: number;
	seed: number;
};
/** Blocks of the towns on the other shores, and how they lie. */
export const FAR_BLOCK = { long: 180, deep: 62, turn: 0.35 } as const;
/** Towns across the rivers, as far as `reach` metres from the island: none of it is measured. They are low, with a few towers near the water. */
export function housesBeyond(
	{ beyond, inlets, shores, relief }: City,
	seed: number,
	reach = 4200,
): FarHouse[] {
	const margin = Math.ceil((reach + 400) / 20);
	const squares = {
		x: relief.x - margin * 20,
		z: relief.z - margin * 20,
		metres: 20,
		across: Math.ceil(((relief.across - 1) * relief.metres) / 20) + margin * 2,
		along: Math.ceil(((relief.along - 1) * relief.metres) / 20) + margin * 2,
	};
	const land = new Uint8Array(squares.across * squares.along);
	for (const rings of beyond) fill(squares, rings, (at) => (land[at] = 1));
	for (const rings of inlets) fill(squares, rings, (at) => (land[at] = 0));
	const coast = shores.flatMap(([outer]) =>
		Array.from(
			{ length: Math.floor(outer!.length / 24) },
			(_, i) => [outer![i * 24]!, outer![i * 24 + 1]!] as const,
		),
	);
	const isLand = (x: number, z: number) => {
		const [i, k] = [
			Math.floor((x - squares.x) / 20),
			Math.floor((z - squares.z) / 20),
		];
		return (
			i >= 0 &&
			i < squares.across &&
			k >= 0 &&
			land[k * squares.across + i] === 1
		);
	};
	const { long, deep, turn } = FAR_BLOCK;
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	const most = Math.ceil(16e3 / deep);
	const houses: FarHouse[] = [];
	for (let k = -most; k <= most; k++)
		for (let i = -Math.ceil(16e3 / long); i <= 16e3 / long; i++) {
			const [u, v] = [(i + 0.44) * long, (k + 0.38) * deep];
			const [x, z] = [u * cos + v * sin, -u * sin + v * cos];
			if (!isLand(x, z)) continue;
			let off = Infinity;
			for (const [cx, cz] of coast)
				off = Math.min(off, Math.hypot(cx - x, cz - z));
			const random = randomOf(i, k, seed, 11);
			// (They thin out, so that no edge is seen.)
			if (off > reach * (0.6 + 0.4 * random())) continue;
			const towers =
				Math.max(0, noise2(x / 900, z / 900, seed + 6) - 0.55) *
				Math.max(0, 1 - off / 2600);
			for (const side of [-1, 1])
				for (let at = -long * 0.42; at < long * 0.42;) {
					const one = 18 + 34 * random();
					const tall = random() < towers * 0.9;
					// (Farther in, where none is told from the next, one stands for a few.)
					const wide = tall || off < 1400 ? one : one * 2.4;
					const own = u + at + wide / 2;
					const across = v + side * deep * 0.19;
					const px = own * cos + across * sin;
					const pz = -own * sin + across * cos;
					const size = Math.min(wide, long * 0.42 - at) - (tall ? 6 : 0.6);
					at += wide;
					if (size < 6 || !isLand(px, pz)) continue;
					houses.push({
						x: px,
						z: pz,
						turn,
						wide: size,
						deep: deep * (0.24 + 0.1 * random()),
						high: tall ? 35 + 110 * random() ** 1.6 : 7 + 9 * random(),
						seed: random(),
					});
				}
		}
	return houses;
}
