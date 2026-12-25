/**
 * How light goes about in a room. Walls stand upright, so whether an opening or a lamp is seen from a place is the same at
 * any height: one map of the floor says it for all of the room.
 */
import { clamp, cross, dot, length, scale, sub, unit, type V } from "../vector";
import { gateIn } from "./gates";
import { doors, type P, type RoomPlan, windows } from "./kinds";
import { endOf } from "./openings";
import { after, boundsOf, crosses, inside, isOpen, wallAt } from "./outline";
import { AWAY } from "./shell";

/** What light from out of doors comes in by: its corners low left, high left, high right and low right, as one in the room sees them, and how much of it gets through. */
export type Light = { corners: readonly [V, V, V, V]; through: number };
/** Metres from one place of the map to the next. */
const STEP = 0.1;
/** What draws a room reckons with no more openings than these. */
export const MOST = 8;
/** How much of its width and height an opening takes up, by what it ends in. */
const FILLS = {
	flat: 1,
	arch: 0.9,
	round: Math.PI / 4,
	pointed: 0.85,
	horseshoe: 0.82,
} as const;

/** The openings as light comes in by them: those that are nearest to one another count as one, until there are few enough. */
export function lightsOf(plan: RoomPlan): Light[] {
	const { walls, high } = plan;
	const n = walls.length;
	const all = walls.flatMap((wall, i): Light[] => {
		const w = wallAt(plan, i);
		if (wall.away) {
			// (Those next to one another are one wide opening. A single one is not quite as wide as its wall.)
			if (after(walls, i, -1).away && walls.some(({ away }) => !away))
				return [];
			let last = i;
			while (after(walls, last).away && (last + 1) % n !== i)
				last = (last + 1) % n;
			const end = wallAt(plan, last);
			const [low, top] = [high * AWAY.low, high * AWAY.high];
			const side = last === i ? AWAY.side : 0;
			const [a, b] = [w.long * side, end.long * (1 - side)];
			return [
				{
					corners: [w.at(a, low), w.at(a, top), end.at(b, top), end.at(b, low)],
					through: last === i ? 1 : 1 - 2 * AWAY.side,
				},
			];
		}
		return wall.openings.flatMap((o): Light[] => {
			const { is, kind, at, wide, low } = o;
			/** (By a gate it comes in as far as that is up.) */
			const clear = is === "gate" ? gateIn(plan, i, o).clear : o.high;
			const through =
				is === "gate"
					? Number(clear > 0.02)
					: is === "window"
						? windows[kind as keyof typeof windows]
						: doors[kind as keyof typeof doors];
			if (!through) return [];
			// (The foot of a door lets none in.)
			const foot = is === "door" ? 0.4 : low;
			const [a, b] = [at - wide / 2, at + wide / 2];
			const top = low + clear;
			return [
				{
					corners: [w.at(a, foot), w.at(a, top), w.at(b, top), w.at(b, foot)],
					through: through * FILLS[endOf(o)],
				},
			];
		});
	});
	const size = ({ corners: [a, b, , d] }: Light) =>
		(b[1] - a[1]) * Math.hypot(d[0] - a[0], d[2] - a[2]);
	while (all.length > MOST) {
		let [least, k] = [Infinity, 0];
		for (const [i, { corners }] of all.entries()) {
			const next = after(all, i).corners[0];
			const far = Math.hypot(next[0] - corners[3][0], next[2] - corners[3][2]);
			if (far < least) [least, k] = [far, i];
		}
		const [one, other] = [all[k]!, after(all, k)];
		const low = Math.min(one.corners[0][1], other.corners[0][1]);
		const top = Math.max(one.corners[1][1], other.corners[1][1]);
		const [[ax, , az], [bx, , bz]] = [one.corners[0], other.corners[3]];
		const both: Light = {
			corners: [
				[ax, low, az],
				[ax, top, az],
				[bx, top, bz],
				[bx, low, bz],
			],
			through: 1,
		};
		both.through = Math.min(
			1,
			(size(one) * one.through + size(other) * other.through) / size(both),
		);
		all[k] = both;
		all.splice((k + 1) % all.length, 1);
	}
	return all;
}

