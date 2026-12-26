/** The wall at an end of a vehicle, as its section cuts it, with the ways through it and what one sees past those. */
import type { Pieces } from "../rooms/pieces";
import type { V } from "../vector";
import { type Corner, facing, holed, type On } from "./faces";
import type { End, Hanging, Section, WayIn } from "./kinds";
import { cornersOf, cutAt } from "./section";

/** Metres from one corner of it to the next, for shade to lie in it. */
const CELL = 0.4;
/** How thick it is, and how much wider and higher it is past it. */
const [THICK, MORE] = [0.06, 0.12] as const;
/** How far one sees past it. */
const DEEP = 1.1;
/** Folds to a metre of a curtain that is drawn, and how deep they are. */
const [FOLDS, FOLD] = [9, 0.03] as const;

/** `way`: 1, if it looks towards whoever looks in. */
export function endOf<S extends string>(
	out: Pieces<S>,
	whole: Section<S>,
	{ stuff, high, ways, filled }: End<S>,
	z: number,
	way: 1 | -1,
	floor: S,
) {
	const section = ways.length ? cutAt(whole, high) : whole;
	/** A place on it, so far behind it. */
	const as =
		(look: V = [0, 0, way], back = 0) =>
		([x, y]: On): Corner => ({
			at: [x, y, z - way * back],
			look,
			lies: [x, y, back],
		});
	const wall = facing();
	const doors = ways
		.map(({ at, wide }) => [at - wide / 2, at + wide / 2] as const)
		.toSorted((a, b) => a[0] - b[0]);
	const all = cornersOf(section);
	/** Where its outline comes in over the side of a door it has a corner more: a field ends there. */
	for (const edge of new Set(doors.flat().map(Math.abs))) {
		const i = all.findIndex(([x], k) => k && all[k - 1]![0] > edge && x < edge);
		if (i < 0) continue;
		const [[x0, y0], [x1, y1]] = [all[i - 1]!, all[i]!];
		all.splice(i, 0, [edge, y0 + ((y1 - y0) * (x0 - edge)) / (x0 - x1)]);
	}
	for (let i = 1; i < all.length; i++) {
		const [[x0, y0], [x1, y1]] = [all[i - 1]!, all[i]!];
		if (y1 - y0 < 1e-6) continue;
		/** Its fields between the doors, and those over them. */
		const stops = [undefined, ...doors.flat(), undefined];
		for (let k = 1; k < stops.length; k++) {
			if (!(k % 2) && y1 <= high + 1e-6) continue;
			const within = (at: number, x: number) => Math.min(x, Math.max(-x, at));
			const from = (x: number) => within(stops[k - 1] ?? -x, x);
			const to = (x: number) => within(stops[k] ?? x, x);
			if (Math.max(to(x0) - from(x0), to(x1) - from(x1)) < 1e-6) continue;
			const many = Math.max(1, Math.round((to(x0) - from(x0)) / CELL));
			for (let n = 0; n < many; n++) {
				const at = (t: number, x: number) => from(x) + (to(x) - from(x)) * t;
				const [s, t] = [n / many, (n + 1) / many];
				wall.pierced(
					[
						[
							[at(s, x0), y0],
							[at(t, x0), y0],
							[at(t, x1), y1],
							[at(s, x1), y1],
						],
					],
					as(),
				);
			}
		}
	}
	out.add("end", "wall", stuff, wall.mesh());
	for (const own of ways) {
		if (way > 0) reveal(out, own, high, stuff, filled, floor, as);
		else closed(out, own, high, stuff, as);
		if (own.is === "slide") slide(out, own, high, filled, as);
		if (own.is === "curtain") curtain(out, own, high, filled, z, way);
	}
}
type As = (look?: V, back?: number) => (on: On) => Corner;

/** Metres that what fills a way is wider and higher than that all round, behind the wall: one looks past its edge aslant. */
const BEHIND = 0.4;
/** What fills a way at the end that one looks in through: whatever had a depth there would stand before one's eyes. */
function closed<S extends string>(
	out: Pieces<S>,
	{ at, wide }: WayIn,
	high: number,
	stuff: S,
	as: As,
) {
	const past = facing();
	const [a, b] = [at - wide / 2 - BEHIND, at + wide / 2 + BEHIND];
	past.four([
		as(undefined, THICK)([a, -BEHIND]),
		as(undefined, THICK)([b, -BEHIND]),
		as(undefined, THICK)([b, high + BEHIND]),
		as(undefined, THICK)([a, high + BEHIND]),
	]);
	out.add("past", "wall", stuff, past.mesh());
}

