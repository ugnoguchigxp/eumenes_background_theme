/**
 * The shape of the giant peach, in numbers alone: a fruit with its tip up and a furrow down its front, and two leaves
 * that come out from under it. Metres from its middle; +z is its front, which is turned away from whoever holds it.
 */
import type { Mesh } from "../../algorithms/mesh";
import { add, cross, scale, sub, unit, type V } from "../../algorithms/vector";

/** Metres across, and how much lower it is than it is wide, but for the tip. */
export const ACROSS = 0.35;
const LOW = 0.94;
/** Which way round the furrow runs, in radians from the front. */
const FURROW = 0.3;

/** How far the skin is from the middle, for a radius of 1: `down` goes from the tip, 0, to the stalk, π. */
function far(down: number, round: number) {
	const tip = 0.17 * Math.exp(-down / 0.3);
	const dimple = 0.13 * Math.exp(-(((Math.PI - down) / 0.34) ** 2));
	const off = Math.atan2(Math.sin(round - FURROW), Math.cos(round - FURROW));
	const deep = Math.sin(Math.min(down, Math.PI - 0.25)) ** 0.6;
	const furrow = 0.085 * Math.exp(-((off / 0.17) ** 2)) * deep;
	// (The two cheeks beside the furrow stand out a little.)
	const cheeks = 0.022 * Math.exp(-(((Math.abs(off) - 0.62) / 0.42) ** 2));
	return 1 + tip - dimple - furrow + cheeks * deep;
}
/** A place on the skin: `round` is in radians from the front towards +x. */
export function skin(down: number, round: number): V {
	const r = (far(down, round) * ACROSS) / 2;
	const out = r * Math.sin(down);
	return [
		out * Math.sin(round),
		r * Math.cos(down) * LOW,
		out * Math.cos(round),
	];
}
/** The way the skin faces there. */
export function facing(down: number, round: number): V {
	const e = 1e-3;
	const at = Math.min(Math.PI - 2 * e, Math.max(2 * e, down));
	const along = sub(skin(at + e, round), skin(at - e, round));
	const about = sub(skin(at, round + e), skin(at, round - e));
	return unit(cross(along, about));
}
/** How far below its middle the fruit ends. */
export const BELOW = Math.max(
	...Array.from({ length: 200 }, (_, i) => -skin((i * Math.PI) / 199, 1)[1]),
);

/** Rows of places as one sheet; the corners go round as seen from the side that faces out. */
function sheet(rows: { at: V; out: V; much: number }[][]): Mesh {
	const wide = rows[0]!.length;
	const all = rows.flat();
	const index: number[] = [];
	for (let i = 0; i + 1 < rows.length; i++)
		for (let j = 0; j + 1 < wide; j++) {
			const [a, b] = [i * wide + j, (i + 1) * wide + j];
			index.push(a, b, a + 1, a + 1, b, b + 1);
		}
	return {
		position: new Float32Array(all.flatMap(({ at }) => at)),
		normal: new Float32Array(all.flatMap(({ out }) => out)),
		index: new Uint32Array(index),
		extra: {
			much: { size: 1, data: new Float32Array(all.map(({ much }) => much)) },
		},
	};
}

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
/** The fruit. `much` is how red it is, 0 to 1: about the tip and on one cheek. */
export function fruit(rows = 44, around = 72): Mesh {
	return sheet(
		Array.from({ length: rows + 1 }, (_, i) => {
			// (Closer rows about the tip, where it bends the most.)
			const down = Math.PI * (i / rows) ** 1.25;
			return Array.from({ length: around + 1 }, (_, j) => {
				const round = (j / around) * 2 * Math.PI;
				const cheek = 0.5 + 0.5 * Math.cos(round - FURROW - 0.8);
				return {
					at: skin(down, round),
					out: facing(down, round),
					much: 1 - smooth(0.25, 1.15 + 0.95 * cheek, down),
				};
			});
		}),
	);
}

/** A leaf from under the fruit, `round` radians from its front, up along the skin and away from it. `much` is 1 along its rib. */
function leaf(round: number, long: number, wide: number): Mesh {
	const [rows, across] = [14, 6];
	const rib = (t: number): V => {
		const down = Math.PI - 0.16 - (t * long) / (ACROSS / 2);
		const lifted = 0.004 + 0.055 * t ** 2.4;
		return add(skin(down, round), facing(down, round), lifted);
	};
	const places = Array.from({ length: rows + 1 }, (_, i) => {
		const t = i / rows;
		const along = unit(
			sub(rib(Math.min(1, t + 0.01)), rib(Math.max(0, t - 0.01))),
		);
		const up = facing(Math.PI - 0.16 - (t * long) / (ACROSS / 2), round);
		const side = unit(cross(up, along));
		// Broadest before its middle, and drawn out to a point.
		const half = (wide / 2) * Math.sin(Math.PI * t ** 0.8) ** 0.85;
		return Array.from({ length: across + 1 }, (_, j) => {
			const s = (j / across) * 2 - 1;
			const curl = 0.16 * wide * s * s;
			return {
				at: add(add(rib(t), side, s * half), up, curl * (half / wide) * 2),
				out: unit(add(up, side, -0.5 * s)),
				much: 1 - smooth(0, 0.3, Math.abs(s)),
			};
		});
	});
	return sheet(places);
}
export const leaves = (): Mesh[] => [
	leaf(FURROW + 0.95, 0.24, 0.085),
	leaf(FURROW - 1.05, 0.21, 0.078),
];

/** Where the hands hold it: at both sides, below the middle, so that it rests in them. */
export const grips = {
	left: gripAt(Math.PI / 2 - 0.12),
	right: gripAt(-Math.PI / 2 + 0.12),
};
function gripAt(round: number) {
	const down = Math.PI * 0.64;
	return {
		palm: skin(down, round),
		into: scale(facing(down, round), -1),
	};
}
