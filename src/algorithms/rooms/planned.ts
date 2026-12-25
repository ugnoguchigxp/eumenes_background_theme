/** From a few values to a plan: which wall has which windows and doors, and where pillars stand and lamps hang. */
import { ceilingOf } from "./ceiling";
import { beforeGates, crossedGates, gateIn } from "./gates";
import { counted, seeded, within as inRange } from "../limits";
import { randomOf } from "../random";
import {
	type Asked,
	type Ceiling,
	lampKinds,
	type Opening,
	type P,
	ranges,
	type RoomPlan,
} from "./kinds";
import {
	boundsOf,
	gap,
	inside,
	isAway,
	outlineOf,
	rounded,
	toWalls,
	type WallAt,
	wallAt,
	within,
} from "./outline";

/** So far from a corner, and from one another, are openings: what is round them has to have room. */
const EDGE = 0.2;
const APART = 0.28;
/** Metres that are left between an opening and the ceiling. */
const OVER = 0.16;
/** One walks through a round opening as through any other: so wide it is at the least, and as high as a low door. */
const ROUND = { wide: 1.92, high: 0.94 };
/** How thick walls are. */
const THICK = 0.16;
/** So high is a room at the very most. */
const HIGHEST = 6.4;
/** So high over the floor lamps hang, or higher; one walks under them; and no cord is longer. */
const HANGS = 2.75;
const WALK = 1.95;
const LONGEST = 2.4;
/** Those of a tall hall hang higher, out of the way of all that goes on in it. */
const HIGHER = 4;
/** What asks for whole numbers. */
const many = ["windows", "doors", "gates", "pillars", "lamps"] as const;
/** No window is lower or narrower than this, whatever room there is for it, and no gate narrower than that. */
const LEAST = 0.4;
const NARROW = 1.8;
/** Nor is a gate any lower. */
const LOWEST = 1.8;

type Wanted<S extends string> = Omit<Opening<S>, "at">;

/** What the windows and the doors are like at that height of the room: they come down and get lower, for it to be there. */
function wantedOf<S extends string>(asked: Asked<S>) {
	const { high, head, doorHead, windowWide } = asked;
	const doorWide =
		doorHead === "round"
			? Math.max(ROUND.wide, asked.doorWide)
			: asked.doorWide;
	const most = high - OVER;
	const low = Math.min(asked.windowLow, most - LEAST);
	const tall = Math.max(LEAST, Math.min(asked.windowHigh, most - low));
	// (A round window is as high as it is wide.)
	const round = Math.max(LEAST, Math.min(windowWide, most - low));
	const window: Wanted<S> = {
		is: "window",
		kind: asked.window,
		wide: head === "round" ? round : windowWide,
		high: head === "round" ? round : tall,
		low,
		head,
		...(asked.windowStuff !== undefined && { stuff: asked.windowStuff }),
	};
	const door: Wanted<S> = {
		is: "door",
		kind: asked.door,
		wide: doorWide,
		// (The floor cuts a little off a round one.)
		high: Math.min(
			most,
			doorHead === "round" ? doorWide * ROUND.high : asked.doorHigh,
		),
		low: 0,
		head: doorHead,
		...(asked.doorOpen > 0 && { open: asked.doorOpen }),
		...(asked.doorStuff !== undefined && { stuff: asked.doorStuff }),
	};
	// (Nor does it go up into the beams.)
	const { size, over } = asked.beams ?? { size: [0, 0] };
	const under = high - size[1] - (over?.size[1] ?? 0);
	const gate: Wanted<S> = {
		is: "gate",
		kind: asked.gate,
		wide: asked.gateWide,
		high: Math.max(LOWEST, Math.min(most, under, asked.gateHigh)),
		low: 0,
		head: "flat",
		...(asked.gateOpen > 0 && { open: asked.gateOpen }),
		...(asked.gateStuff !== undefined && { stuff: asked.gateStuff }),
	};
	return { window, door, gate };
}

