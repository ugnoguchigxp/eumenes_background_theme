/**
 * What windows and doors are put together from: frames that go round an opening whatever it ends in, bars across it, and
 * the patterns of a lattice. As seen from in the room, x to the right and y up, the middle of the opening at x = 0.
 */
import {
	edges,
	framed,
	type Head,
	outlineOf,
	type P,
	type Shaped,
} from "../../algorithms/rooms";
import type { Mesh } from "../../algorithms/mesh";
import { block, plate, type Solid } from "../../algorithms/solid";
import type { StuffName } from "../../parts/household/kinds";
import type { Choice } from "../../algorithms/values";

/** What frames and leaves are of, each with what stands upright in them. */
export const joinery = {
	"white-paint": "white-paint",
	oak: "oak-up",
	walnut: "walnut-up",
	cedar: "cedar-up",
	"black-steel": "black-steel",
	lacquer: "lacquer",
	vermilion: "vermilion",
	"paint-green": "paint-green",
	"paint-blue": "paint-blue",
	iron: "iron",
	"grey-body": "grey-body",
} as const satisfies Partial<Record<StuffName, StuffName>>;
export type Joined = keyof typeof joinery;
export const joined = Object.keys(joinery) as [Joined, ...Joined[]];

export const headValue = {
	means:
		"what it ends in above: flat, arch, pointed, round (a whole circle, or one that is cut off by the floor or the sill) or horseshoe",
	usual: "flat",
	of: ["flat", "arch", "round", "pointed", "horseshoe"],
} as const satisfies Choice;

/** The opening that it fills, its foot at 0. What is asked to be round is as wide as it is high at the least. */
export const filling = (head: Head, wide: number, high: number): Shaped => ({
	at: 0,
	wide: head === "round" ? Math.max(wide, high) : wide,
	high,
	low: 0,
	head,
});
/** The same as if it stood on nothing, for a frame to go round below as well. */
const aloft = (o: Shaped): Shaped => ({ ...o, low: 1 });
const down = (outline: readonly P[]) => outline.map(([x, y]): P => [x, y - 1]);
/** Its outline `less` metres within it, below too. */
export const around = (o: Shaped, less: number) =>
	down(outlineOf(aloft(o), less));
/** How high and how wide it is open `less` metres within it, below too. */
export function openIn(o: Shaped, less: number) {
	const own = edges(aloft(o), less);
	return {
		low: (x: number) => own.low(x) - 1,
		high: (x: number) => own.high(x) - 1,
		across: (y: number) => own.across(y + 1),
		springs: own.springs - 1,
	};
}
export type Open = ReturnType<typeof openIn>;

/** A frame all round it, so wide, from `back` to `front`. */
export const frameOf = (o: Shaped, from: number, wide: number, z: P): Mesh => {
	const { extra: _, ...shape } = framed(
		around(o, from),
		around(o, from + wide),
		z,
	);
	return { ...shape, extra: {} };
};

/** Two boxes: what stands upright, and what lies. */
export type Boxes = { up: Solid; level: Solid };
/** A bar, if there is anything of it: `at` its middle line, from one end to the other. */
export function upright(
	{ up }: Boxes,
	x: number,
	[low, high]: P,
	wide: number,
	[back, front]: P,
) {
	if (high - low > wide)
		block(up, [x - wide / 2, low, back], [x + wide / 2, high, front], 0.0015);
}
export function across(
	{ level }: Boxes,
	y: number,
	[left, right]: P,
	wide: number,
	[back, front]: P,
) {
	if (right - left > wide)
		block(
			level,
			[left, y - wide / 2, back + 0.001],
			[right, y + wide / 2, front - 0.001],
			0.0015,
		);
}
/** Bars that part what is open into so many panes across and up. */
export function barred(
	out: Boxes,
	open: Open,
	[left, right]: P,
	[many, high]: P,
	wide: number,
	z: P,
) {
	const middle = (left + right) / 2;
	for (let i = 1; i < many; i++) {
		const x = left + ((right - left) * i) / many;
		const [a, b] = [x - wide / 2, x + wide / 2];
		const ends: P = [
			Math.max(open.low(a), open.low(b)),
			Math.min(open.high(a), open.high(b)),
		];
		upright(out, x, ends, wide, z);
	}
	const [y0, y1] = [open.low(middle), open.high(middle)];
	for (let i = 1; i < high; i++) {
		const y = y0 + ((y1 - y0) * i) / high;
		const [a, b] = open.across(y);
		across(out, y, [Math.max(a, left), Math.min(b, right)], wide, z);
	}
}