/** What share of places in a row is seen from one, past the walls and the pillars. */
function sharesIn({ outline, pillars }: RoomPlan) {
	// (Where no corner stands into the room no wall is ever between them.)
	const walls = isOpen(outline)
		? []
		: outline.map((a, i) => [a, after(outline, i)] as const);
	const round = pillars.map(({ at, wide, kind }) => ({
		x: at[0],
		z: at[1],
		thick: (wide / 2) * (kind === "square" ? 1.08 : 1),
	}));
	const [nearWalls, nearRound] = [[...walls], [...round]];
	const hidden = (a: P, b: P) => {
		for (const wall of nearWalls)
			if (crosses(a, b, wall[0], wall[1])) return true;
		const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
		const long = ux * ux + uz * uz || 1;
		for (const { x, z, thick } of nearRound) {
			const [px, pz] = [x - a[0], z - a[1]];
			const t = clamp((px * ux + pz * uz) / long);
			const [ox, oz] = [px - t * ux, pz - t * uz];
			if (ox * ox + oz * oz < thick * thick) return true;
		}
		return false;
	};
	return (at: P, places: readonly P[]) => {
		const [first, last] = [places[0]!, places.at(-1)!];
		const [ax, az] = [first[0] - at[0], first[1] - at[1]];
		const [bx, bz] = [last[0] - at[0], last[1] - at[1]];
		const turns = Math.sign(ax * bz - az * bx);
		const [a, b] = [turns / Math.hypot(ax, az), turns / Math.hypot(bx, bz)];
		/** Whether something so thick is wholly to one side of all the ways there: for most that is so. */
		const aside = (x: number, z: number, thick: number) => {
			const [px, pz] = [x - at[0], z - at[1]];
			if ((ax * pz - az * px) * a < -thick) return -1;
			return (bx * pz - bz * px) * b > thick ? 1 : 0;
		};
		nearRound.length = nearWalls.length = 0;
		for (const it of round)
			if (!aside(it.x, it.z, it.thick)) nearRound.push(it);
		for (const it of walls) {
			const side = aside(it[0][0], it[0][1], 0);
			if (!side || side !== aside(it[1][0], it[1][1], 0)) nearWalls.push(it);
		}
		if (!nearRound.length && !nearWalls.length) return 1;
		let seen = 0;
		for (const it of places) if (!hidden(at, it)) seen++;
		return seen / places.length;
	};
}

/** How much of all that a face sees four corners take up: Lambert's sum over their sides. */
export function fills(at: V, look: V, corners: readonly V[]) {
	const ways = corners.map((it) => unit(sub(it, at)));
	let sum = 0;
	for (const [i, a] of ways.entries()) {
		const b = after(ways, i);
		const side = cross(a, b);
		const long = length(side);
		if (long > 1e-5)
			sum +=
				Math.acos(clamp(dot(a, b), -0.9999, 0.9999)) *
				dot(look, scale(side, 1 / long));
	}
	return Math.max(0, sum / (2 * Math.PI));
}

/**
 * A map of the floor, in layers of four values each. For each opening, and then for each lamp, how much of it is seen from
 * there, 0 to 1; and at last how much light the walls throw back there, first of that from out of doors and then of
 * that of the lamps: 0.5 is as much as on the mean of the room.
 */
export type Sight = {
	size: readonly [wide: number, deep: number, layers: number];
	/** Where its first value is, and metres from one to the next. */
	from: P;
	step: number;
	/** Four bytes to a place: x first, then z, then the layers. */
	data: Uint8Array<ArrayBuffer>;
};
/** Light that a wall throws back gets so many metres on. */
const SPREADS = 1.6;
/** How much of it there is in a hall past a door. */
const PAST = 0.16;