/** Puts what is on one wall where it is: evenly, a door at that end which is further from whoever looks in. */
function laid<S extends string>(
	list: readonly Wanted<S>[],
	{ long, along }: WallAt,
	doorsLast: boolean,
): Opening<S>[] {
	const free = long - list.reduce((sum, { wide }) => sum + wide, 0);
	const between = free / (list.length + 1);
	const order = list.toSorted(
		(a, b) => Number(b.is === "door") - Number(a.is === "door"),
	);
	// (The left end of a wall at the right is at the back.)
	if (Math.abs(along[1]) > 0.5 ? along[1] < 0 : doorsLast) order.reverse();
	let at = 0;
	return order.map((it) => {
		at += between + it.wide;
		return { ...it, at: at - it.wide / 2 };
	});
}

/** The walls of a room with corners, each with what is on it. */
function cornered<S extends string>(
	asked: Asked<S>,
	outline: readonly P[],
	told: string[],
	chance: () => number,
) {
	const all = outline.map((_, i) => wallAt({ outline }, i));
	const { window, door, gate } = wantedOf(asked);
	const seen = all.flatMap(({ inward }, i) => (isAway(inward) ? [] : [i]));
	const on = new Map(seen.map((i) => [i, [] as Wanted<S>[]]));
	const free = (i: number) =>
		on
			.get(i)!
			.reduce((left, { wide }) => left - wide - APART, all[i]!.long - 2 * EDGE);
	/** It goes where `by` is most; and nowhere, if there is no room at all. */
	const put = (it: Wanted<S>, by: (i: number) => number) => {
		const [best] = seen
			.filter((i) => free(i) >= it.wide)
			.toSorted((a, b) => by(b) - by(a));
		if (best !== undefined) on.get(best)!.push(it);
		return best !== undefined;
	};
	const many = (i: number, is: Opening["is"]) =>
		on.get(i)!.filter((it) => it.is === is).length;
	/** Of that width, or narrower where no wall has room for it. */
	const fit = (wide: number, least: number) =>
		Math.min(wide, Math.max(least, ...seen.map(free)));
	// (A gate is what one looks at: at the back, and then at the sides.)
	for (let k = 0; k < asked.gates; k++) {
		const own = { ...gate, wide: fit(gate.wide, NARROW) };
		if (!put(own, (i) => all[i]!.inward[1] - 2 * many(i, "gate")))
			told.push(`no wall has room for gate ${k + 1}`);
	}
	// (A door is rather at a side, in a wall of some length: those at the back are for windows.)
	for (let k = 0; k < asked.doors; k++) {
		const likes = (i: number) => {
			const { inward, long } = all[i]!;
			return (
				1.2 * Math.abs(inward[0]) + Math.min(1, long / 3) - 3 * many(i, "door")
			);
		};
		const own = new Map(seen.map((i) => [i, likes(i) + 0.4 * chance()]));
		if (!put(door, (i) => own.get(i)!))
			told.push(`no wall has room for door ${k + 1}`);
	}
	const back = Math.min(...seen.map((i) => all[i]!.on(all[i]!.long / 2)[1]));
	for (let k = 0; k < asked.windows; k++) {
		/** (The first at the very back, where one looks, and then where there is most room.) */
		const likes = (i: number) => {
			const { inward, long, on: place } = all[i]!;
			const far = place(long / 2)[1] - back < 0.05 && !many(i, "window");
			return (
				(free(i) / (many(i, "window") + 1)) * (0.6 + 0.4 * inward[1]) +
				(far ? 4 : 0)
			);
		};
		const wide = fit(window.wide, LEAST);
		const own = { ...window, wide };
		if (own.head === "round") own.high = wide;
		if (!put(own, likes)) told.push(`no wall has room for window ${k + 1}`);
	}
	return all.map((wall, i) =>
		on.has(i)
			? { openings: laid(on.get(i)!, wall, chance() < 0.5) }
			: { openings: [], away: true as const },
	);
}

