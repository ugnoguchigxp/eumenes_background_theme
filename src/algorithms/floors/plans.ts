/**
 * What is knotted, woven or painted into a floor, as a plan: a quarter of it, for the rest is the same turned over, and of each
 * cell only which of eight colours it is of. So a carpet weighs a few KB, and is as sharp as its knots however near one goes.
 */
import { randomOf } from "../random";

/** A quarter: `cells` go from the middle outwards, row by row, x along a row. */
export type Plan = {
	nx: number;
	nz: number;
	/** How large a cell is, along x and z. */
	cell: readonly [number, number];
	cells: Uint8Array<ArrayBuffer>;
};
export type Pattern =
	"plain" | "line" | "stripes" | "checks" | "medallion" | "allover" | "kilim";

/** The colours of a carpet, by their place in the list. */
const GROUND = 0;
const DARK = 1;
const RED = 2;
const CREAM = 3;
const BLUE = 4;
const GOLD = 5;
const GREEN = 6;
const ROSE = 7;
/** More cells than that nobody sees apart any more, and they take their time. */
const MOST = 110_000;

const planOf = (wide: number, long: number, nx: number, nz: number): Plan => ({
	nx,
	nz,
	cell: [wide / 2 / nx, long / 2 / nz],
	cells: new Uint8Array(nx * nz),
});
/** One whose cells are as wide as long, about so large. */
function knotted(wide: number, long: number, knot: number) {
	const own = Math.max(knot, Math.sqrt((wide * long) / 4 / MOST));
	return planOf(
		wide,
		long,
		Math.max(4, Math.round(wide / 2 / own)),
		Math.max(4, Math.round(long / 2 / own)),
	);
}
/** So many halves of what is `each` metres wide go from the middle to the edge: one of them lies across the middle. */
const halves = (metres: number, each: number) =>
	2 * Math.max(1, Math.round(metres / 2 / each - 0.5)) + 1;
/** Stripes along it, so many metres wide or a little more or less, in the first so many colours. */
export function stripes(
	wide: number,
	long: number,
	each: number,
	colours: number,
) {
	const plan = planOf(wide, long, halves(wide, each), 1);
	for (let i = 0; i < plan.nx; i++) plan.cells[i] = ((i + 1) >> 1) % colours;
	return plan;
}
/** Squares by turns. */
export function checks(wide: number, long: number, each: number) {
	const [nx, nz] = [halves(wide, each), halves(long, each)];
	const plan = planOf(wide, long, nx, nz);
	for (let j = 0; j < nz; j++)
		for (let i = 0; i < nx; i++)
			plan.cells[j * nx + i] = (((i + 1) >> 1) + ((j + 1) >> 1)) % 2;
	return plan;
}

/** Woven flat: steps and lozenges, whose edges only go along the threads. */
export function kilim(wide: number, long: number): Plan {
	const plan = knotted(wide, long, 0.005);
	const { nx, nz, cell, cells } = plan;
	const of = Math.min(1, wide / 1.4);
	const step = 0.02 * of;
	const stepped = (v: number) => Math.floor(v / step) * step;
	// (So many lozenges as go into it evenly.)
	const inner = long / 2 - 0.15 * of;
	const pitch =
		inner / (Math.max(1, Math.round(inner / (0.42 * of) - 0.5)) + 0.5);
	for (let j = 0; j < nz; j++)
		for (let i = 0; i < nx; i++) {
			const [x, y] = [(i + 0.5) * cell[0], (j + 0.5) * cell[1]];
			const [ex, ey] = [wide / 2 - x, long / 2 - y];
			const edge = Math.min(ex, ey) / of;
			let colour: number;
			if (edge < 0.03 || (edge >= 0.13 && edge < 0.15)) colour = DARK;
			else if (edge < 0.13) {
				const along = (ex < ey ? y : x) / (0.12 * of);
				const tooth = Math.abs(along - Math.floor(along) - 0.5) * 0.12 * of;
				colour = tooth < stepped((edge - 0.03) * of) * 0.6 ? CREAM : RED;
			} else {
				const on = y / pitch + 0.5;
				const far = Math.abs(on - Math.floor(on) - 0.5) * pitch;
				const ring = (stepped(x) * 0.62 + stepped(far)) / (0.045 * of);
				colour = [2, 3, 1, 5, 4, 3, 1, 2, 6, 3][Math.min(9, Math.floor(ring))]!;
			}
			cells[j * nx + i] = colour;
		}
	return plan;
}