export function sightOf(
	plan: RoomPlan,
	lights: readonly Light[],
	lamps: readonly V[],
): Sight {
	const { outline, pillars } = plan;
	const { left, right, back, front } = boundsOf(outline);
	const [x0, z0] = [left - STEP, back - STEP];
	const [nx, nz] = [
		Math.ceil((right - x0) / STEP) + 2,
		Math.ceil((front - z0) / STEP) + 2,
	];
	const many = lights.length + lamps.length + 2;
	const values = Array.from({ length: many }, () =>
		new Float32Array(nx * nz).fill(-1),
	);
	const placeOf = (k: number): P => [
		x0 + (k % nx) * STEP,
		z0 + Math.floor(k / nx) * STEP,
	];
	const cells = [...values[0]!.keys()].filter((k) =>
		inside(outline, placeOf(k)),
	);
	const within = new Uint8Array(nx * nz);
	for (const k of cells) within[k] = 1;
	const open = !pillars.length && isOpen(outline);
	const share = sharesIn(plan);
	/** Places all along an opening, a hair into the room. */
	const along = lights.map(({ corners: [a, , , b] }) => {
		const [ux, uz] = [b[0] - a[0], b[2] - a[2]];
		const off = 0.002 / (Math.hypot(ux, uz) || 1);
		return Array.from({ length: 12 }, (_, s): P => {
			const t = (s + 0.5) / 12;
			return [a[0] + ux * t - uz * off, a[2] + uz * t + ux * off];
		});
	});
	for (const k of cells) {
		const at = placeOf(k);
		for (const [m, places] of along.entries())
			values[m]![k] = open ? 1 : share(at, places);
		for (const [m, [x, , z]] of lamps.entries()) {
			const [ux, uz] = [x - at[0], z - at[1]];
			const far = Math.hypot(ux, uz) || 1;
			// (A lamp is no point: it is looked at in five places across.)
			values[lights.length + m]![k] = open
				? 1
				: share(
						at,
						[-0.16, -0.08, 0, 0.08, 0.16].map((s): P => [
							x - (uz / far) * s,
							z + (ux / far) * s,
						]),
					);
		}
	}
	/** Light that falls on a place, spread through the room as warmth would. */
	const by = (SPREADS / STEP) ** 2;
	const beside = [-1, 1, -nx, nx];
	const near = cells.map((k) => beside.filter((d) => within[k + d]));
	const thrown = (source: (at: V, k: number) => number) => {
		const from = cells.map((k) => {
			const [x, z] = placeOf(k);
			return source([x, 0.9, z], k);
		});
		const start = from.reduce((sum, v) => sum + v, 0) / cells.length;
		const now = new Float32Array(nx * nz).fill(start);
		// (Each goes a good way past where it would come to rest: so they all do sooner.)
		for (let round = 0; round < 50; round++)
			for (const [i, k] of cells.entries()) {
				const own = near[i]!;
				let sum = 0;
				for (const d of own) sum += now[k + d]!;
				const rest = (from[i]! + by * sum) / (1 + by * own.length);
				now[k]! += 1.85 * (rest - now[k]!);
			}
		const mean = cells.reduce((sum, k) => sum + now[k]!, 0) / cells.length || 1;
		return (k: number) =>
			Math.min(1, 0.5 * Math.max(0.25, (now[k]! / mean) ** 0.8));
	};
	const day = thrown((at, k) =>
		lights.reduce(
			(sum, { corners, through }, m) =>
				sum +
				through *
					values[m]![k]! *
					(fills(at, [0, 1, 0], corners) + fills(at, [0, -1, 0], corners)),
			0,
		),
	);
	const night = thrown((at, k) =>
		lamps.reduce((sum, lamp, m) => {
			const far = sub(lamp, at);
			return sum + values[lights.length + m]![k]! / (0.55 + dot(far, far));
		}, 0),
	);
	for (const k of cells) {
		values[many - 2]![k] = day(k);
		values[many - 1]![k] = night(k);
	}
	// Beyond the walls stands what is nearest within them, or they would be dark along their feet.
	const around = [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1];
	for (const own of values)
		for (let round = 0; round < 3; round++) {
			const before = own.slice();
			for (let j = 1; j < nz - 1; j++)
				for (let i = 1; i < nx - 1; i++) {
					const k = j * nx + i;
					if (before[k]! >= 0) continue;
					const near = around.filter((d) => before[k + d]! >= 0);
					if (near.length)
						own[k] =
							near.reduce((sum, d) => sum + before[k + d]!, 0) / near.length;
				}
		}
	const layers = Math.ceil(many / 4);
	const data = new Uint8Array(nx * nz * layers * 4);
	for (const [m, own] of values.entries()) {
		const layer = Math.floor(m / 4) * nx * nz;
		const past = m >= many - 2 ? PAST : 0;
		for (let k = 0; k < nx * nz; k++)
			data[(layer + k) * 4 + (m % 4)] = Math.round(
				255 * (own[k]! < 0 ? past : own[k]!),
			);
	}
	return { size: [nx, nz, layers], from: [x0, z0], step: STEP, data };
}
