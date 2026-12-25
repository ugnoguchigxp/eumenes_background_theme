/** What is carried round a thing or up it: sections as rows of places, and outlines as seen from above. */
import { counted, listed, placed, positive, within } from "../limits";
import { add, sub, unit, type V } from "../vector";
import { fit, line } from "./lines";

/** A place of a section, how far out and how high, and the way the surface looks there: to the right of the way it goes. */
export type Row = readonly [
	out: number,
	up: number,
	lookOut: number,
	lookUp: number,
];
/** A place in a plane. */
export type Flat = readonly [number, number];

/** The most places in one section. */
const MANY = 1000;

function checked(points: readonly (readonly number[])[]) {
	listed("places of a section", points, 2, MANY);
	for (const [i, point] of points.entries())
		for (const v of point) placed(`place ${i} of a section`, v);
}
const row = (at: V, way: V): Row => [at[0], at[1], way[1], -way[0]];

/**
 * A section that is straight from place to place: how far out, how high and, if it is not to be sharp, how round that
 * corner is, in metres. A sharp corner has two rows.
 */
export function rounds(
	points: readonly (readonly [out: number, up: number, round?: number])[],
	corner = 3,
): Row[] {
	checked(points.map(([out, up, round = 0]) => [out, up, round]));
	counted("steps round a corner", corner, 1, MANY);
	const places = points.map(([out, up]): V => [out, up, 0]);
	const last = points.length - 1;
	return places.flatMap((p, i) => {
		const own = points[i]![2] ?? 0;
		const [before, after] = [places[i - 1], places[i + 1]];
		const a = unit(before ? sub(p, before) : sub(after!, p));
		const b = unit(after ? sub(after, p) : sub(p, before!));
		const turn = Math.atan2(
			a[0] * b[1] - a[1] * b[0],
			a[0] * b[0] + a[1] * b[1],
		);
		if (Math.abs(turn) < 1e-4) return [row(p, a)];
		if (!(own > 0) || !before || !after) return [row(p, a), row(p, b)];
		/** How much of the way to the next place it may take: that may be round as well. */
		const room = (to: V, j: number) => {
			const [x, y] = sub(to, p);
			const shared = j > 0 && j < last && (points[j]![2] ?? 0) > 0;
			return Math.hypot(x, y) * (shared ? 0.5 : 0.999);
		};
		const half = Math.tan(Math.abs(turn) / 2);
		const reach = Math.min(own * half, room(before, i - 1), room(after, i + 1));
		const r = (reach / half) * Math.sign(turn);
		const start = add(p, a, -reach);
		const middle = add(start, [-a[1], a[0], 0], r);
		return Array.from({ length: corner + 1 }, (_, k) => {
			const [c, s] = [
				Math.cos((turn * k) / corner),
				Math.sin((turn * k) / corner),
			];
			const way: V = [a[0] * c - a[1] * s, a[0] * s + a[1] * c, 0];
			return row(add(middle, [-way[1], way[0], 0], -r), way);
		});
	});
}

/** A section that is a smooth line through the places, in `count` + 1 rows: close together where it bends, none lower than the lowest place. */
export function curve(
	points: readonly Flat[],
	count: number,
	even = 0.12,
): Row[] {
	checked(points);
	const way = line(points.map(([out, up]): V => [out, up, 0]));
	const low = Math.min(...points.map(([, up]) => up));
	const near = Math.min(...points.map(([out]) => out));
	return fit(way, count, even).map((t) => {
		const [out, up] = way(t);
		const ahead = unit(sub(way(t + 2e-3), way(t - 2e-3)));
		return row([Math.max(near, out), Math.max(low, up), 0], ahead);
	});
}

/**
 * A wall as `thick` as that, given by the line up its middle: up its outside, over an edge that is half round, and down
 * again inside.
 */
