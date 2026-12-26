/** The cabin of an aeroplane: rows of seats, or seats with walls round them, between the lockers and the windows. */
import { halfAt, type End } from "../../algorithms/cabins";
import { randomOf } from "../../algorithms/random";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";
import { across, behind as leftBehind } from "./across";
import type { CabinPlan, Item, Rgb } from "./kinds";
import { hangs, hull } from "./sections";
import type { PlaneValues } from "./values";

/** Metres of an aisle at the least: beside rows, and beside seats with walls. */
const AISLE = { row: 0.4, pod: 0.46 } as const;
/** Such a seat is no shorter, nor longer, than this, and no narrower. */
const [SHORT, LONG, SLIM] = [1.85, 2.4, 0.9] as const;
/** Metres between the walls of two side by side. */
const APART = 0.012;
/** How high the middle of a window is. */
const EYE = 1.14;
/** How wide a seat in a row may be. */
const ROW = 0.62;
/** How wide the arms of wide seats are. */
const BROAD = 0.17;
/** How high the ways through the walls at its ends are. */
const WAY = 1.94;
const moods: Record<PlaneValues["mood"], { colour: Rgb; much: number }> = {
	white: { colour: [0.93, 0.96, 1], much: 0.62 },
	warm: { colour: [1, 0.84, 0.66], much: 0.72 },
	dusk: { colour: [1, 0.56, 0.44], much: 0.7 },
	blue: { colour: [0.3, 0.46, 1], much: 0.6 },
};

export function planePlan(own: PlaneValues, seed: number): CabinPlan {
	const chance = randomOf(seed, 61);
	const told: string[] = [];
	const windows = [EYE - own.windowHigh / 2, EYE + own.windowHigh / 2] as const;
	const { section } = hull({ ...own, windows, wall: own.wallStuff });
	const floor = 2 * halfAt(section, 0) - 0.012;
	const pods = own.seat === "pod" || own.seat === "suite";
	const walled = pods && floor >= 2 * (SLIM + APART) + AISLE.pod;
	if (pods && !walled)
		told.push(
			"it is too narrow for seats with walls round them: they are wide",
		);
	const turn = own.facing === "towards" ? 0 : Math.PI;

	/** Walls round a seat stand on the floor; the arms of a row begin higher, where there is more room, but its feet do not. */
	const free = walled
		? floor
		: Math.min(2 * halfAt(section, 0.32) - 0.012, floor + 0.24);
	const broad =
		own.seat !== "slim" &&
		(walled || free >= 2 * (0.41 + 2 * BROAD) + AISLE.row);
	if (own.seat !== "slim" && !broad)
		told.push("it is too narrow for wide seats: they are slim");
	const arm = broad ? BROAD : 0.046;
	/** Those that ask for more than a seat in a row can be get that. */
	const seatWide = Math.min(own.seatWide, ROW);
	if (!walled && seatWide < own.seatWide - 1e-6)
		told.push(`a seat in a row is ${ROW} wide at the most`);
	const layout = walled ? alongAisles(own.layout, told) : own.layout;
	const side = walled
		? across(
				layout,
				free,
				[1.7, SLIM].map((each) => each + APART) as [number, number],
				AISLE.pod,
				(many, each) => many * each,
			)
		: across(
				layout,
				free,
				[seatWide, 0.41],
				AISLE.row,
				(many, each) => many * (each + arm) + arm,
			);
	if (side.fewer) told.push(side.fewer);
	// (Of seats with walls no width was asked for: they are as wide as there is room for.)
	if (side.slimmer && !walled) told.push(side.slimmer);

	const least = walled ? SHORT + 0.02 : broad ? 0.95 : 0.71;
	const pitch = Math.max(own.pitch, least);
	if (pitch > own.pitch + 1e-6)
		told.push(`rows of these are ${least.toFixed(2)} apart at the least`);
	const size = Math.min(LONG, pitch - 0.02);
	const { recline, table } = walled
		? { recline: own.recline, table: "none" as const }
		: leftBehind(
				pitch,
				{
					recline: own.recline,
					table: own.table === "out" ? "open" : "shut",
				},
				told,
			);
	/** Before the first of them and behind the last, as they look. */
	const [ahead, behind] = walled
		? [pitch / 2 + 0.45, pitch / 2 + 0.12]
		: [0.95, Math.max(0.62 + recline * 0.32, table === "open" ? 0.66 : 0)];
	const long = ahead + behind + (own.rows - 1) * pitch;
	const first =
		own.facing === "towards" ? -long / 2 + behind : -long / 2 + ahead;
	const rows = Array.from({ length: own.rows }, (_, i) => first + i * pitch);

	const items: Item[] = [];
	for (const z of rows)
		for (const [i, block] of side.blocks.entries()) {
			if (!walled) {
				items.push({
					is: "rowseat",
					asked: {
						...rowOf(own, block.many, side.each, broad),
						recline,
						table,
					},
					at: [block.at, 0, z],
					turn,
				});
				continue;
			}
			const each = block.wide / block.many;
			for (let k = 0; k < block.many; k++) {
				const x = block.at + (k - (block.many - 1) / 2) * each;
				/** Its shelf is on the side that no aisle is on, and one gets in from the other. */
				const away =
					i === 0 ? -1 : i === side.blocks.length - 1 ? 1 : k ? -1 : 1;
				const left = away * Math.cos(turn) > 0;
				items.push({
					is: "podseat",
					asked: podOf(own, [each - APART, size], left),
					at: [x, 0, z],
					turn,
				});
			}
		}
	if (walled) items.push(...ledges(side.blocks, section, rows, size, own));

	/** What the lockers in the middle hang over: they leave the aisles free. */
	const middle =
		side.aisles.length > 1
			? Math.min(...side.aisles.map(({ at }) => Math.abs(at)))
			: 0;
	const bins =
		own.bins === "both" && middle < hangs + 0.12 ? "sides" : own.bins;
	if (bins !== own.bins && side.aisles.length > 1)
		told.push("there is no room for lockers over the middle");
	const { section: outer, hanging } = hull({
		...own,
		bins,
		windows,
		wall: own.wallStuff,
	});

	const room = long - 0.5;
	const each = Math.max(own.windowEach, own.windowWide + 0.13);
	if (each > own.windowEach + 1e-6)
		told.push(`windows so wide are ${each.toFixed(2)} apart at the least`);
	const many = Math.max(1, Math.floor(room / each + 1e-6));
	/** Lockers over an aisle leave less room at its end. */
	const under = halfAt(outer, WAY) - 0.03;
	const ways = side.aisles
		.map(({ at, wide }) => ({
			at,
			wide: Math.min(0.72, wide + 0.06, 2 * (under - Math.abs(at))),
		}))
		.filter(({ wide }) => wide > 0.3);
	if (ways.length < side.aisles.length && own.curtains !== "none")
		told.push("under the lockers there is no way through at an end");
	const end = (open: number): End<RoomStuff> => ({
		stuff: own.wallStuff,
		high: WAY,
		filled: own.curtainStuff,
		ways:
			own.curtains === "none"
				? []
				: ways.map((way) => ({ ...way, is: "curtain" as const, open })),
	});
	const drawn = own.curtains === "shut" ? 0 : 1;
	const lights = Math.min(8, Math.max(2, Math.round(long / 1.6)));
	const { colour, much } = moods[own.mood];
	return {
		vehicle: "plane",
		shell: {
			long,
			section: outer,
			...(hanging && { hanging }),
			windows: {
				at: Array.from({ length: many }, (_, i) => ({
					z: (i - (many - 1) / 2) * each,
					blind:
						chance() < own.blinds
							? 0.35 + (0.65 * Math.round(chance() * 2)) / 2
							: 0,
				})),
				wide: own.windowWide,
				low: windows[0],
				high: windows[1],
				round: own.windowWide * 0.42,
				deep: 0.07,
				taper: 0.022,
				rim: 0.028,
				frame: "white-plastic",
				blind: "white-body",
			},
			doors: [],
			ends: [end(drawn), end(1)],
			floor: own.floorStuff,
			line: "foot",
		},
		items,
		light: {
			// (Over each aisle by turns: that is where nothing hangs before it.)
			at: Array.from({ length: lights }, (_, i): V => [
				side.aisles[i % side.aisles.length]!.at,
				own.high - 0.16,
				((i + 0.5) / lights - 0.5) * long,
			]),
			round: 0.2,
			colour,
			much,
		},
		aisles: side.aisles.map(({ at }) => at),
		told,
	};
}