/** A round room, with a flat wall for each window and door: the doors at the ends, where it comes round to the front. */
function curved<S extends string>(asked: Asked<S>, told: string[]) {
	const { window, door, gate } = wantedOf(asked);
	const flat = ({ wide }: Wanted<S>) => wide + 2 * EDGE;
	/** How many of these there is no room for. */
	const over = (all: readonly Wanted<S>[]) =>
		all.length -
		rounded(asked.wide, asked.deep, all.map(flat)).flats.filter(
			(it) => it !== undefined,
		).length;
	const row = (many: number, it: Wanted<S>) =>
		Array.from({ length: many }, () => it);
	// (Those that there is no room for are told of, windows before gates and these before doors: but no window makes way for a gate that does not fit even alone.)
	let [windows, gates, others] = [asked.windows, asked.gates, asked.doors];
	for (let k = over(row(gates, gate)); k > 0; k--)
		told.push(`no wall has room for gate ${gates--}`);
	const wanted = [
		...row(windows, window),
		...row(gates, gate),
		...row(others, door),
	];
	for (;;) {
		const many = over(wanted);
		if (!many) break;
		for (let k = 0; k < many; k++)
			if (windows) {
				told.push(`no wall has room for window ${windows--}`);
				wanted.shift();
			} else if (gates) {
				told.push(`no wall has room for gate ${gates--}`);
				wanted.shift();
			} else {
				told.push(`no wall has room for door ${others--}`);
				wanted.pop();
			}
	}
	const [first, ...rest] = wanted.slice(windows + gates);
	const half = Math.ceil(windows / 2);
	const order = [
		...(first ? [first] : []),
		...rest.slice(1),
		// (Gates at the very back, between the windows.)
		...row(half, window),
		...row(gates, gate),
		...row(windows - half, window),
		...rest.slice(0, 1),
	];
	const { outline, flats } = rounded(asked.wide, asked.deep, order.map(flat));
	const walls = outline.map((_, i) => {
		const { long, inward } = wallAt({ outline }, i);
		const which = flats[i];
		if (which !== undefined)
			return { openings: [{ ...order[which]!, at: long / 2 }] };
		return {
			openings: [],
			smooth: true as const,
			...(isAway(inward) && { away: true as const }),
		};
	});
	return { outline, walls };
}

/** So many places in a room as evenly as can be, each so far from the walls and from what stands there: Lloyd's way, each goes to the middle of all that is nearest to it. */
function spread(
	outline: readonly P[],
	many: number,
	off: number,
	stand: readonly { at: P; wide: number }[],
	taken: (at: P) => boolean,
): P[] {
	if (!many) return [];
	const { left, right, back, front } = boundsOf(outline);
	const all: P[] = [];
	for (let x = left; x <= right; x += 0.15)
		for (let z = back; z <= front; z += 0.15) {
			const at: P = [x, z];
			if (
				inside(outline, at) &&
				toWalls(outline, at) >= off &&
				stand.every((it) => gap(it.at, at) > it.wide / 2 + 0.3) &&
				!taken(at)
			)
				all.push(at);
		}
	if (all.length < many) return [];
	let own = Array.from(
		{ length: many },
		(_, k) => all[Math.floor(((k + 0.5) / many) * all.length)]!,
	);
	for (let round = 0; round < 30; round++) {
		const sums = own.map(() => [0, 0, 0] as [number, number, number]);
		for (const p of all) {
			let [near, k] = [Infinity, 0];
			own.forEach((q, j) => {
				const far = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
				if (far < near) [near, k] = [far, j];
			});
			const sum = sums[k]!;
			sum[0] += p[0];
			sum[1] += p[1];
			sum[2]++;
		}
		own = own.map((q, k) => {
			const [x, z, n] = sums[k]!;
			return n ? [x / n, z / n] : q;
		});
	}
	// (The middle of what goes round a place that is taken may lie in that: it goes to the nearest that is free, of those that are nearer to it than to any other.)
	return own.map((q, k) => {
		if (!taken(q)) return q;
		const by = (p: P) => gap(p, q);
		const mine = all.filter((p) =>
			own.every((it, j) => j === k || by(p) <= gap(p, it)),
		);
		return mine.reduce((a, b) => (by(b) < by(a) ? b : a), mine[0] ?? q);
	});
}

/** Pillars stand along the walls, and leave the middle free: in the corners first, and then as far from one another as they can. Right before whoever looks in stands none, nor where one is `taken`. */
function around(
	outline: readonly P[],
	many: number,
	wide: number,
	taken: (at: P) => boolean,
): P[] {
	if (!many) return [];
	const off = 0.55 + wide / 2;
	const ring = within(outline, off);
	const { front } = boundsOf(outline);
	const corners = ring.map((at) => ({ at, corner: true }));
	const between = ring.flatMap((a, i) => {
		const b = ring[(i + 1) % ring.length]!;
		const n = Math.ceil(gap(a, b) / 0.25);
		return Array.from({ length: n }, (_, k) => {
			const t = k / n;
			const at: P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
			return { at, corner: false };
		});
	});
	const free = [...corners, ...between].filter(
		({ at }) =>
			inside(outline, at) &&
			toWalls(outline, at) > off - 0.05 &&
			at[1] < front - 1 &&
			!taken(at),
	);
	const own: P[] = [];
	while (own.length < many) {
		let [most, best] = [-Infinity, undefined as P | undefined];
		for (const { at, corner } of free) {
			const near = Math.min(6, ...own.map((it) => gap(it, at)));
			const by = near * (corner ? 1.25 : 1) - 0.001 * (at[0] + 2 * at[1]);
			if (near > wide + 0.5 && by > most) [most, best] = [by, at];
		}
		if (!best) break;
		own.push(best);
	}
	return own;
}