export function walled(
	middle: readonly Row[],
	thick: number,
	corner = 4,
): Row[] {
	listed("rows of a section", middle, 2, MANY);
	positive("how thick a wall is", thick);
	counted("steps over an edge", corner, 2, MANY);
	const off = ([out, up]: Row, x: number, y: number): Row => [
		// (What is in the middle stays there: or there would be a pinhole.)
		out && Math.max(0, out + (x * thick) / 2),
		up + (y * thick) / 2,
		x,
		y,
	];
	const end = middle.at(-1)!;
	return [
		...middle.map((own) => off(own, own[2], own[3])),
		...Array.from({ length: corner - 1 }, (_, k) => {
			const turn = ((k + 1) / corner) * Math.PI;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			return off(end, end[2] * c - end[3] * s, end[3] * c + end[2] * s);
		}),
		...middle.toReversed().map((own) => off(own, -own[2], -own[3])),
	];
}

/** An outline as seen from above, drawn in by so many metres: its places as [x, z], and the way each looks. */
export type Outline = (inward: number) => { at: Flat; look: Flat }[];

/** A rectangle `wide` along x and `deep` along z, whose corners are round; `corner`: steps to each. */
export function cornered(
	wide: number,
	deep: number,
	round: number,
	corner = 4,
): Outline {
	positive("an outline's width", wide);
	positive("an outline's depth", deep);
	within("how round its corners are", round, 0, Math.min(wide, deep) / 2);
	counted("steps round a corner", corner, 1, MANY);
	const [x, z] = [wide / 2 - round, deep / 2 - round];
	return (inward) => {
		// (Drawn in by more than its corners are round, they stay as good as sharp, and move in themselves.)
		const own = Math.max(round - inward, 1e-5);
		const over = Math.min(0, round - inward);
		return [
			[1, 1],
			[-1, 1],
			[-1, -1],
			[1, -1],
		].flatMap(([sx, sz], quarter) =>
			Array.from({ length: corner + 1 }, (_, k) => {
				const turn = ((quarter + k / corner) * Math.PI) / 2;
				const look = [Math.cos(turn), Math.sin(turn)] as const;
				return {
					at: [
						sx! * Math.max(0, x + over) + own * look[0],
						sz! * Math.max(0, z + over) + own * look[1],
					] as const,
					look,
				};
			}),
		);
	};
}

/**
 * Any outline by its places, one after another round it. Where it turns by less than `soft` degrees it looks round, and
 * elsewhere it has an edge. It can be drawn in by as much as its sides are long, about.
 */
export function sided(places: readonly Flat[], soft = 35): Outline {
	listed("places of an outline", places, 3, MANY);
	for (const [i, place] of places.entries())
		for (const v of place) placed(`place ${i} of an outline`, v);
	const next = (i: number) => places[(i + 1) % places.length]!;
	const area = places.reduce(
		(sum, [a, b], i) => sum + a * next(i)[1] - next(i)[0] * b,
		0,
	);
	const looks = places.map(([a, b], i): Flat => {
		const [c, d] = next(i);
		const long = Math.hypot(c - a, d - b) * Math.sign(area);
		if (!long) throw new RangeError(`places ${i} and the next are one`);
		return [(d - b) / long, (a - c) / long];
	});
	const least = Math.cos((soft * Math.PI) / 180);
	return (inward) =>
		places.flatMap(([x, z], i) => {
			const own = looks[i]!;
			const last = looks[(i + looks.length - 1) % looks.length]!;
			const both = [own[0] + last[0], own[1] + last[1]] as const;
			const same = own[0] * last[0] + own[1] * last[1];
			// (Each side stays as far from where it was, whatever the corner between them is.)
			const by = inward / Math.max(0.2, 1 + same);
			const at = [x - both[0] * by, z - both[1] * by] as const;
			const long = Math.hypot(...both);
			return same > least
				? [{ at, look: [both[0] / long, both[1] / long] as const }]
				: [
						{ at, look: last },
						{ at, look: own },
					];
		});
}

/** A circle, or one drawn out: `wide` along x and `deep` along z. */
export function oval(wide: number, deep: number, sides = 40): Outline {
	positive("an outline's width", wide);
	positive("an outline's depth", deep);
	counted("sides", sides, 3, MANY);
	return (inward) =>
		Array.from({ length: sides }, (_, k) => {
			const turn = (k / sides) * Math.PI * 2;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const long = Math.hypot(deep * c, wide * s);
			const look = [(deep * c) / long, (wide * s) / long] as const;
			return {
				at: [
					(wide / 2) * c - look[0] * inward,
					(deep / 2) * s - look[1] * inward,
				] as const,
				look,
			};
		});
}