/** A lattice of frames one within the other, held apart by short bars: as in the windows of a Chinese house. */
export function stepped(
	out: Boxes,
	open: Open,
	[left, right]: P,
	[low, high]: P,
	z: P,
) {
	const wide = 0.016;
	const [w, h] = [right - left, high - low];
	const gap = Math.max(0.07, Math.min(w, h) / 6.5);
	const [mx, my] = [(left + right) / 2, (low + high) / 2];
	const stand = (x: number, from: number, to: number) => {
		const [a, b] = [x - wide / 2, x + wide / 2];
		const ends: P = [
			Math.max(from, open.low(a), open.low(b)),
			Math.min(to, open.high(a), open.high(b)),
		];
		upright(out, x, ends, wide, z);
	};
	const lie = (y: number, from: number, to: number) => {
		const [a, b] = open.across(y);
		across(out, y, [Math.max(from, a), Math.min(to, b)], wide, z);
	};
	for (let k = 0; ; k++) {
		const [dx, dy] = [w / 2 - gap * k, h / 2 - gap * k];
		if (Math.min(dx, dy) < gap * 0.45) break;
		if (k) {
			for (const s of [-1, 1]) {
				stand(mx + s * dx, my - dy, my + dy);
				lie(my + s * dy, mx - dx, mx + dx);
			}
		}
		// What holds the next one: in the middle of its sides, or at thirds of them.
		const [nx, ny] = [dx - gap, dy - gap];
		if (Math.min(nx, ny) < gap * 0.45) {
			for (const s of [-1, 1]) {
				if (dx > dy) lie(my, mx - dx, mx + dx);
				else stand(mx + (s * dx) / 3, my - dy, my + dy);
			}
			break;
		}
		const turn = k % 2;
		for (const s of [-1, 1])
			for (const t of turn ? [0] : [-0.42, 0.42]) {
				const [x, y] = [mx + t * nx * 1.6, my + t * ny * 1.6];
				stand(x, my + (s > 0 ? ny : -dy), my + (s > 0 ? dy : -ny));
				lie(y, mx + (s > 0 ? nx : -dx), mx + (s > 0 ? dx : -nx));
			}
	}
}

/** A screen of thin bars that cross four ways, so that stars of eight points stand between them. */
export function starred(
	out: Solid,
	open: Open,
	[left, right]: P,
	[low, high]: P,
	[back, front]: P,
) {
	const wide = 0.011;
	const [w, h] = [right - left, high - low];
	const cell = w / Math.max(2, Math.round(w / 0.15));
	const inside = ([x, y]: P) =>
		x > left &&
		x < right &&
		y > Math.max(low, open.low(x)) &&
		y < Math.min(high, open.high(x));
	/** What of a line lies in the opening, as one strip for each run of it. */
	const strip = (from: P, way: P, long: number, nth: number) => {
		const at = (t: number): P => [from[0] + way[0] * t, from[1] + way[1] * t];
		const step = 0.02;
		let start: number | undefined;
		const lay = (a: number, b: number) => {
			if (b - a < 0.02) return;
			const off: P = [(-way[1] * wide) / 2, (way[0] * wide) / 2];
			const [p, q] = [at(a), at(b)];
			// (Those that go one way lie a hair before those that go another.)
			plate(
				out,
				[
					[p[0] - off[0], p[1] - off[1]],
					[q[0] - off[0], q[1] - off[1]],
					[q[0] + off[0], q[1] + off[1]],
					[p[0] + off[0], p[1] + off[1]],
				],
				"z",
				[back + nth * 0.0004, front - nth * 0.0004],
			);
		};
		for (let t = 0; t <= long + step; t += step) {
			const is = t <= long && inside(at(t));
			if (is) start ??= t;
			else if (start !== undefined) {
				lay(start - step / 2, t - step / 2);
				start = undefined;
			}
		}
	};
	for (let x = left + cell / 2; x < right; x += cell)
		strip([x, low], [0, 1], h, 0);
	for (let y = low + cell / 2; y < high; y += cell)
		strip([left, y], [1, 0], w, 1);
	const d = Math.SQRT1_2;
	const reach = (w + h) / d;
	for (let s = -h; s < w; s += cell) {
		strip([left + s, low], [d, d], reach, 2);
		strip([left + s + h, low], [-d, d], reach, 3);
	}
}

/** The part of an outline over a level line. */
export const overOf = (outline: readonly P[], at: number): P[] =>
	sideOf(
		outline.map(([x, y]) => [y, x]),
		at,
		1,
	).map(([y, x]) => [x, y]);
/** The part of an outline on one side of an upright line. */
export function sideOf(outline: readonly P[], at: number, side: 1 | -1): P[] {
	return outline.flatMap((a, i): P[] => {
		const b = outline[(i + 1) % outline.length]!;
		const [s, t] = [(a[0] - at) * side, (b[0] - at) * side];
		const between: P = [at, a[1] + ((b[1] - a[1]) * s) / (s - t)];
		if (s >= 0) return t >= 0 || s === 0 ? [a] : [a, between];
		return t > 0 ? [between] : [];
	});
}
