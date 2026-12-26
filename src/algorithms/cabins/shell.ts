/** The shell of a vehicle out of its plan: its section drawn out from end to end, and what fills the holes in it. */
import { level } from "../rooms/faces";
import type { P } from "../rooms/kinds";
import { createPieces, type Pieces } from "../rooms/pieces";
import type { V } from "../vector";
import { capOf, endOf } from "./ends";
import { type Corner, facing, holed, type On } from "./faces";
import type { Section, ShellPlan, SideDoor, XY } from "./kinds";
import { cornersOf, cutAt, halfAt, soundSection } from "./section";

/** Metres from one corner to the next along a wall, for shade to lie in it, and on the floor. */
const CELL = 0.6;
const FLOOR = 0.25;
/** How much of a wall there is at the least round a window. */
const ROUND = 0.03;
/** How thick the side is where a door goes through it, how far back in it that stands, and how thick it is. */
const SIDE = 0.1;
const [BACK, LEAF] = [0.032, 0.034] as const;

/** A length of the side: with a window in it, or a door, or with nothing. */
type Cell = { from: number; to: number; window?: number; door?: number };

/** From one end to the other: where windows and doors are, and pieces of plain wall between them. */
function cellsOf({ long, windows, doors }: ShellPlan): Cell[] {
	const all = [
		...windows.at.map(({ z }, window) => ({
			from: z - windows.wide / 2,
			to: z + windows.wide / 2,
			window,
		})),
		...doors.map(({ at, wide }, door) => ({
			from: at - wide / 2,
			to: at + wide / 2,
			door,
		})),
	].toSorted((a, b) => a.from - b.from);
	const cells: Cell[] = [];
	let at = -long / 2;
	const plain = (to: number) => {
		const many = Math.ceil((to - at) / CELL - 1e-6);
		const from = at;
		for (let i = 0; i < many; i++)
			cells.push({
				from: from + ((to - from) * i) / many,
				to: from + ((to - from) * (i + 1)) / many,
			});
		at = Math.max(at, to);
	};
	for (const [i, own] of all.entries()) {
		const before = i ? all[i - 1]! : undefined;
		const next = all[i + 1];
		if ("door" in own) {
			plain(own.from);
			cells.push(own);
			at = own.to;
			continue;
		}
		/** Half of what is free to the next hole, but no more than shows. */
		const room = (free: number, shared: boolean) =>
			Math.min(0.14, shared ? free / 2 : free);
		const from =
			own.from -
			room(
				own.from - (before?.to ?? -long / 2),
				!!before && "window" in before,
			);
		const to =
			own.to +
			room((next?.from ?? long / 2) - own.to, !!next && "window" in next);
		plain(from);
		cells.push({ from: at, to, window: own.window });
		at = to;
	}
	plain(long / 2);
	return cells;
}

/** Each strip of a section on one side, as places on it are in the vehicle. */
function stripsOf<S extends string>(
	section: Pick<Section<S>, "from" | "bands">,
	side: 1 | -1,
	turned = false,
) {
	const corners = cornersOf(section);
	const looks = section.bands.map(({ to }, i): XY => {
		const [a, b] = [corners[i]!, to];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const by = turned ? -1 : 1;
		return [(-by * (b[1] - a[1])) / long, (by * (b[0] - a[0])) / long];
	});
	const mean = (a: XY, b: XY): XY => {
		const sum: XY = [a[0] + b[0], a[1] + b[1]];
		const long = Math.hypot(...sum) || 1;
		return [sum[0] / long, sum[1] / long];
	};
	let far = 0;
	return section.bands.map((band, i) => {
		const [a, b] = [corners[i]!, band.to];
		const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
		const look = looks[i]!;
		const [first, last] = [
			band.smooth && i ? mean(looks[i - 1]!, look) : look,
			section.bands[i + 1]?.smooth ? mean(look, looks[i + 1]!) : look,
		];
		const start = far;
		far += long;
		return {
			band,
			long,
			low: a[1],
			high: b[1],
			/** How far up it a height is. */
			upTo: (y: number) => ((y - a[1]) / (b[1] - a[1])) * long,
			/** A place on it, `out` metres behind it. */
			as([z, up]: On, out = 0): Corner {
				const t = up / long;
				const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
				const [nx, ny] = [0, 1].map(
					(k) => first[k]! + (last[k]! - first[k]!) * t,
				) as [number, number];
				const n = Math.hypot(nx, ny);
				return {
					at: [side * (x - look[0] * out), y - look[1] * out, z],
					look: [(side * nx) / n, ny / n, 0],
					lies: [z, start + up, out],
				};
			},
			/** Which way is along it and up it. */
			way: ([z, up]: On): V => [
				(side * up * (b[0] - a[0])) / long,
				(up * (b[1] - a[1])) / long,
				z,
			],
		};
	});
}

