/** The five great bridges, from a few numbers each: a deck, towers, and cables or trusses. Where they run and where the shores lie is measured; how high and how wide they are is general knowledge, and the rest is only alike. */
import type { Mesh } from "../mesh";

type Point = readonly [number, number, number];
export type Bridge = {
	/** Its two ends on the ground, x and z. */
	from: readonly [number, number];
	to: readonly [number, number];
	/** Metres from the first end to each tower. */
	towers: readonly number[];
	/** Metres over the water: the tops of the towers, and the road between them. */
	high: number;
	deck: number;
	wide: number;
	kind: "stone" | "steel" | "truss";
};
export const bridgeNames = [
	"brooklyn",
	"manhattan",
	"williamsburg",
	"queensboro",
	"washington",
] as const;
export const bridges: Record<(typeof bridgeNames)[number], Bridge> = {
	brooklyn: {
		from: [1274, 6345],
		to: [3074, 6890],
		towers: [744, 1230],
		high: 84,
		deck: 40,
		wide: 26,
		kind: "stone",
	},
	manhattan: {
		from: [1849, 5662],
		to: [3368, 6853],
		towers: [776, 1224],
		high: 98,
		deck: 43,
		wide: 36,
		kind: "steel",
	},
	williamsburg: {
		from: [2438, 5051],
		to: [4635, 4774],
		towers: [988, 1476],
		high: 94,
		deck: 43,
		wide: 36,
		kind: "steel",
	},
	queensboro: {
		from: [1818, -30],
		to: [3953, -30],
		towers: [390, 750, 942, 1242],
		high: 100,
		deck: 42,
		wide: 30,
		kind: "truss",
	},
	washington: {
		from: [-1206, -9609],
		to: [-3190, -9111],
		towers: [650, 1717],
		high: 184,
		deck: 66,
		wide: 36,
		kind: "steel",
	},
};

/** What a part is of, by the number in `extra.stuff`. */
export const bridgeStuffs = ["road", "steel", "stone", "cable"] as const;
type Stuff = (typeof bridgeStuffs)[number];

