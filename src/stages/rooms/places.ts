/**
 * Where in a room one stands, whatever it is asked for as: at a table, in the middle, at a window and at the door. All of
 * these are seen from where all of the room is seen, and there is a way from each to each other one.
 */
import {
	boundsOf,
	inside,
	type P,
	type RoomPlan,
	toWalls,
	wallAt,
} from "../../algorithms/rooms";
import type { StagePlan, Way } from "../../play";
import { seenFrom, type View } from "../view";
import { waysOf } from "../ways";

/** The edge of the table is so far before those who stand at it, and its middle so far aside from the first of them. */
const TABLE = { before: 0.33, aside: 0.46 };
/** Metres from whoever is at the table to who is next to them; from there back to the middle of a stool; and from one in the middle to the other. */
const [BESIDE, BEHIND, PAIR] = [0.92, 0.35, 0.95] as const;
/** Metres from the middle of the switch into the room to who stands at it, and aside. */
const SWITCH = { ahead: 0.44, aside: 0.3, high: 1.1 };
/** Nobody looks out of a window that begins higher than this. */
const LOOKS = 1.45;
/** Metres to either side of whoever falls flat, and how long they are. */
const FALLEN = { wide: 0.45, long: 1.9 };

const gap = (a: P, b: P) => {
	const [x, z] = [b[0] - a[0], b[1] - a[1]];
	return Math.sqrt(x * x + z * z);
};
const add = (a: P, b: P, by = 1): P => [a[0] + b[0] * by, a[1] + b[1] * by];
const towards = (a: P, b: P): P => {
	const l = gap(a, b) || 1;
	return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
/** Metres from a place to the nearest of a straight line. */
function toLine([x, z]: P, [ax, az]: P, [bx, bz]: P) {
	const [ux, uz] = [bx - ax, bz - az];
	const t = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1);
	const on = Math.min(1, Math.max(0, t));
	return Math.hypot(x - ax - on * ux, z - az - on * uz);
}

type Stands = Pick<StagePlan["marks"][string], "at" | "spot">;
/** What one does not walk through: metres from a place to it. */
type Block = (at: P) => number;
const names = [
	"behind-table",
	"behind-table-beside",
	"floor-middle",
	"floor-middle-beside",
	"by-the-window",
	"inside-door",
] as const;
export type Name = (typeof names)[number];
export type Placed = {
	marks: Record<Name, Stands & { tight?: true; open?: true }>;
	table: { at: P; wide: number; deep: number; high: number };
	/** One sits there on the floor. */
	low: boolean;
	/** The middles of the stools, or of the cushions on the floor. */
	seats: readonly [P, P];
	switch: { at: P; high: number; yaw: number };
	ways: readonly Way[];
	/** Metres to the nearest of all that stands there. */
	free: (at: P) => number;
};

/** The leaves of the doors that stand open into the room, from their hinges to their other ends. */
export function leaves(plan: RoomPlan): (readonly [P, P])[] {
	return plan.walls.flatMap(({ openings, away }, i) => {
		const wall = wallAt(plan, i);
		return openings.flatMap(({ is, kind, at, wide, open = 0 }) => {
			if (is !== "door" || away || !open || kind === "none" || kind === "slide")
				return [];
			const two = kind === "double" || kind === "lattice";
			const long = two ? wide / 2 : wide;
			return (two ? [-1, 1] : [-1]).map((side) => {
				const hinge = at + (side * wide) / 2;
				return [
					wall.on(hinge),
					wall.on(
						hinge - side * long * Math.cos(1.5 * open),
						long * Math.sin(1.5 * open),
					),
				] as const;
			});
		});
	});
}
/** All that stands there without anybody having put it there. */
function builtIn(plan: RoomPlan): Block {
	const blocks: Block[] = [
		(at) => (inside(plan.outline, at) ? toWalls(plan.outline, at) : -1),
		...plan.pillars.map(
			({ at, wide }): Block =>
				(it) =>
					gap(it, at) - wide / 2,
		),
		...leaves(plan).map(
			([from, to]): Block =>
				(it) =>
					toLine(it, from, to),
		),
	];
	return fieldOf(plan, (at) => Math.min(...blocks.map((it) => it(at))));
}
/** The same, looked up between places close to one another: it is asked for again and again. */
function fieldOf({ outline }: RoomPlan, of: Block): Block {
	const cell = 0.1;
	const { left, right, back, front } = boundsOf(outline);
	const nx = Math.ceil((right - left) / cell) + 1;
	const nz = Math.ceil((front - back) / cell) + 1;
	const all = Float64Array.from({ length: nx * nz }, (_, i) =>
		of([left + (i % nx) * cell, back + Math.floor(i / nx) * cell]),
	);
	return ([x, z]) => {
		const [a, b] = [(x - left) / cell, (z - back) / cell];
		if (!(a >= 0 && b >= 0 && a < nx - 1 && b < nz - 1)) return -1;
		const [i, k] = [Math.floor(a), Math.floor(b)];
		const [u, v] = [a - i, b - k];
		const at = k * nx + i;
		return (
			(all[at]! * (1 - u) + all[at + 1]! * u) * (1 - v) +
			(all[at + nx]! * (1 - u) + all[at + nx + 1]! * u) * v
		);
	};
}