/** The plan of a room that is asked for so. The same values and seed make the same. */
export function planned<S extends string>(
	asked: Asked<S>,
	seed: number,
): RoomPlan<S> {
	seeded(seed);
	for (const [name, [low, high]] of Object.entries(ranges)) {
		const value = asked[name as keyof typeof ranges];
		if (name === "rise" && asked.ceiling === "flat") continue;
		if ((many as readonly string[]).includes(name))
			counted(name, value, low, high);
		else inRange(name, value, low, high);
	}
	const chance = randomOf(seed, 211);
	const told: string[] = [];
	const { shape, wide, deep, high, ceiling } = asked;
	const rise = ceiling === "flat" ? 0 : Math.min(asked.rise, HIGHEST - high);
	if (ceiling !== "flat" && rise < asked.rise)
		told.push(`the ceiling rises by ${rise.toFixed(2)} m, and no more`);
	const round = shape === "round" ? curved(asked, told) : undefined;
	const outline = round?.outline ?? outlineOf(shape as "box", wide, deep);
	const laid = round?.walls ?? cornered(asked, outline, told, chance);
	// (Where panels would run into those of another gate under the ceiling, it is one that rolls up.)
	const crossed = crossedGates({ outline, walls: laid });
	const walls = laid.map((wall, i) => ({
		...wall,
		openings: wall.openings.map((it, k) =>
			crossed.some(([on, which]) => on === i && which === k)
				? { ...it, kind: "shutter" as const }
				: it,
		),
	}));
	if (crossed.length)
		told.push(
			`${crossed.length} of the gates roll up, for want of room under the ceiling`,
		);
	for (const [i, { openings }] of walls.entries())
		for (const it of openings) {
			if (it.is !== "gate" || !it.open) continue;
			const { clear, open } = gateIn({ outline }, i, it);
			if (open < it.open - 0.005)
				told.push(`a gate goes up by ${clear.toFixed(2)} m, and no more`);
		}
	const pillars = around(
		outline,
		asked.pillars,
		asked.pillarWide,
		beforeGates({ outline, walls }, Math.max(0.3, asked.pillarWide + 0.1)),
	).map((at) => ({
		at,
		kind: asked.pillar,
		wide: asked.pillarWide,
		stuff: asked.pillarStuff,
	}));
	if (pillars.length < asked.pillars)
		told.push(`there is room for ${pillars.length} pillars`);
	const roof: Ceiling<S> = {
		kind: ceiling,
		rise,
		way: ceiling === "shed" ? -90 : 0,
		...(asked.beams && { beams: asked.beams }),
	};
	const sky = ceilingOf({ outline, high, ceiling: roof });
	const [down, across] = lampKinds[asked.lamp];
	const hangs = asked.lamp === "highbay" ? HIGHER : HANGS;
	const lamps = spread(
		outline,
		asked.lamps,
		across / 2 + 0.2,
		pillars,
		beforeGates({ outline, walls }, across / 2 + 0.1, true),
	).map((at) => {
		const over = sky.up(at);
		// (Under a high ceiling they hang down to where their light is of use, and one can always walk under them.)
		const least = down > 0.2 ? Math.max(down, over - hangs) : down;
		const drop = Math.max(0.07, Math.min(least, LONGEST, over - WALK));
		return { kind: asked.lamp, at, drop };
	});
	if (lamps.length < asked.lamps) told.push("there is no room for the lamps");
	return {
		outline,
		high,
		thick: THICK,
		ceiling: roof,
		walls,
		pillars,
		lamps,
		finish: asked.finish,
		sun: asked.sun,
		told,
	};
}