/** Makes beams from place to place. */
class Beams {
	private readonly position: number[] = [];
	private readonly normal: number[] = [];
	private readonly stuff: number[] = [];
	private readonly index: number[] = [];
	/** A bar from `a` to `b`: `wide` across, level, and `thick` the third way. */
	bar(a: Point, b: Point, wide: number, thick: number, stuff: Stuff) {
		const along = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
		const long = Math.hypot(...along);
		if (long < 1e-3) return;
		const [ux, uy, uz] = along.map((v) => v / long) as [number, number, number];
		const flat = Math.hypot(ux, uz);
		// Level, and across it; one that stands upright has its width as the last one lay.
		const [sx, sz] = flat < 1e-3 ? this.across : [-uz / flat, ux / flat];
		const over = [-sz * uy, sz * ux - sx * uz, sx * uy] as const;
		const at = (s: number, t: number, end: Point): Point => [
			end[0] + sx * s * wide * 0.5 + over[0] * t * thick * 0.5,
			end[1] + over[1] * t * thick * 0.5,
			end[2] + sz * s * wide * 0.5 + over[2] * t * thick * 0.5,
		];
		const sides = [
			[1, 1, -1, 1, over],
			[-1, -1, 1, -1, over.map((v) => -v)],
			[1, -1, 1, 1, [sx, 0, sz]],
			[-1, 1, -1, -1, [-sx, 0, -sz]],
		] as const;
		for (const [s0, t0, s1, t1, normal] of sides)
			this.face(
				[at(s0, t0, a), at(s1, t1, a), at(s1, t1, b), at(s0, t0, b)],
				normal as unknown as Point,
				stuff,
			);
	}
	/** Which way across is, for what stands upright. */
	across: [number, number] = [1, 0];
	private face(corners: Point[], normal: Point, stuff: Stuff) {
		const first = this.position.length / 3;
		for (const corner of corners) {
			this.position.push(...corner);
			this.normal.push(...normal);
			this.stuff.push(bridgeStuffs.indexOf(stuff));
		}
		// Round to the left as seen from where it faces.
		const [a, b, c] = corners as [Point, Point, Point];
		const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
		const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
		const to =
			(uy * vz - uz * vy) * normal[0] +
			(uz * vx - ux * vz) * normal[1] +
			(ux * vy - uy * vx) * normal[2];
		this.index.push(
			...(to > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(
				(i) => first + i,
			),
		);
	}
	mesh(): Mesh {
		return {
			position: Float32Array.from(this.position),
			normal: Float32Array.from(this.normal),
			index: Uint32Array.from(this.index),
			extra: { stuff: { size: 1, data: Float32Array.from(this.stuff) } },
		};
	}
}

/** `ground` tells how high the land lies at a place. */
export function bridgeOf(
	{ from, to, towers, high, deck, wide, kind }: Bridge,
	ground: (x: number, z: number) => number,
): Mesh {
	const beams = new Beams();
	const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
	const [ax, az] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
	beams.across = [-az, ax];
	const [first, last] = [towers[0]!, towers.at(-1)!];
	/** `s` along it, `t` to its side. */
	const at = (s: number, t: number, y: number): Point => [
		from[0] + ax * s - az * t,
		y,
		from[1] + az * s + ax * t,
	];
	const ends = [ground(...from), ground(...to)] as const;
	const ease = (t: number) => t * t * (3 - 2 * t);
	/** The road's height: up to the towers, and a little higher in the middle. */
	const road = (s: number) => {
		if (s < first) return ends[0] + (deck - ends[0]) * ease(s / first);
		if (s > last)
			return ends[1] + (deck - ends[1]) * ease((long - s) / (long - last));
		return deck + 3 * Math.sin((Math.PI * (s - first)) / (last - first));
	};

	const deep = kind === "stone" ? 3 : 6;
	const step = 24;
	const parts = Math.ceil(long / step);
	for (let i = 0; i < parts; i++) {
		const [s, t] = [(i / parts) * long, ((i + 1) / parts) * long];
		const [p, q] = [at(s, 0, road(s)), at(t, 0, road(t))];
		beams.bar(p, q, wide, 0.8, "road");
		// Girders at both its sides, where there is room below.
		if (road(s) - ground(p[0], p[2]) > 8)
			for (const side of [-1, 1])
				beams.bar(
					at(s, side * wide * 0.46, road(s) - deep / 2),
					at(t, side * wide * 0.46, road(t) - deep / 2),
					1.2,
					deep,
					"steel",
				);
	}
	// What it stands on, from the ground's end to the cables' anchors.
	const reach = Math.min(first, long - last, (towers[1]! - first) * 0.46);
	for (let s = step * 1.5; s < long; s += step * 1.75) {
		if (s > first - reach + 5 && s < last + reach - 5) continue;
		const [x, , z] = at(s, 0, 0);
		const low = ground(x, z);
		if (road(s) - low < 5) continue;
		for (const side of [-0.36, 0.36])
			beams.bar(
				at(s, wide * side, low - 3),
				at(s, wide * side, road(s) - 1),
				4,
				3,
				kind === "stone" ? "stone" : "steel",
			);
	}

	if (kind === "truss") {
		// The upper edge rises to a point over each tower and sinks between them.
		const top = (s: number) => {
			const near = Math.min(...towers.map((t) => Math.abs(s - t)));
			return (
				road(s) + 12 + (high - deck - 12) * Math.max(0, 1 - near / 130) ** 1.6
			);
		};
		const [begin, end] = [first - 140, last + 140];
		const bays = Math.round((end - begin) / 18);
		for (const side of [-0.5, 0.5])
			for (let i = 0; i < bays; i++) {
				const [s, t] = [i, i + 1].map(
					(k) => begin + ((end - begin) * k) / bays,
				) as [number, number];
				const w = side * wide;
				beams.bar(at(s, w, top(s)), at(t, w, top(t)), 1.6, 1.6, "steel");
				beams.bar(at(s, w, road(s)), at(s, w, top(s)), 0.9, 0.9, "steel");
				beams.bar(
					i % 2 ? at(s, w, road(s)) : at(s, w, top(s)),
					i % 2 ? at(t, w, top(t)) : at(t, w, road(t)),
					0.9,
					0.9,
					"steel",
				);
			}
		for (const s of towers) {
			const [x, , z] = at(s, 0, 0);
			for (const side of [-0.5, 0.5]) {
				const w = side * wide;
				beams.bar(
					at(s, w, ground(x, z) - 6),
					at(s, w, deck - 6),
					9,
					12,
					"stone",
				);
				beams.bar(at(s, w, deck - 6), at(s, w, high + 6), 3, 4, "steel");
			}
			beams.bar(
				at(s, -wide / 2, high - 8),
				at(s, wide / 2, high - 8),
				2,
				4,
				"steel",
			);
		}
		return beams.mesh();
	}

	for (const s of towers) {
		const legs = kind === "stone" ? [-0.5, 0, 0.5] : [-0.56, 0.56];
		const [thick, across] = kind === "stone" ? [14, 7] : [high * 0.09, 5];
		for (const side of legs)
			beams.bar(
				at(s, side * wide, -4),
				at(s, side * wide, high),
				across,
				thick,
				kind === "stone" ? "stone" : "steel",
			);
		const beam = (y: number, tall: number) =>
			beams.bar(
				at(s, -wide * 0.56, y),
				at(s, wide * 0.56, y),
				thick * 0.8,
				tall,
				kind === "stone" ? "stone" : "steel",
			);
		if (kind === "stone") {
			beam(high - 4, 9);
			beam(deck - 6, 6);
			beam(2, 12);
		} else {
			beam(high - 4, 7);
			beam(deck - 6, 5);
			beam((high + deck) / 2 + 4, 4);
			beam(0, 9);
		}
	}
	// The cables hang from tower to tower, and go down to their anchors on both sides.
	const sag = (s: number) => {
		if (s < first || s > last) {
			const off = s < first ? first - s : s - last;
			const t = 1 - off / reach;
			const foot = road(s < first ? first - reach : last + reach) + 1;
			return foot + (high - foot) * (t * t * 0.35 + t * 0.65);
		}
		const t = ((s - first) / (last - first)) * 2 - 1;
		return deck + 6 + (high - deck - 6) * t * t;
	};
	const [begin, end] = [first - reach, last + reach];
	const bays = Math.round((end - begin) / 14);
	for (const side of [-0.47, 0.47])
		for (let i = 0; i < bays; i++) {
			const [s, t] = [i, i + 1].map(
				(k) => begin + ((end - begin) * k) / bays,
			) as [number, number];
			const w = side * wide;
			beams.bar(at(s, w, sag(s)), at(t, w, sag(t)), 1.1, 1.1, "cable");
			if (sag(t) - road(t) > 2)
				beams.bar(at(t, w, road(t)), at(t, w, sag(t)), 0.28, 0.28, "cable");
		}
	return beams.mesh();
}