/** From the edge inwards: how wide each band is, as a share of half the width, and its colour. */
const bands = [
	[0.0223, DARK],
	[0.0149, GOLD],
	[0.0372, CREAM],
	[0.0099, DARK],
	[0.1674, BLUE],
	[0.0099, DARK],
	[0.0372, CREAM],
	[0.0149, GOLD],
] as const;
type Side = "x" | "y";
type Circle = { x: number; y: number; r: number; spin: 1 | -1; from: number };

/**
 * A knotted carpet: bands along its edge with a vine in the broad one, in the middle circles packed side by side, each with a
 * stem that winds into it, after Wong, Zongker and Salesin (1998). With `medallion` there is a large piece in the middle
 * and a quarter of it in each corner; without, the flowers go all over.
 */
export function carpet(
	wide: number,
	long: number,
	seed: number,
	medallion: boolean,
	least = 0.004,
): Plan {
	const plan = knotted(wide, long, least);
	const { nx, nz, cell, cells } = plan;
	const knot = Math.max(...cell);
	const chance = randomOf(seed, 71);
	const [W, L] = [wide / 2, long / 2];
	const short = Math.min(W, L);
	const put = (x: number, y: number, colour: number) => {
		const [i, j] = [Math.floor(x / cell[0]), Math.floor(y / cell[1])];
		if (i >= 0 && j >= 0 && i < nx && j < nz) cells[j * nx + i] = colour;
	};
	/** What is round, in one colour or one by how far out and where round it is (less than 0: none). */
	const spot = (
		x: number,
		y: number,
		r: number,
		colour: number | ((far: number, round: number) => number),
	) => {
		for (let b = -r; b <= r; b += knot * 0.8)
			for (let a = -r; a <= r; a += knot * 0.8) {
				const far = Math.sqrt(a * a + b * b) / r;
				if (far > 1) continue;
				const own =
					typeof colour === "number" ? colour : colour(far, Math.atan2(b, a));
				if (own >= 0) put(x + a, y + b, own);
			}
	};
	/** A flower of so many petals, ring within ring. */
	const flower = (
		x: number,
		y: number,
		r: number,
		petals: number,
		colours: readonly [number, number, number, number],
		turn = 0,
	) =>
		spot(x, y, r, (far, round) => {
			const on = far / (0.78 + 0.22 * Math.cos((round + turn) * petals));
			if (on > 1) return -1;
			return colours[on > 0.82 ? 0 : on > 0.45 ? 1 : on > 0.24 ? 2 : 3];
		});
	const leaf = (
		x: number,
		y: number,
		way: number,
		size: number,
		colour: number,
	) => {
		for (let t = 0; t <= 1; t += 0.06)
			spot(
				x + Math.cos(way + t * 0.7) * t * size,
				y + Math.sin(way + t * 0.7) * t * size,
				Math.max(
					Math.sin(Math.PI * Math.min(1, t * 1.05)) * size * 0.26,
					knot * 0.7,
				),
				colour,
			);
	};

	const edges = [0];
	for (const [share] of bands) edges.push(edges.at(-1)! + share * short);
	const inner = edges.at(-1)!;
	const [fw, fl] = [W - inner, L - inner];
	const middle = Math.min(fw, fl);
	/** 1 at the rim of the large piece, which has lobes, and less within. */
	const piece = (x: number, y: number) => {
		const far = Math.sqrt(x * x + y * y * 0.64) / (middle * 0.62);
		// (Its lobes go in by a tenth at the most.)
		if (far > 1.5) return far;
		const round = Math.atan2(y * 0.8, x);
		const lobes = 1 - 0.1 * Math.abs(Math.sin(round * 8)) ** 0.7;
		return far / lobes;
	};
	const inCorner = (x: number, y: number) =>
		piece((fw - x) * 0.95, (fl - y) * 0.95);
	const groundAt = (x: number, y: number) => {
		if (!medallion) return RED;
		const [on, corner] = [piece(x, y), inCorner(x, y)];
		if (on < 1) {
			const rings = [
				[0.95, CREAM],
				[0.9, DARK],
				[0.55, BLUE],
				[0.51, GOLD],
				[0.24, CREAM],
				[0.2, DARK],
			] as const;
			return rings.find(([from]) => on > from)?.[1] ?? RED;
		}
		// (What hangs from it at both ends.)
		const tip =
			Math.abs(x) / (middle * 0.1) +
			Math.abs(y - middle * 0.92) / (middle * 0.2);
		if (tip < 1) return tip > 0.8 ? CREAM : tip > 0.45 ? BLUE : GOLD;
		if (corner < 1) return corner > 0.95 ? CREAM : corner > 0.9 ? DARK : BLUE;
		return RED;
	};
	for (let j = 0; j < nz; j++)
		for (let i = 0; i < nx; i++) {
			const [x, y] = [(i + 0.5) * cell[0], (j + 0.5) * cell[1]];
			const edge = Math.min(W - x, L - y);
			cells[j * nx + i] =
				edge < inner
					? bands[edges.findIndex((from) => from > edge) - 1]![1]
					: groundAt(x, y);
		}

	/** Something so often along a band that it comes out even. */
	const along = (
		side: Side,
		from: number,
		pitch: number,
		draw: (x: number, y: number, k: number) => void,
	) => {
		const run = (side === "x" ? W : L) - from;
		const many = Math.max(1, Math.round(run / pitch));
		for (let k = 0; k < many; k++) {
			const at = ((k + 0.5) / many) * run;
			if (side === "x") draw(at, L - from, k);
			else draw(W - from, at, k);
		}
	};
	const [out, into] = [edges[4]!, edges[5]!];
	const [mid, half] = [(out + into) / 2, (into - out) / 2];
	for (const side of ["x", "y"] as const) {
		// The small bands have a row of dots.
		for (const band of [2, 6])
			along(
				side,
				(edges[band]! + edges[band + 1]!) / 2,
				0.042 * short,
				(x, y, k) => spot(x, y, 0.0105 * short, k % 2 ? RED : BLUE),
			);
		// The broad one has a vine that goes from side to side, and a flower in each bend.
		const run = (side === "x" ? W : L) - mid;
		const step = run / Math.max(2, Math.round(run / (half * 2.1)));
		let leaves = 0;
		for (let s = 0; s < run; s += knot * 0.5) {
			const off = Math.sin((s / step) * Math.PI) * half * 0.52;
			const [x, y] = side === "x" ? [s, L - mid + off] : [W - mid + off, s];
			spot(x, y, knot * 1.1, GREEN);
			if (s < leaves * step * 0.25) continue;
			leaves++;
			leaf(
				x,
				y,
				(side === "x" ? 0.8 : 2.2) + chance() - 0.5,
				half * 0.5,
				GREEN,
			);
		}
		along(side, mid, step, (x, y, k) => {
			const off = (k % 2 ? 1 : -1) * half * 0.3;
			const [a, b] = side === "x" ? [x, y + off] : [x + off, y];
			if (k % 2) flower(a, b, half * 0.62, 8, [CREAM, RED, GOLD, DARK]);
			else flower(a, b, half * 0.5, 8, [GOLD, ROSE, CREAM, RED]);
		});
	}
	flower(W - mid, L - mid, half * 0.92, 8, [CREAM, RED, GOLD, DARK]);

	/** How far it is from a place in the middle to where something else begins; or less than `enough`, if it is less. */
	const free = (x: number, y: number, enough: number) => {
		const far = Math.min(fw - x, fl - y, x + fw * 0.02, y + fw * 0.02);
		if (!medallion || far < enough) return far;
		const middlemost = (piece(x, y) - 1) * middle * 0.5;
		if (middlemost < enough) return middlemost;
		return Math.min(far, middlemost, (inCorner(x, y) - 1) * middle * 0.5);
	};
	const all: Circle[] = [];
	const room = (x: number, y: number, enough: number) => {
		let far = free(x, y, enough);
		for (const one of all) {
			if (far < enough) break;
			far = Math.min(
				far,
				Math.sqrt((one.x - x) ** 2 + (one.y - y) ** 2) - one.r,
			);
		}
		return far;
	};
	const size = Math.min(middle, 1.1);
	const [low, high] = [size * 0.045, size * 0.17];
	const round = () => chance() * Math.PI * 2;
	/** How often in a row there was no room for another. */
	let vain = 0;
	for (let turn = 0; turn < 7000 && vain < 700; turn++, vain++) {
		const last = all[Math.floor(chance() * all.length)];
		if (!last || chance() < 0.02) {
			const [x, y] = [chance() * fw, chance() * fl];
			const r = Math.min(high, room(x, y, low * 1.6));
			const spin = chance() < 0.5 ? 1 : -1;
			if (r <= low * 1.6) continue;
			all.push({ x, y, r, spin, from: round() });
			vain = 0;
			continue;
		}
		const way = round();
		for (let r = high; r > low; r *= 0.88) {
			const x = last.x + Math.cos(way) * (last.r + r);
			const y = last.y + Math.sin(way) * (last.r + r);
			if (room(x, y, r * 0.93) < r * 0.93) continue;
			// (A stem goes on from the one before, and winds the other way.)
			const spin = last.spin === 1 ? -1 : 1;
			all.push({ x, y, r, spin, from: way + Math.PI });
			vain = 0;
			break;
		}
	}
	for (const { x, y, r, spin, from } of all) {
		const turns = Math.PI * 2 * (r > high * 0.5 ? 1.35 : 0.85);
		let last = 0;
		for (let t = 0; t < 1; t += (knot * 0.6) / (turns * r)) {
			const far = r * 0.96 * (1 - 0.72 * t);
			const way = from + spin * t * turns;
			const [a, b] = [x + Math.cos(way) * far, y + Math.sin(way) * far];
			spot(a, b, knot * 0.95, GREEN);
			if ((t - last) * turns * far < r * 0.55) continue;
			last = t;
			leaf(a, b, way + spin, r * 0.3, chance() < 0.3 ? GOLD : GREEN);
		}
		flower(
			x,
			y,
			r * 0.42,
			r > high * 0.6 ? 7 : 5,
			chance() < 0.5 ? [CREAM, ROSE, GOLD, DARK] : [DARK, CREAM, GOLD, BLUE],
			from,
		);
	}
	if (!medallion) return plan;
	// The large piece has flowers of its own, as many as its lobes.
	const far = middle * 0.62 * 0.72;
	for (let k = 0; k < 8; k++) {
		const way = ((k + 0.5) / 8) * (Math.PI / 2);
		const [x, y] = [far * Math.cos(way), (far * Math.sin(way)) / 0.8];
		flower(x, y, middle * 0.05, 5, [CREAM, RED, GOLD, DARK]);
	}
	flower(0, 0, middle * 0.12, 8, [CREAM, GOLD, RED, DARK]);
	flower(fw * 0.94, fl * 0.95, middle * 0.12, 6, [CREAM, RED, GOLD, DARK]);
	return plan;
}

/** The colour of a place, about the middle of it all; `GROUND` beyond its edge. */
export function colourIn({ nx, nz, cell, cells }: Plan, x: number, z: number) {
	const [i, j] = [
		Math.floor(Math.abs(x) / cell[0]),
		Math.floor(Math.abs(z) / cell[1]),
	];
	return i < nx && j < nz ? cells[j * nx + i]! : GROUND;
}
