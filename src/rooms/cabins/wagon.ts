/** The inside of a wagon for goods: boards or ribbed steel, a wide door that slides, rails to lash to, and what it carries. */
import { overAt, type SideDoor } from "../../algorithms/cabins";
import { randomOf } from "../../algorithms/random";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";
import type { CabinPlan, Item } from "./kinds";
import { hold } from "./sections";
import type { WagonValues } from "./values";

/** Metres that are free along its middle, and before a door. */
const FREE = 0.7;
/** How far the posts stand out of the wall, and how wide they are. */
const [OUT, POST] = [0.05, 0.07] as const;
/** Two shelves over one another, how deep they are, and how high what is on one may be. What is under them stands behind their feet. */
const SHELF = { up: [0.78, 1.36], deep: 0.52, room: 0.42 } as const;

export function wagonPlan(own: WagonValues, seed: number): CabinPlan {
	const chance = randomOf(seed, 71);
	const told: string[] = [];
	const { long, wide } = own;
	const half = wide / 2;
	const section = hold({
		...own,
		wall: own.wallStuff,
		ceiling: own.ceilingStuff,
	});
	const spring = section.bands[0]!.to[1];
	const doorHigh = spring - 0.12;
	/** (It slides open along the wall beside it.) */
	const doorWide = Math.min(own.doorWide, long / 3 - 0.05);
	if (own.doors !== "none" && doorWide < own.doorWide - 1e-6)
		told.push(`the door is ${doorWide.toFixed(2)} wide: the wagon is short`);
	const items: Item[] = [];
	const hasDoor = (s: 1 | -1) =>
		own.doors === "both" || (own.doors === "right" && s > 0);
	/** What of a wall no door is in. */
	const walls = (s: 1 | -1) =>
		hasDoor(s)
			? ([
					[-long / 2, -doorWide / 2],
					[doorWide / 2, long / 2],
				] as const)
			: ([[-long / 2, long / 2]] as const);
	const board = (
		stuff: RoomStuff,
		s: number,
		[x0, x1]: readonly [number, number],
		[y0, y1]: readonly [number, number],
		[z0, z1]: readonly [number, number],
	): Item => ({
		is: "board",
		stuff,
		low: [s > 0 ? half - x1 : -half + x0, y0, z0],
		high: [s > 0 ? half - x0 : -half + x1, y1, z1],
	});

	for (const s of [1, -1] as const) {
		for (const [from, to] of walls(s)) {
			const posts = own.ribs
				? Math.max(1, Math.round((to - from) / Math.max(0.5, own.ribs)))
				: 0;
			for (let i = 0; i <= posts && posts; i++) {
				const z = Math.min(
					to - POST / 2,
					Math.max(from + POST / 2, from + ((to - from) * i) / posts),
				);
				items.push(
					board(
						own.ribStuff,
						s,
						[-0.01, OUT],
						[0, spring],
						[z - POST / 2, z + POST / 2],
					),
				);
			}
			for (let i = 0; i < own.rails; i++) {
				const y =
					0.55 +
					(i * (Math.min(1.75, spring - 0.3) - 0.55)) /
						Math.max(1, own.rails - 1);
				const out = own.ribs ? OUT : 0.03;
				items.push(
					board(
						"grey-body",
						s,
						[out - 0.03, out + 0.012],
						[y - 0.045, y + 0.045],
						[from + 0.02, to - 0.02],
					),
				);
			}
		}
		if (hasDoor(s) && !own.ribs)
			for (const z of [-doorWide / 2 - POST / 2, doorWide / 2 + POST / 2])
				items.push(
					board(
						own.ribStuff,
						s,
						[-0.01, 0.02],
						[0, doorHigh + POST],
						[z - POST / 2, z + POST / 2],
					),
				);
		if (hasDoor(s))
			items.push(
				board(
					own.ribStuff,
					s,
					[-0.01, 0.03],
					[doorHigh, doorHigh + POST],
					[-doorWide / 2 - POST, doorWide / 2 + POST],
				),
			);
	}
	// Bows bear the roof: they go over from post to post.
	if (own.ribs) {
		const bows = Math.max(2, Math.round(long / own.ribs));
		const corners: V[] = [
			[half, spring],
			...section.bands.slice(1).map(({ to }) => to),
		].map(([x, y]) => [x!, y!, 0]);
		for (let i = 0; i <= bows; i++) {
			const z = Math.min(
				long / 2 - 0.03,
				Math.max(-long / 2 + 0.03, (i / bows - 0.5) * long),
			);
			for (const s of [1, -1])
				for (let k = 1; k < corners.length; k++) {
					const [a, b] = [corners[k - 1]!, corners[k]!];
					items.push({
						is: "pole",
						stuff: own.ribStuff,
						from: [s * a[0] + 0, a[1] - 0.02, z],
						// (No -0: a file does not keep that.)
						to: [s * b[0] + 0, b[1] - 0.02, z],
						thick: 0.045,
					});
				}
		}
	}

	const shelved = own.shelves === "yes";
	const inner = OUT + 0.03;
	if (shelved)
		for (const s of [1, -1] as const)
			for (const [from, to] of walls(s)) {
				if (to - from < 0.5) continue;
				const [a, b] = [from + 0.04, to - 0.06];
				for (const up of SHELF.up)
					items.push(
						board("beech", s, [0.004, SHELF.deep], [up - 0.025, up], [a, b]),
						board(
							"alu",
							s,
							[SHELF.deep - 0.012, SHELF.deep + 0.004],
							[up - 0.03, up + 0.035],
							[a, b],
						),
					);
				const feet = Math.max(1, Math.round((b - a) / 1.3));
				for (let i = 0; i <= feet; i++) {
					const z = a + 0.02 + ((b - a - 0.04) * i) / feet;
					const x = s * (half - SHELF.deep + 0.02);
					items.push({
						is: "pole",
						stuff: "alu",
						from: [x, 0, z],
						to: [x, SHELF.up.at(-1)! + 0.03, z],
						thick: 0.032,
					});
				}
			}
	items.push(
		...loaded(
			own,
			{ long, half, inner, spring, doorWide, shelved, walls },
			chance,
		),
	);

	for (let i = 0; i < own.lamps; i++)
		items.push({
			is: "lamp",
			asked: { kind: "flush", wide: 0.26, high: 0.09, stuff: "white-metal" },
			at: [0, own.high - 0.095, ((i + 0.5) / own.lamps - 0.5) * long],
			turn: 0,
		});
	const door: SideDoor<RoomStuff> = {
		at: 0,
		wide: doorWide,
		high: doorHigh,
		leaves: 1,
		open: { right: own.doorOpen, ...(own.doors === "both" && { left: 0 }) },
		stuff: own.doorStuff,
	};
	const end = {
		stuff: own.wallStuff,
		high: 1.8,
		filled: own.ribStuff,
		ways: [],
	};
	return {
		vehicle: "wagon",
		shell: {
			long,
			section,
			windows: {
				at: [],
				wide: 0.5,
				low: 1,
				high: 1.4,
				round: 0,
				deep: 0.05,
				taper: 0,
				rim: 0,
				frame: own.ribStuff,
				blind: "canvas",
			},
			doors: own.doors === "none" ? [] : [door],
			ends: [end, end],
			floor: own.floorStuff,
			line: "foot",
		},
		items,
		light: {
			at: Array.from({ length: own.lamps }, (_, i): V => [
				0,
				overAt(section, 0) - 0.14,
				((i + 0.5) / own.lamps - 0.5) * long,
			]),
			round: 0.13,
			colour: [1, 0.86, 0.66],
			much: own.lamps ? 0.8 : 0,
		},
		aisles: [0],
		told,
	};
}