/** The thin lines between lids that are side by side, a little before them. */
function lines<S extends string>(
	out: Pieces<S>,
	stuff: S,
	section: Pick<Section, "from" | "bands">,
	long: number,
	turned: boolean,
) {
	const drawn = facing();
	for (const side of [1, -1] as const)
		for (const { band, long: up, as } of stripsOf(section, side, turned)) {
			if (!band.lids) continue;
			const many = Math.max(1, Math.round(long / band.lids));
			for (let i = 1; i < many; i++) {
				const z = (i / many - 0.5) * long;
				drawn.four([
					as([z - 0.0035, 0], -0.0015),
					as([z + 0.0035, 0], -0.0015),
					as([z + 0.0035, up], -0.0015),
					as([z - 0.0035, up], -0.0015),
				]);
			}
		}
	out.add("lines", "wall", stuff, drawn.mesh());
}

export function shellOf<S extends string>(plan: ShellPlan<S>) {
	const { long, windows, doors, ends, floor, hanging } = plan;
	sound(plan);
	const section = doors.reduce(
		(own, { high }) => cutAt(own, high),
		plan.section,
	);
	const out = createPieces<S>();
	const cells = cellsOf(plan);
	const walls = new Map<S, ReturnType<typeof facing>>();
	const wallOf = (stuff: S) => {
		const own = walls.get(stuff) ?? facing();
		walls.set(stuff, own);
		return own;
	};
	const [frames, panes, blinds, bars] = [
		facing(),
		facing(),
		facing(),
		facing(),
	];
	for (const side of [1, -1] as const)
		for (const [i, strip] of stripsOf(section, side).entries()) {
			const { band, long: up, high, as } = strip;
			const wall = wallOf(band.stuff);
			for (const { from, to, window, door } of cells) {
				if (door !== undefined) {
					const own = doors[door]!;
					if (openOn(own, side) !== undefined && high <= own.high + 1e-6)
						continue;
				}
				const ring: On[] = [
					[from, 0],
					[to, 0],
					[to, up],
					[from, up],
				];
				if (window === undefined || i !== section.glazed) {
					wall.pierced([ring], as);
					continue;
				}
				const { z, blind } = windows.at[window]!;
				const { wide, round, deep, taper, rim } = windows;
				const [low, top] = [windows.low, windows.high].map(strip.upTo) as [
					number,
					number,
				];
				const middle: On = [z, (low + top) / 2];
				const hole = holed(middle, wide, top - low, round);
				wall.pierced([ring, hole.map(({ on }) => on)], as);
				// Its frame stands out a little, and its sides go back to the glass.
				const small = holed(middle, wide, top - low, round, -taper);
				const inward = ({ on, out }: (typeof hole)[number], back: number) => ({
					...as(on, back),
					look: strip.way([-out[0], -out[1]]),
				});
				frames.between(
					hole.map((it) => inward(it, rim ? -0.006 : 0)),
					small.map((it) => inward(it, deep)),
				);
				if (rim) {
					const wider = holed(middle, wide, top - low, round, rim);
					frames.between(
						hole.map(({ on }) => as(on, -0.006)),
						wider.map(({ on }) => as(on, -0.006)),
					);
					frames.between(
						wider.map(({ on, out }) => ({
							...as(on, -0.006),
							look: strip.way(out),
						})),
						wider.map(({ on, out }) => ({
							...as(on, 0),
							look: strip.way(out),
						})),
					);
				}
				panes.pierced([small.map(({ on }) => on)], (on) => as(on, deep * 0.92));
				if (blind > 0.01) {
					const foot = top - (top - low) * blind;
					const [a, b] = [z - wide / 2, z + wide / 2];
					const back = deep * 0.5;
					blinds.four([
						as([a, foot], back),
						as([b, foot], back),
						as([b, top], back),
						as([a, top], back),
					]);
					if (blind < 0.97)
						bars.four([
							as([a, foot - 0.004], back - 0.004),
							as([b, foot - 0.004], back - 0.004),
							as([b, foot + 0.014], back - 0.004),
							as([a, foot + 0.014], back - 0.004),
						]);
				}
			}
		}
	if (hanging)
		for (const side of [1, -1] as const)
			for (const { band, long: up, as } of stripsOf(hanging, side, true))
				for (const { from, to } of cells)
					wallOf(band.stuff).pierced(
						[
							[
								[from, 0],
								[to, 0],
								[to, up],
								[from, up],
							],
						],
						as,
					);
	for (const [stuff, own] of walls) out.add("side", "wall", stuff, own.mesh());
	out.add("window-frames", "wall", windows.frame, frames.mesh());
	out.add("window-panes", "clear", "pane" as S, panes.mesh());
	out.add("window-blinds", "wall", windows.blind, blinds.mesh());
	out.add("window-bars", "wall", windows.frame, bars.mesh());
	lines(out, plan.line, section, long, false);
	if (hanging) {
		lines(out, plan.line, hanging, long, true);
		capOf(out, hanging, long / 2);
	}

	for (const own of doors)
		for (const side of [1, -1] as const)
			if (openOn(own, side) !== undefined)
				sideDoor(out, plan, section, own, side);
	for (const [i, own] of ends.entries())
		endOf(out, section, own, (i ? 1 : -1) * (long / 2), i ? -1 : 1, floor);

	const foot = section.from[0];
	const outline: P[] = [
		[-foot, -long / 2],
		[foot, -long / 2],
		[foot, long / 2],
		[-foot, long / 2],
	];
	out.add("floor", "floor", floor, level(outline, FLOOR));
	return out.all;
}