/** The sides of a way through, and the end of what is behind it. */
function reveal<S extends string>(
	out: Pieces<S>,
	{ at, wide }: WayIn,
	high: number,
	stuff: S,
	trim: S,
	floor: S,
	as: As,
) {
	const [a, b] = [at - wide / 2, at + wide / 2];
	const tube = (
		x0: number,
		x1: number,
		top: number,
		from: number,
		to: number,
	) => {
		const [sides, foot] = [facing(), facing()];
		for (const [x, look] of [
			[x0, 1],
			[x1, -1],
		] as const)
			sides.four([
				as([look, 0, 0], from)([x, 0]),
				as([look, 0, 0], to)([x, 0]),
				as([look, 0, 0], to)([x, top]),
				as([look, 0, 0], from)([x, top]),
			]);
		sides.four([
			as([0, -1, 0], from)([x0, top]),
			as([0, -1, 0], to)([x0, top]),
			as([0, -1, 0], to)([x1, top]),
			as([0, -1, 0], from)([x1, top]),
		]);
		foot.four([
			as([0, 1, 0], from)([x0, 0]),
			as([0, 1, 0], to)([x0, 0]),
			as([0, 1, 0], to)([x1, 0]),
			as([0, 1, 0], from)([x1, 0]),
		]);
		return { sides, foot };
	};
	const near = tube(a, b, high, 0, THICK);
	out.add("way-sides", "wall", trim, near.sides.mesh());
	out.add("way-foot", "wall", floor, near.foot.mesh());
	const past = tube(a - MORE, b + MORE, high + MORE, THICK, THICK + DEEP);
	past.sides.four([
		as(undefined, THICK + DEEP)([a - MORE, 0]),
		as(undefined, THICK + DEEP)([b + MORE, 0]),
		as(undefined, THICK + DEEP)([b + MORE, high + MORE]),
		as(undefined, THICK + DEEP)([a - MORE, high + MORE]),
	]);
	out.add("past", "wall", stuff, past.sides.mesh());
	out.add("past-floor", "wall", floor, past.foot.mesh());
}

/** A door with a window in it that slides aside. */
function slide<S extends string>(
	out: Pieces<S>,
	{ at, wide, open }: WayIn,
	high: number,
	stuff: S,
	as: As,
) {
	const middle = at + open * wide * 0.96;
	const [leaf, pane] = [facing(), facing()];
	const [front, back] = [0.012, 0.045];
	const [a, b] = [middle - wide / 2, middle + wide / 2];
	const ring: On[] = [
		[a, 0.004],
		[b, 0.004],
		[b, high],
		[a, high],
	];
	const hole = holed([middle, high * 0.63], wide - 0.26, high * 0.46, 0.05);
	leaf.pierced([ring, hole.map(({ on }) => on)], as(undefined, front));
	leaf.between(
		hole.map(({ on, out: [x, y] }) => as([-x, -y, 0], front)(on)),
		hole.map(({ on, out: [x, y] }) => as([-x, -y, 0], back)(on)),
	);
	leaf.four([
		as([-1, 0, 0], front)([a, 0.004]),
		as([-1, 0, 0], back)([a, 0.004]),
		as([-1, 0, 0], back)([a, high]),
		as([-1, 0, 0], front)([a, high]),
	]);
	out.add("way-door", "wall", stuff, leaf.mesh());
	pane.pierced([hole.map(({ on }) => on)], as(undefined, (front + back) / 2));
	out.add("way-pane", "clear", "pane" as S, pane.mesh());
}

/** The end of what hangs from the ceiling, as one sees it who looks in past the wall there. */
export function capOf<S extends string>(
	out: Pieces<S>,
	hanging: Hanging<S>,
	z: number,
) {
	const half = cornersOf(hanging);
	const ring: On[] = [
		...half,
		...half
			.slice(1)
			.toReversed()
			.map(([x, y]): On => [-x, y]),
	];
	const cap = facing();
	cap.pierced([ring], ([x, y]) => ({
		at: [x, y, z],
		look: [0, 0, 1],
		lies: [x, y, 0],
	}));
	out.add("hanging-end", "wall", hanging.bands[1]!.stuff, cap.mesh());
}

/** A curtain that hangs in folds: they are closer together, and deeper, the further it is drawn aside. */
function curtain<S extends string>(
	out: Pieces<S>,
	{ at, wide, open }: WayIn,
	high: number,
	stuff: S,
	z: number,
	way: 1 | -1,
) {
	const covers = wide * (1 - open * 0.82);
	const many = Math.max(3, Math.round(wide * FOLDS));
	const steps = many * 6;
	// (Of one that hangs before whoever looks in no fold is so steep that its side would be seen from there.)
	const deep = Math.min(
		FOLD * (1 + open * 0.6),
		way > 0 ? Infinity : (covers * 0.5) / (many * Math.PI),
	);
	const cloth = facing();
	const row = (y: number): Corner[] =>
		Array.from({ length: steps + 1 }, (_, i) => {
			const t = i / steps;
			const turn = t * many * Math.PI * 2;
			const x = at - wide / 2 + t * covers;
			const slope = (Math.cos(turn) * deep * many * Math.PI * 2) / covers / 2;
			const by = 1 / Math.hypot(slope, 1);
			return {
				at: [x, y, z - way * (0.032 - (Math.sin(turn) * deep) / 2)],
				look: [-slope * by, 0, way * by],
				lies: [t * wide * 1.6, y, 0],
			};
		});
	const [low, top] = [row(0.03), row(high)];
	for (let i = 0; i < steps; i++)
		cloth.four([low[i]!, low[i + 1]!, top[i + 1]!, top[i]!]);
	out.add("curtain", "wall", stuff, cloth.mesh());
}