type Choice<T> = T & { bad: number };
const best = <T>(all: Choice<T>[], many: number) =>
	all.toSorted((a, b) => a.bad - b.bad).slice(0, many);
/** How strictly it is gone by what a room should be: a small one, or one of a strange shape, cannot have it all. */
type Strict = {
	shown: number;
	apart: number;
	free: number;
	/** How large the table is. */
	table: P;
	/** One may be behind a pillar. */
	behind?: true;
};
const levels: readonly Strict[] = [
	{ shown: 0.03, apart: 1.05, free: 0.34, table: [1.6, 0.8] },
	{ shown: 0.022, apart: 0.92, free: 0.3, table: [1.4, 0.7] },
	{ shown: 0.022, apart: 0.8, free: 0.28, table: [1.2, 0.6] },
	{ shown: 0.022, apart: 0.8, free: 0.28, table: [1.2, 0.6], behind: true },
];

/** Places on the walls for a switch, the nearest to a door first; whoever goes there stands a little aside from it, towards the door. */
function switches(plan: RoomPlan, shown: (at: P) => boolean, free: Block) {
	const doors = plan.walls.flatMap(({ openings, away }, i) =>
		away
			? []
			: openings
					.filter(({ is }) => is === "door")
					.map(({ at, wide }) => ({ wall: i, at, wide })),
	);
	const all: Choice<{ on: P; yaw: number; at: P; spot: P }>[] = [];
	const { left, right, back, front } = boundsOf(plan.outline);
	const middle: P = [(left + right) / 2, (back + front) / 2];
	plan.walls.forEach(({ openings, away, smooth }, i) => {
		if (away) return;
		const wall = wallAt(plan, i);
		const [ix, iz] = wall.inward;
		// (On a curve it may be where two pieces of the wall meet, but not in a corner.)
		const edge = smooth ? Math.min(0.14, wall.long / 2) : 0.14;
		for (let x = edge; x <= wall.long - edge; x += 0.08) {
			const on = wall.on(x);
			const past = openings.every(
				(it) =>
					Math.abs(x - it.at) > it.wide / 2 + 0.17 ||
					it.low > SWITCH.high + 0.25 ||
					it.low + it.high < SWITCH.high - 0.1,
			);
			if (!past) continue;
			if (plan.pillars.some((it) => gap(it.at, on) < it.wide / 2 + 0.15))
				continue;
			const far = Math.min(
				4,
				...doors.map((it) =>
					it.wall === i
						? Math.abs(x - it.at) - it.wide / 2
						: 0.6 + gap(on, wallAt(plan, it.wall).on(it.at)) - it.wide / 2,
				),
			);
			for (const aside of [-SWITCH.aside, SWITCH.aside]) {
				const at = wall.on(x + aside, SWITCH.ahead);
				if (!shown(at) || free(at) < 0.28) continue;
				const nearer = Math.min(
					...doors.map((it) =>
						gap(at, wallAt(plan, it.wall).on(it.at, SWITCH.ahead)),
					),
					4,
				);
				all.push({
					on,
					yaw: Math.atan2(-ix, -iz),
					at,
					spot: add(at, towards(at, middle), 0.57),
					// (At the back wall they would stand before whoever is at the window.)
					bad: far + nearer * 0.3 + Math.max(0, iz) * 0.25,
				});
			}
		}
	});
	// (Not all of them next to one another: where the first will not do, those will not either.)
	const found: typeof all = [];
	for (const it of all.toSorted((a, b) => a.bad - b.bad))
		if (found.length < 3 && found.every(({ at }) => gap(at, it.at) > 0.7))
			found.push(it);
	return found;
}
/** Where one stands to look out: the nearest to the middle of a window; or at a gate that is up, or before a wall, where there is none that one can look out of. */
function lookouts(plan: RoomPlan, shown: (at: P) => boolean, free: Block) {
	const { left, right } = boundsOf(plan.outline);
	return best(
		plan.walls.flatMap(({ openings, away }, i) => {
			if (away) return [];
			const wall = wallAt(plan, i);
			const own = openings.flatMap(({ is, at, low, open }) =>
				is === "window"
					? [{ x: at, more: low > LOOKS ? 4 : 0 }]
					: is === "gate" && open
						? [{ x: at, more: 3 }]
						: [],
			);
			const middles = own.length
				? own
				: Array.from({ length: Math.floor(wall.long / 0.4) }, (_, k) => ({
						x: (k + 0.5) * 0.4,
						more: 5,
					}));
			return middles.flatMap(({ x, more }) => {
				const all: Choice<Stands>[] = [];
				for (const far of [0.82, 0.95, 1.1, 1.3])
					for (const aside of [0, -0.15, 0.15, -0.35, 0.35]) {
						const at = wall.on(x + aside, far);
						if (!shown(at) || free(at) < 0.34) continue;
						const spot = wall.on(x + aside, far - 0.55);
						const off = Math.abs(at[0] - (left + right) / 2) / (right - left);
						all.push({ at, spot, bad: more + far + Math.abs(aside) - off });
					}
				return best(all, 1);
			});
		}),
		4,
	);
}