/** How far a door is open on a side, or nothing where that has none. */
export const openOn = ({ open }: Pick<SideDoor, "open">, side: 1 | -1) =>
	side > 0 ? open.right : open.left;

/** The way through the side, and the leaves that slide apart in it. */
function sideDoor<S extends string>(
	out: Pieces<S>,
	{ windows, floor }: ShellPlan<S>,
	section: Section<S>,
	door: SideDoor<S>,
	side: 1 | -1,
) {
	const { at, wide, high, leaves, stuff, glass } = door;
	const open = openOn(door, side) ?? 0;
	const jambs = facing();
	const all = cornersOf(section).filter(([, y]) => y <= high + 1e-6);
	const far = Math.max(...all.map(([x]) => x)) + SIDE;
	const as = (at: V, look: V): Corner => ({
		at: [side * at[0], at[1], at[2]],
		look: [side * look[0], look[1], look[2]],
		lies: [at[2], at[1], at[0]],
	});
	for (const s of [-1, 1] as const) {
		const z = at + (s * wide) / 2;
		const look: V = [0, 0, -s];
		for (let i = 1; i < all.length; i++) {
			const [[x0, y0], [x1, y1]] = [all[i - 1]!, all[i]!];
			jambs.four([
				as([x0, y0, z], look),
				as([far, y0, z], look),
				as([far, y1, z], look),
				as([x1, y1, z], look),
			]);
		}
	}
	const [a, b] = [at - wide / 2, at + wide / 2];
	const top = halfAt(section, high);
	jambs.four([
		as([top, high, a], [0, -1, 0]),
		as([far, high, a], [0, -1, 0]),
		as([far, high, b], [0, -1, 0]),
		as([top, high, b], [0, -1, 0]),
	]);
	out.add("door-jambs", "wall", windows.frame, jambs.mesh());
	const sill = facing();
	const foot = section.from[0];
	sill.four([
		as([foot, 0, a], [0, 1, 0]),
		as([far, 0, a], [0, 1, 0]),
		as([far, 0, b], [0, 1, 0]),
		as([foot, 0, b], [0, 1, 0]),
	]);
	out.add("door-sill", "wall", floor, sill.mesh());

	const [leaf, pane] = [facing(), facing()];
	const each = wide / leaves;
	const x = far - SIDE + BACK;
	const back = x + LEAF;
	for (let i = 0; i < leaves; i++) {
		/** It goes to the end that it is next to: a single one towards the back. */
		const goes = leaves === 2 && i ? 1 : -1;
		const z = a + (i + 0.5) * each + goes * open * each * 0.97;
		const [z0, z1] = [z - each / 2 + 0.002, z + each / 2 - 0.002];
		const ring: On[] = [
			[z0, 0.004],
			[z1, 0.004],
			[z1, high],
			[z0, high],
		];
		const on = ([z, up]: On): Corner => as([x, up, z], [-1, 0, 0]);
		const hole =
			glass &&
			holed(
				[z, (glass[0] + glass[1]) / 2],
				each - 0.2,
				glass[1] - glass[0],
				0.05,
			);
		leaf.pierced([ring, ...(hole ? [hole.map(({ on }) => on)] : [])], on);
		if (hole) {
			const inward = (deep: number) =>
				hole.map(({ on: [z, up], out }) =>
					as([deep, up, z], [0, -out[1], -out[0]]),
				);
			leaf.between(inward(x), inward(back));
			pane.pierced([hole.map(({ on }) => on)], ([z, up]) =>
				as([(x + back) / 2, up, z], [-1, 0, 0]),
			);
		}
		// (Its free edge, as one sees it when it stands open.)
		const edge = goes > 0 ? z0 : z1;
		const look: V = [0, 0, -goes];
		leaf.four([
			as([x, 0.004, edge], look),
			as([back, 0.004, edge], look),
			as([back, high, edge], look),
			as([x, high, edge], look),
		]);
	}
	out.add("door-leaves", "wall", stuff, leaf.mesh());
	if (glass) out.add("door-panes", "clear", "pane" as S, pane.mesh());
}