/** Each seat with walls is at an aisle, or nobody gets into it: one at a wall, and no more than two between two aisles. */
function alongAisles(layout: string, told: string[]) {
	const all = layout.split("-").map(Number);
	const own = all
		.map((many, i) => Math.min(many, i && i < all.length - 1 ? 2 : 1))
		.join("-");
	if (own !== layout)
		told.push(
			`from ${layout} seats with walls one would not get out: there are ${own}`,
		);
	return own;
}
const rowOf = (
	own: PlaneValues,
	across: number,
	each: number,
	broad: boolean,
) => ({
	across,
	each: +each.toFixed(3),
	padding: broad ? "full" : "slim",
	arms: broad ? "broad" : "slim",
	rest: broad ? "calves" : "none",
	screen: Math.min(0.36, own.screen),
	cover: own.cover,
	linen: own.linen === "yes" ? "cotton" : "none",
	shell: own.shellStuff,
});
const podOf = (
	own: PlaneValues,
	[wide, long]: readonly [number, number],
	left: boolean,
) => ({
	wide: +wide.toFixed(3),
	long: +long.toFixed(3),
	seat: Math.min(0.85, Math.max(0.5, own.seatWide)),
	wall: own.seat === "suite" ? 1.42 : 1.12,
	door: own.seat === "suite" ? "open" : "none",
	lies: own.recline,
	side: left ? "left" : "right",
	screen: Math.max(0.25, own.screen),
	table: own.table,
	bedding: own.bedding,
	cover: own.cover,
	shell: own.shellStuff,
	trim: own.trimStuff,
});

/** Between a seat with walls and the round side of the aeroplane there is a ledge as high as the arms. */
function ledges(
	blocks: ReturnType<typeof across>["blocks"],
	section: ReturnType<typeof hull>["section"],
	rows: readonly number[],
	size: number,
	{ shellStuff, trimStuff }: PlaneValues,
): Item[] {
	const high = 0.62;
	/** (Its front goes down to the floor, where the side is nearer: its top goes on to the side.) */
	const [foot, far] = [halfAt(section, 0), halfAt(section, high)];
	return [blocks[0]!, blocks.at(-1)!].flatMap(({ at, wide }) => {
		const s = Math.sign(at);
		const near = Math.abs(at) + wide / 2 - 0.01;
		const across = (to: number) =>
			[s * near, s * to].toSorted((a, b) => a - b) as [number, number];
		const [[a, b], [c, d]] = [across(foot + 0.012), across(far + 0.004)];
		return rows.flatMap((z): Item[] => {
			const [from, to] = [z - size / 2, z + size / 2];
			return [
				{
					is: "board",
					stuff: shellStuff,
					low: [a, 0, from],
					high: [b, high - 0.02, to],
				},
				{
					is: "board",
					stuff: trimStuff,
					low: [c, high - 0.02, from],
					high: [d, high, to],
				},
			];
		});
	});
}