/** Two who stand side by side: where, and where in the picture. */
type Two = Choice<{ at: P; two: readonly [P, P]; seen: readonly number[] }>;
type Table = Two & { side: 1 | -1; top: P };
type Middle = Two & { open: boolean };
/** Whoever stands near to another in the picture is before them, or behind: how bad that is. */
const crowded = (one: readonly number[], other: readonly number[]) => {
	let sum = 0;
	for (const a of one)
		for (const b of other) sum += Math.max(0, 0.085 - Math.abs(a - b)) * 9;
	return sum;
};
const clear = (one: readonly P[], other: readonly P[], apart: number) =>
	one.every((a) => other.every((b) => gap(a, b) >= apart));

/** Wherever two have room at a table, and wherever two have room without one, and are seen. */
function pairs(plan: RoomPlan, view: View, strict: Strict, free: Block) {
	const shown = shownIn(plan, view, strict);
	const seen = seenFrom(view);
	const x = (at: P) => seen(at, 1.5).x;
	const { left, right, back, front } = boundsOf(plan.outline);
	const [cx, wide] = [(left + right) / 2, right - left];
	const [tables, middles]: [Table[], Middle[]] = [[], []];
	for (let z = back + 0.3; z < front - 0.2; z += 0.2)
		for (let at = left + 0.3; at < right - 0.2; at += 0.2) {
			const p: P = [at, z];
			if (!shown(p)) continue;
			for (const side of [1, -1] as const) {
				const two = [p, [at + side * BESIDE, z]] as const;
				if (!shown(two[1])) continue;
				const top: P = [
					at + side * TABLE.aside,
					z + TABLE.before + strict.table[1] / 2,
				];
				const room =
					two.every(
						(it) => free([it[0], it[1] - BEHIND]) > strict.free * 0.8,
					) &&
					UNDER.every(
						([a, b]) =>
							free([
								top[0] + a * strict.table[0],
								top[1] + b * strict.table[1],
							]) >
							strict.free * 0.6,
					) &&
					getAway(p, side, strict.table, free);
				if (room)
					tables.push({
						at: p,
						side,
						top,
						two,
						seen: two.map(x),
						bad:
							Math.abs(z - (back + (front - back) * 0.42)) * 0.5 +
							Math.max(0, wide * 0.17 - Math.abs(top[0] - cx)) * 0.8,
					});
			}
			const two = [p, [at + PAIR, z]] as const;
			if (!two.every((it) => shown(it) && free(it) > strict.free)) continue;
			const open = two.every((it) => hasRoom(it, [0, 1], free));
			middles.push({
				at: p,
				two,
				seen: two.map(x),
				open,
				bad:
					Math.abs(z - (back + (front - back) * 0.5)) * 0.4 + (open ? 0 : 0.4),
			});
		}
	return { tables, middles };
}
/** Whether both of those at a table get away from it: round its ends, or behind the stools. */
function getAway([x, z]: P, side: 1 | -1, [wide, deep]: P, free: Block) {
	const may = (all: readonly P[]) =>
		all.every(([a, b]) => free([x + a * side, z + b]) > 0.27);
	const [near, far] = [-1, 1].map(
		(i) => TABLE.aside + i * (wide / 2 + 0.28),
	) as [number, number];
	const ahead = TABLE.before + deep + 0.28;
	const by = (a: number): P[] => [
		[a, 0],
		[a, ahead / 2],
		[a, ahead],
	];
	return (
		may([[BESIDE / 2, 0]]) &&
		((may(by(near)) && may(by(far))) ||
			may([
				[near, -0.4],
				[0, -0.81],
				[BESIDE / 2, -0.81],
				[BESIDE, -0.81],
				[far, -0.4],
			]))
	);
}
/** Places all over a table, from its own middle, as parts of its size: so close that no pillar and no door stands between them. The corners first, where most fail. */
const UNDER = Array.from({ length: 45 }, (_, i): P => [
	((i % 9) - 4) / 8,
	(Math.floor(i / 9) - 2) / 4,
]).toSorted((a, b) => Math.hypot(...b) - Math.hypot(...a));
/** A pair at a table and one in the middle that go with one another, and with whoever else is there; the best first. */
function settled(
	{ tables, middles }: ReturnType<typeof pairs>,
	{ apart, table: size }: Strict,
	others: readonly P[],
	seen: readonly number[],
) {
	const left = <T extends Two>(all: readonly T[]) =>
		best(
			all
				.filter(({ two }) => clear(two, others, apart))
				.map((it) => ({ ...it, bad: it.bad + crowded(it.seen, seen) })),
			70,
		);
	const all: Choice<{ table: Table; middle: Middle }>[] = [];
	const free = left(middles);
	for (const table of left(tables))
		for (const middle of free) {
			if (!clear(table.two, middle.two, apart)) continue;
			// (What one of these two puts down lies before them, and not under the table.)
			const off = (it: P, least: number) =>
				toTable(it, table.top, size) >= least;
			if (
				!middle.two.every(
					(it) => off(it, 0.36) && off([it[0], it[1] + 0.6], 0.2),
				)
			)
				continue;
			const on = [...table.seen, ...middle.seen];
			const bad =
				table.bad +
				middle.bad +
				crowded(table.seen, middle.seen) * 1.5 +
				Math.abs(on.reduce((sum, it) => sum + it / 4, 0) - 0.5) * 2;
			all.push({ table, middle, bad });
		}
	// (What will not do hardly does a step further on either.)
	const found: typeof all = [];
	for (const it of all.toSorted((a, b) => a.bad - b.bad)) {
		const other = found.every(
			({ table, middle }) =>
				gap(table.at, it.table.at) + gap(middle.at, it.middle.at) > 0.7,
		);
		if (other) found.push(it);
		if (found.length === 6) break;
	}
	return found;
}
const toTable = ([x, z]: P, [tx, tz]: P, [wide, deep]: P) =>
	gap(
		[0, 0],
		[
			Math.max(0, Math.abs(x - tx) - wide / 2),
			Math.max(0, Math.abs(z - tz) - deep / 2),
		],
	);