/** A size that goods come in: [wide, deep, high], as [least, most]. */
const sizes = {
	crates: { kinds: ["boards", "slats"], wide: [0.55, 0.95], high: [0.4, 0.75] },
	cartons: {
		kinds: ["carton", "carton", "plastic"],
		wide: [0.36, 0.62],
		high: [0.26, 0.46],
	},
} as const;

/** Stacks along both walls, from the ends towards the door: nothing stands before that, nor in the middle. */
function loaded(
	own: WagonValues,
	{
		long,
		half,
		inner,
		spring,
		doorWide,
		shelved,
		walls,
	}: {
		long: number;
		half: number;
		inner: number;
		spring: number;
		doorWide: number;
		shelved: boolean;
		walls: (s: 1 | -1) => readonly (readonly [number, number])[];
	},
	chance: () => number,
): Item[] {
	const { load } = own;
	if (load === "none" || own.fill <= 0) return [];
	const items: Item[] = [];
	const between = ([a, b]: readonly [number, number]) => a + (b - a) * chance();
	const kindOf = () =>
		load === "mixed"
			? (["crates", "crates", "cartons", "barrels"] as const)[
					Math.floor(chance() * 4)
				]!
			: load;
	const box = (
		goods: "crates" | "cartons",
		most: readonly [wide: number, deep: number, high: number],
	) => {
		const of = sizes[goods];
		const kind = of.kinds[Math.floor(chance() * of.kinds.length)]!;
		const wide = Math.min(most[0], between(of.wide));
		const deep = Math.min(most[1], wide * (0.7 + 0.35 * chance()));
		return {
			kind,
			wide: +wide.toFixed(2),
			deep: +deep.toFixed(2),
			high: +Math.min(most[2], between(of.high)).toFixed(2),
		};
	};
	/** Its foot is at `up`; it stands with its side to the wall, `z` is its middle. */
	const put = (
		s: number,
		z: number,
		up: number,
		own_: ReturnType<typeof box>,
		from: number,
	) => {
		items.push({
			is: "crate",
			asked: own_,
			at: [s * (half - from - own_.deep / 2), up, z],
			turn: (-s * Math.PI) / 2,
		});
	};
	/** What stands out of the wall is behind the goods. */
	const back = !shelved
		? inner + 0.01
		: own.ribs
			? 0.075
			: own.rails
				? 0.05
				: 0.03;
	const deepest = shelved
		? SHELF.deep - 0.04 - back
		: Math.min(1.1, half - inner - FREE / 2);
	const barrelAt = (
		s: number,
		z: number,
		up: number,
		[wide, high]: readonly [number, number],
	): Item => ({
		is: "barrel",
		asked: {
			wide: +wide.toFixed(2),
			high: +high.toFixed(2),
			belly: 0.17,
			hoops: "iron",
			wood: "oak",
		},
		at: [s * (half - back - wide / 2), up, z],
		turn: chance() * 6,
	});
	/** On shelves there are small ones of what it is loaded with, and parcels where that is of all kinds. */
	const small = load === "mixed" ? "cartons" : load;
	/** How high it is loaded: a stack at an end is higher than one by the door. */
	const top = 0.35 + own.fill * (spring - 0.75);
	for (const s of [1, -1] as const) {
		if (shelved)
			for (const [from, to] of walls(s))
				for (const up of SHELF.up) {
					const room = Math.min(SHELF.room, spring - up - 0.02);
					let z = from + 0.12;
					while (z < to - 0.5) {
						if (chance() >= own.fill * 1.2) {
							z += 0.35;
							continue;
						}
						let wide = 0.3 + 0.06 * chance();
						if (small === "barrels")
							items.push(barrelAt(s, z + wide / 2, up, [wide, room - 0.04]));
						else {
							const one = box(small, [0.5, deepest, room]);
							put(s, z + one.wide / 2, up, one, back);
							wide = one.wide;
						}
						z += wide + 0.02 + 0.08 * chance();
					}
				}
		// (Behind a wall without a door goods stand along all of it, but one gets to the door opposite.)
		for (const e of [-1, 1] as const) {
			let z = 0.06;
			const free =
				long / 2 - doorWide / 2 - (own.doors === "none" ? -doorWide / 2 : 0.12);
			while (true) {
				const goods = kindOf();
				if (goods === "barrels") {
					const wide = shelved
						? deepest - 0.05 * chance()
						: 0.52 + 0.1 * chance();
					if (z + wide > free) break;
					if (z < free * (0.25 + own.fill)) {
						const middle = e * (long / 2 - z - wide / 2);
						const high = +Math.min(0.9, wide * 1.4).toFixed(2);
						items.push(barrelAt(s, middle, 0, [wide, high]));
						if (!shelved && own.fill > 0.75 && 2 * high < spring - 0.3)
							items.push(barrelAt(s, middle, high, [wide, high]));
					}
					z += wide + 0.05;
					continue;
				}
				const most: [number, number, number] = [
					free - z,
					deepest,
					shelved ? SHELF.up[0] - 0.08 : 0.8,
				];
				if (most[0] < sizes[goods].wide[0]) break;
				const first = box(goods, most);
				const middle = e * (long / 2 - z - first.wide / 2);
				if (z < free * (0.25 + own.fill) && chance() < 0.55 + own.fill * 0.5) {
					let up = 0;
					let last = first;
					put(s, middle, 0, first, back);
					up += first.high;
					while (!shelved && up < top) {
						// (What is on top is no larger than what bears it.)
						const next = box(goods, [
							last.wide,
							last.deep,
							Math.min(0.8, spring - 0.2 - up),
						]);
						if (next.high < 0.2 || next.wide < 0.26) break;
						put(
							s,
							middle + (last.wide - next.wide) * (chance() - 0.5) * 0.8,
							up,
							next,
							back,
						);
						up += next.high;
						last = next;
					}
				}
				z += first.wide + 0.03 + 0.1 * chance() * (1 - own.fill);
			}
		}
	}
	return items;
}