/** Tells of what no vehicle can be built from. */
function sound({ long, section, windows, doors, ends }: ShellPlan) {
	soundSection(section);
	if (!(long > 0.5)) throw new RangeError(`no vehicle is ${long} long`);
	const holes = doors.map(({ at, wide }) => [at - wide / 2, at + wide / 2]);
	if (windows.at.length) {
		const { glazed } = section;
		const all = cornersOf(section);
		const [low, high] = [all[glazed ?? -1]?.[1], all[(glazed ?? -2) + 1]?.[1]];
		if (
			low === undefined ||
			high === undefined ||
			windows.low < low + ROUND * 0.5 ||
			windows.high > high - ROUND * 0.5 ||
			windows.high - windows.low < 0.05
		)
			throw new RangeError(
				"the windows are not within one band of the section",
			);
		for (const { z } of windows.at)
			holes.push([z - windows.wide / 2, z + windows.wide / 2]);
	}
	holes.sort((a, b) => a[0]! - b[0]!);
	for (const [i, [from, to]] of holes.entries())
		if (
			!(to! > from!) ||
			from! < (i ? holes[i - 1]![1]! : -long / 2) + 0.01 ||
			to! > long / 2 - 0.01
		)
			throw new RangeError(
				`a window or a door from ${from} to ${to} has no room there`,
			);
	for (const { high, ways } of ends)
		for (const { at, wide } of ways)
			if (Math.abs(at) + wide / 2 > halfAt(section, high) - 0.02)
				throw new RangeError("a way through an end wall is wider than that");
}