/** Whether somebody who stands there has room to fall flat that way. */
const hasRoom = (at: P, way: P, free: Block) =>
	[0.3, 0.6, 0.9, 1.2, 1.5, 1.8].every(
		(far) => free(add(at, way, far)) > FALLEN.wide * 0.6,
	);
/** Whether all of whoever stands there is in the picture, and not behind a pillar. */
function shownIn({ pillars }: RoomPlan, view: View, strict: Strict) {
	const seen = seenFrom(view);
	const eye: P = [view.eye[0], view.eye[2]];
	return (at: P) =>
		[0, 1.8].every((up) => {
			const { x, y, far } = seen(at, up);
			return (
				far > 0 &&
				Math.min(x, 1 - x) > strict.shown &&
				Math.min(y, 1 - y) > strict.shown + 0.002
			);
		}) &&
		(strict.behind ||
			pillars.every((it) => toLine(it.at, eye, at) > it.wide / 2 + 0.12));
}

/** Where there is a way from each to each other at all, it is mostly found within so many; the other rooms go by what is less strict. */
const TRIES = 12;
/** `view`: from where all of the room is seen; `low`: one sits at the table on the floor. Nothing, if there is no room for all of it. */
export function placesIn(
	plan: RoomPlan,
	view: View,
	low: boolean,
): Placed | undefined {
	const built = builtIn(plan);
	const seen = seenFrom(view);
	levels: for (const strict of levels) {
		let tries = 0;
		const shown = shownIn(plan, view, strict);
		const all = pairs(plan, view, strict, built);
		for (const door of switches(plan, shown, built))
			for (const window of lookouts(plan, shown, built)) {
				if (gap(door.at, window.at) < strict.apart) continue;
				const others = [door.at, window.at];
				for (const { table, middle } of settled(
					all,
					strict,
					others,
					others.map((it) => seen(it, 1.5).x),
				)) {
					const { top } = table;
					const seats = table.two.map(([x, z]): P => [
						x,
						z - (low ? 0 : BEHIND),
					]) as unknown as readonly [P, P];
					const free: Block = (at) => {
						const other = Math.min(built(at), toTable(at, top, strict.table));
						return low
							? other
							: Math.min(
									other,
									gap(at, seats[0]) - 0.17,
									gap(at, seats[1]) - 0.17,
								);
					};
					const marks = marksOf({ door, window, table, middle }, free);
					if (tries++ === TRIES) continue levels;
					const ways = waysOf(marks, plan.outline, free, { bows: true });
					if (!ways) continue;
					return {
						marks,
						table: {
							at: top,
							wide: strict.table[0],
							deep: strict.table[1],
							high: low ? 0.34 : 0.72,
						},
						low,
						seats,
						switch: { at: door.on, high: SWITCH.high, yaw: door.yaw },
						ways,
						free,
					};
				}
			}
	}
	return undefined;
}

function marksOf(
	{
		door,
		window,
		table,
		middle,
	}: {
		door: Stands;
		window: Stands;
		table: Table;
		middle: Middle;
	},
	free: Block,
): Placed["marks"] {
	const own: Record<Name, Stands> = {
		"behind-table": { at: table.two[0]!, spot: add(table.at, [0, 0.57]) },
		"behind-table-beside": {
			at: table.two[1]!,
			spot: add(table.two[1]!, [table.side * -0.24, 0.55]),
		},
		"floor-middle": { at: middle.two[0]!, spot: add(middle.two[0]!, [0, 0.6]) },
		"floor-middle-beside": {
			at: middle.two[1]!,
			spot: add(middle.two[1]!, [0, 0.6]),
		},
		"by-the-window": { at: window.at, spot: window.spot },
		"inside-door": { at: door.at, spot: door.spot },
	};
	return Object.fromEntries(
		names.map((name) => {
			const { at, spot } = own[name];
			const way = towards(at, spot);
			const seated = name.startsWith("behind-table");
			return [
				name,
				{
					at: at.map(round) as unknown as P,
					spot: spot.map(round) as unknown as P,
					...((seated || !hasRoom(at, [-way[0], -way[1]], free)) && {
						tight: true as const,
					}),
					...(!seated && hasRoom(at, way, free) && { open: true as const }),
				},
			];
		}),
	) as Placed["marks"];
}
const round = (v: number) => Math.round(v * 1000) / 1000;
