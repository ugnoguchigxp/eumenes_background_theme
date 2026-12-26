/** The inside of a train that people travel in: how they sit differs with the train, and so does what they hold on to. */
import { type End, overAt, type SideDoor } from "../../algorithms/cabins";
import { randomOf } from "../../algorithms/random";
import type { V } from "../../algorithms/vector";
import type { RoomStuff } from "../../parts/rooms/kinds";
import { across, behind } from "./across";
import type { CabinPlan, Item, Rgb } from "./kinds";
import { car, PAST } from "./sections";
import type { CoachValues } from "./values";

/** Metres of an aisle at the least. */
const AISLE = 0.5;
/** Metres that each has on a seat along a wall, how deep that is, and how far it is from the wall to its front. */
const [EACH, DEEP] = [0.46, 0.48] as const;
const LONG_DEPTH = DEEP + 0.1;
/** Such a seat is no longer than this in one piece. */
const LONGEST = 4.6;
/** A bench of a box: how deep it is from its back to its knees, and how much room there is between two. */
const BOX = { deep: 0.45, all: 0.56, knees: 0.42 } as const;
/** How high a door is, and how far a seat keeps from it. */
const [DOOR, BESIDE] = [1.86, 0.1] as const;
/** How high racks are fixed to the wall, and how high the bars are that straps hang on. */
const [RACK, BAR] = [1.72, 1.98] as const;
/** So many straps hang on one bar at the most. */
const MOST = 16;
const tints: Record<CoachValues["tint"], Rgb> = {
	white: [0.98, 0.97, 0.92],
	warm: [1, 0.82, 0.6],
};

/** A length of the side between two doors, or between a door and an end. */
type Stretch = { from: number; to: number; ends: readonly [boolean, boolean] };

export function coachPlan(own: CoachValues, seed: number): CabinPlan {
	const chance = randomOf(seed, 67);
	const told: string[] = [];
	const { long } = own;
	const items: Item[] = [];

	// Its doors are as far from one another as twice from an end, and slide open into the wall beside them.
	const slides = own.doorWide >= 1 ? 2 : 3;
	const least = Math.max(own.doorWide + 0.7, own.doorWide * slides);
	const doorCount = Math.min(own.doors, Math.floor(long / least));
	if (doorCount < own.doors)
		told.push(
			`there is room for ${doorCount} doors on a side, not for ${own.doors}`,
		);
	const doorAt = Array.from(
		{ length: doorCount },
		(_, i) => ((i + 0.5) / doorCount - 0.5) * long,
	);
	const stops = [
		-long / 2,
		...doorAt.flatMap((at) => [at - own.doorWide / 2, at + own.doorWide / 2]),
		long / 2,
	];
	const stretches = Array.from(
		{ length: stops.length / 2 },
		(_, i): Stretch => ({
			from: stops[i * 2]!,
			to: stops[i * 2 + 1]!,
			ends: [i > 0, i < doorCount],
		}),
	);

	/** Under a rack a window ends lower, and it is within the upright part of the wall. */
	const most = (own.racks === "none" ? 1.84 : RACK - 0.02) - PAST;
	const low = own.windowLow;
	const top = Math.min(most, low + own.windowHigh);
	const section = car({
		...own,
		windows: [low, top],
		cove: own.lights === "cove",
		wall: own.wallStuff,
		ceiling: own.ceilingStuff,
	});

	const sat = seated(own, stretches, told);
	items.push(...sat.items);
	const { aisle } = sat;

	const overhead = {
		own,
		stretches,
		section,
		aisle,
		long,
		told,
		alongWalls: sat.alongWalls,
	};
	items.push(
		...held(overhead),
		...racked(overhead),
		...lit(overhead),
		...above(overhead, chance, doorAt),
	);

	const doors = doorAt.map((at): SideDoor<RoomStuff> => ({
		at,
		wide: own.doorWide,
		high: DOOR,
		leaves: own.doorWide >= 1 ? 2 : 1,
		open: { left: 0, right: own.doorOpen },
		stuff: own.doorStuff,
		glass: [0.88, 1.68],
	}));
	const glazed = windowsIn(own, stretches, sat.rows);
	const lights = Math.min(8, Math.max(2, Math.round(long / 2.2)));
	const end: End<RoomStuff> = {
		stuff: own.wallStuff,
		high: 1.84,
		filled: own.doorStuff,
		ways:
			own.gangway === "none"
				? []
				: [
						{
							at: aisle.at,
							wide: 0.74,
							is: "slide",
							open: own.gangway === "open" ? 1 : 0,
						},
					],
	};
	return {
		vehicle: "coach",
		shell: {
			long,
			section,
			windows: {
				at: glazed.at.map((z) => ({
					z,
					blind:
						own.blinds &&
						Math.min(1, Math.max(0, own.blinds * (0.4 + 1.2 * chance()))),
				})),
				wide: glazed.wide,
				low,
				high: top,
				round: 0.05,
				deep: 0.06,
				taper: 0.006,
				rim: 0.03,
				frame:
					own.frameStuff === "walnut" ||
					own.frameStuff === "oak" ||
					own.frameStuff === "cedar"
						? own.frameStuff
						: "alu",
				blind: "canvas",
			},
			doors,
			ends: [end, end],
			floor: own.floorStuff,
			line: "foot",
		},
		items,
		light: {
			at: Array.from({ length: lights }, (_, i): V => [
				0,
				own.high - 0.16,
				((i + 0.5) / lights - 0.5) * long,
			]),
			round: own.lights === "covers" ? 0.16 : 0.3,
			colour: tints[own.tint],
			much: { strips: 0.95, covers: 0.8, cove: 0.75 }[own.lights],
		},
		aisles: [aisle.at],
		told,
	};
}

type Seated = {
	items: Item[];
	aisle: { at: number; half: number };
	/** Where rows of seats are, for windows to go by them. */
	rows: { at: number; each: number } | undefined;
	/** Whether there are seats along the walls between those doors. */
	alongWalls: (stretch: Stretch) => boolean;
};
function seated(
	own: CoachValues,
	stretches: readonly Stretch[],
	told: string[],
): Seated {
	const half = own.wide / 2;
	const { seats } = own;
	const items: Item[] = [];
	const inner = half - LONG_DEPTH - 0.006;
	const none: Seated = {
		items,
		aisle: { at: 0, half: inner },
		rows: undefined,
		alongWalls: () => true,
	};
	if (seats === "none") return { ...none, alongWalls: () => false };
	const bench = { cover: own.cover, frame: own.frameStuff, places: own.places };
	/** A seat along both walls from there to there, in pieces, as many places long as there is room for. */
	const alongWall = (from: number, to: number, ends: string, foot: string) => {
		const edge = ends === "none" || ends === "pipe" ? 0 : 0.06;
		const most = Math.floor((LONGEST - edge) / EACH + 1e-6);
		let places = Math.floor((to - from - edge + 1e-6) / EACH);
		while (places * EACH + Math.ceil(places / most) * edge > to - from + 1e-6)
			places--;
		if (places < 1) return;
		const pieces = Math.ceil(places / most);
		const middle = (from + to) / 2;
		let at = middle - (places * EACH + edge * pieces) / 2;
		for (let i = 0; i < pieces; i++) {
			const many = Math.floor(places / pieces) + Number(i < places % pieces);
			const wide = many * EACH + edge;
			for (const s of [1, -1])
				items.push({
					is: "carbench",
					asked: {
						...bench,
						wide: +Math.max(0.5, wide).toFixed(3),
						deep: DEEP,
						back: 0.42,
						ends,
						foot,
					},
					at: [s * (half - LONG_DEPTH / 2 - 0.05 - 0.004), 0, at + wide / 2],
					turn: (-s * Math.PI) / 2,
				});
			at += wide;
		}
	};
	const free = own.wide - 0.012;
	if (seats === "rows") {
		const arm = 0.046;
		const side = across(
			own.layout,
			free,
			[own.seatWide, 0.41],
			AISLE,
			(many, each) => many * (each + arm) + arm,
		);
		if (side.fewer) told.push(side.fewer);
		if (side.slimmer) told.push(side.slimmer);
		const [aisle] = side.aisles;
		/** Seats that face each other need room for the knees of both. */
		const pairs = own.facing === "pairs";
		const pitch = Math.max(own.pitch, pairs ? 0.92 : 0.78);
		if (pitch > own.pitch + 1e-6)
			told.push(
				`rows that face each other are ${pitch.toFixed(2)} apart at the least`,
			);
		const { recline, table } = behind(pitch, own, told, pairs);
		const reach = Math.max(0.36 + recline * 0.32, table === "open" ? 0.56 : 0);
		let rows: Seated["rows"];
		for (const { from, to } of stretches) {
			const room = to - from - 2 * BESIDE;
			let many = Math.floor((room - reach - 0.5) / pitch + 1e-6) + 1;
			if (pairs) many -= many % 2;
			if (room < reach + 0.5 || many < 1) continue;
			const used = (many - 1) * pitch;
			const lead = own.facing === "away" ? 0.45 : reach;
			const start = from + BESIDE + lead + (room - used - reach - 0.45) / 2;
			rows ??= { at: start, each: pitch };
			for (let i = 0; i < many; i++) {
				const away = pairs ? i % 2 === 1 : own.facing === "away";
				for (const { at, many: across_ } of side.blocks)
					items.push({
						is: "rowseat",
						asked: {
							across: across_,
							each: +side.each.toFixed(3),
							recline,
							padding: "full",
							arms: "slim",
							foot: "turning",
							table,
							screen: 0,
							rest: "bar",
							cover: own.cover,
							linen: "cotton",
							shell:
								own.frameStuff === "white-body" ||
								own.frameStuff === "beige-plastic"
									? own.frameStuff
									: "grey-body",
						},
						at: [at, 0, start + i * pitch],
						turn: away ? Math.PI : 0,
					});
			}
		}
		if (!items.length) told.push("no row of seats has room between the doors");
		return {
			items,
			aisle: { at: aisle!.at, half: aisle!.wide / 2 },
			rows,
			alongWalls: () => false,
		};
	}
	if (seats === "long") {
		for (const { from, to } of stretches)
			alongWall(from + BESIDE, to - BESIDE, own.ends, "wall");
		if (!items.length) told.push("no seat has room between the doors");
		return none;
	}

	const side = across(own.layout, free, [0.48, 0.45], AISLE, (many, each) =>
		Math.max(0.5, many * each),
	);
	if (side.fewer) told.push(side.fewer);
	const [aisle] = side.aisles;
	const least = 2 * BOX.all + BOX.knees;
	const pitch = Math.max(own.pitch, least);
	if (pitch > own.pitch + 1e-6)
		told.push(`boxes of seats are ${least.toFixed(2)} long at the least`);
	/** Short seats along the wall are next to doors alone: three places at the most. */
	const byDoor = seats === "mixed" ? 2 * EACH + 0.02 : 0;
	const short = new Set<Stretch>();
	for (const stretch of stretches) {
		const { from, to, ends } = stretch;
		const [a, b] = [from + BESIDE, to - BESIDE];
		const room = b - a - byDoor * (Number(ends[0]) + Number(ends[1]));
		const many = Math.floor(room / pitch + 1e-6);
		if (many < 1) {
			short.add(stretch);
			alongWall(a, b, own.ends, "box");
			continue;
		}
		if (byDoor && ends[0]) alongWall(a, a + byDoor, own.ends, "box");
		if (byDoor && ends[1]) alongWall(b - byDoor, b, own.ends, "box");
		const middle =
			(a +
				(byDoor && ends[0] ? byDoor : 0) +
				b -
				(byDoor && ends[1] ? byDoor : 0)) /
			2;
		for (let i = 0; i < many; i++) {
			const z = middle + (i - (many - 1) / 2) * pitch;
			for (const s of [-1, 1])
				for (const { at, wide } of side.blocks)
					items.push({
						is: "carbench",
						asked: {
							...bench,
							wide: +wide.toFixed(3),
							deep: BOX.deep,
							back: 0.72,
							ends: "none",
							foot: "box",
						},
						// (Its back is at the end of the box, its front looks into that.)
						at: [at, 0, z + s * (pitch / 2 - BOX.deep / 2 - 0.105)],
						turn: s > 0 ? Math.PI : 0,
					});
		}
	}
	// (With boxes some long seats are to be expected, but then not nothing else.)
	if (short.size === stretches.length || (seats === "box" && short.size))
		told.push(
			`boxes of seats have no room between ${short.size === stretches.length ? "the" : "some"} doors: what fits there are long seats`,
		);
	return {
		items,
		aisle: { at: aisle!.at, half: aisle!.wide / 2 },
		rows: undefined,
		alongWalls: (stretch) => short.has(stretch),
	};
}

/** Windows: over rows one for each, or for two; else as many as there is room for between the doors. */
function windowsIn(
	own: CoachValues,
	stretches: readonly Stretch[],
	rows: Seated["rows"],
) {
	const gap = 0.12;
	const roomIn = ({ from, to }: Stretch) => to - from - 0.16;
	const rooms = stretches.map(roomIn).filter((room) => room > 0.42);
	/** All of them are as wide as the narrowest has to be. */
	if (rows) {
		const wide = Math.min(own.windowWide, ...rooms);
		const each =
			rows.each * Math.max(1, Math.ceil((wide + gap - 0.02) / rows.each));
		const at = stretches.flatMap((stretch) => {
			const room = roomIn(stretch);
			if (room <= 0.42) return [];
			const many = Math.floor((room + each - wide) / each + 1e-6);
			return Array.from(
				{ length: many },
				(_, i) => (stretch.from + stretch.to) / 2 + (i - (many - 1) / 2) * each,
			);
		});
		return { at, wide };
	}
	const countOf = (room: number) =>
		Math.max(1, Math.round((room + gap) / (own.windowWide + gap)));
	const wide = Math.min(
		own.windowWide,
		...rooms.map((room) => (room + gap) / countOf(room) - gap),
	);
	const at = stretches.flatMap((stretch) => {
		const { from, to } = stretch;
		const room = roomIn(stretch);
		if (room <= 0.42) return [];
		const many = countOf(room);
		const each = (room + gap) / many;
		return Array.from(
			{ length: many },
			(_, i) => (from + to) / 2 + (i - (many - 1) / 2) * each,
		);
	});
	return { at, wide: Math.max(0.3, wide) };
}

type Overhead = {
	own: CoachValues;
	stretches: readonly Stretch[];
	section: ReturnType<typeof car>;
	aisle: Seated["aisle"];
	alongWalls: Seated["alongWalls"];
	long: number;
	told: string[];
};
const round = (n: number) => +n.toFixed(3);

/** The straps and the poles. */
function held({
	own,
	stretches,
	section,
	aisle,
	alongWalls,
	told,
}: Overhead): Item[] {
	const items: Item[] = [];
	const half = own.wide / 2;
	/** Over the knees of those who sit along the wall, or along both sides of the aisle. */
	const byWall = own.seats === "long" || own.seats === "none";
	const lines = byWall
		? [-(half - LONG_DEPTH - 0.04), half - LONG_DEPTH - 0.04]
		: [aisle.at - aisle.half + 0.03, aisle.at + aisle.half - 0.03];
	const bars = (from: number, to: number) => {
		const room = to - from - 0.04;
		if (room < 0.3) return;
		/** (No bar is longer than that, nor are there more straps on it.) */
		const pieces = Math.ceil(room / Math.min(4.8, MOST * own.strapEach));
		const wide = room / pieces;
		for (const x of lines) {
			const over = overAt(section, x);
			for (let i = 0; i < pieces; i++)
				items.push({
					is: "strap",
					asked: {
						wide: round(wide - 0.004),
						many: Math.min(MOST, Math.max(1, Math.round(wide / own.strapEach))),
						high: round(Math.min(1.2, Math.max(0.3, over - own.strapLow))),
						bar: round(Math.max(0.03, over - BAR)),
						ring: own.ring,
						stuff: own.ringStuff,
						band: own.bandStuff,
						metal: own.metalStuff === "alu" ? "steel" : own.metalStuff,
					},
					at: [
						x,
						round(over - Math.min(1.2, Math.max(0.3, over - own.strapLow))),
						from + 0.02 + (i + 0.5) * wide,
					],
					turn: Math.PI / 2,
				});
		}
	};
	if (own.straps === "seats" || own.straps === "all")
		for (const { from, to } of stretches) bars(from, to);
	if (own.straps === "doors" || own.straps === "all")
		for (const [i, { to }] of stretches.entries()) {
			const next = stretches[i + 1];
			if (next) bars(to, next.from);
		}
	if (own.straps === "doors" && stretches.length < 2)
		told.push("without doors there are no straps before them");

	const pole = (x: number, z: number) =>
		items.push({
			is: "pole",
			stuff: own.metalStuff,
			from: [x, 0, z],
			to: [x, overAt(section, x), z],
			thick: 0.034,
		});
	const all = own.poles === "all";
	if (own.poles === "doors" || all) {
		for (const stretch of stretches) {
			/** It stands where the seat next to the door ends. */
			const x =
				byWall || own.seats === "mixed" || alongWalls(stretch)
					? half - LONG_DEPTH - 0.03
					: half - 0.16;
			for (const s of [-1, 1]) {
				if (stretch.ends[0]) pole(s * x, stretch.from + 0.05);
				if (stretch.ends[1]) pole(s * x, stretch.to - 0.05);
			}
		}
		if (stretches.length < 2)
			told.push("without doors there are no poles before them");
	}
	if (own.poles === "seats" || all) {
		if (byWall)
			for (const { from, to } of stretches) {
				const many = Math.floor((to - from) / 1.5);
				for (let i = 1; i <= many; i++)
					for (const s of [-1, 1])
						pole(
							s * (half - LONG_DEPTH - 0.03),
							from + ((to - from) * i) / (many + 1),
						);
			}
		else
			told.push("poles before the seats stand by seats along the walls alone");
	}
	return items;
}

/** The racks: along the walls, but for the doors, also where nobody sits under them. */
function racked({ own, stretches }: Overhead): Item[] {
	if (own.racks === "none") return [];
	const deep = own.seats === "rows" ? 0.42 : 0.36;
	return stretches.flatMap(({ from, to }): Item[] => {
		const room = to - from - 0.12;
		if (room < 0.4) return [];
		const pieces = Math.ceil(room / 4.8);
		const wide = room / pieces;
		return Array.from({ length: pieces }, (_, i) =>
			[1, -1].map((s): Item => ({
				is: "luggagerack",
				asked: {
					wide: round(wide),
					deep,
					kind: own.racks,
					metal: own.metalStuff,
				},
				at: [
					s * (own.wide / 2 - deep / 2 - 0.002),
					RACK,
					from + 0.06 + (i + 0.5) * wide,
				],
				turn: (-s * Math.PI) / 2,
			})),
		).flat();
	});
}

/** Where round lamps are along the ceiling. */
const coversOf = ({ lights, long }: CoachValues) => {
	const many = lights === "covers" ? Math.max(2, Math.round(long / 2)) : 0;
	return Array.from(
		{ length: many },
		(_, i) => ((i + 0.5) / many - 0.5) * long,
	);
};

/** The lamps that one sees. */
function lit({ own, section, long }: Overhead): Item[] {
	if (own.lights === "cove") return [];
	if (own.lights === "covers")
		return coversOf(own).map((z): Item => ({
			is: "lamp",
			asked: {
				kind: "flush",
				wide: 0.32,
				high: 0.1,
				stuff: own.metalStuff === "brass" ? "brass" : "white-metal",
			},
			at: [0, own.high - 0.1, z],
			turn: 0,
		}));
	const x = Math.min(0.62, own.wide / 2 - 0.55);
	const over = overAt(section, x);
	const each = 1.24;
	const many = Math.max(1, Math.floor((long - 0.2) / each));
	return Array.from({ length: many }, (_, i) =>
		[-1, 1].flatMap((s): Item[] => {
			const z = (i - (many - 1) / 2) * each;
			const box = (half: number, low: number, end: number) => ({
				low: [s * x - half, over - low, z - each / 2 + end] as V,
				high: [s * x + half, over + 0.05, z + each / 2 - end] as V,
			});
			return [
				{
					is: "board",
					stuff: "white-metal",
					...box(0.075, 0.012, 0.004),
					over: true,
				},
				{
					is: "board",
					stuff: "lit-glass",
					...box(0.052, 0.03, 0.022),
					over: true,
				},
			];
		}),
	).flat();
}

/** What advertises, blows and tells of the next station. */
function above(
	{ own, section, aisle, long, told }: Overhead,
	chance: () => number,
	doorAt: readonly number[],
): Item[] {
	const items: Item[] = [];
	const prints = [
		"print-blue",
		"print-orange",
		"print-green",
		"memo",
		"card",
		"book-cloth",
	] as const;
	const covers = coversOf(own);
	/** (Between lamps a fan hangs in the middle of two.) */
	const between = covers.slice(1).map((z, i) => (z + covers[i]!) / 2);
	const fans = [
		...new Set(
			Array.from({ length: own.fans }, (_, i) => {
				const z = ((i + 0.5) / own.fans - 0.5) * long;
				return between.length
					? between.reduce((a, b) =>
							Math.abs(b - z) < Math.abs(a - z) - 1e-6 ? b : a,
						)
					: z;
			}),
		),
	];
	if (fans.length < own.fans)
		told.push(`there is room for ${fans.length} fans between the lamps`);
	for (const z of fans)
		items.push({
			is: "fan",
			stuff: own.metalStuff === "brass" ? "brass" : "white-metal",
			at: [0, own.high, z],
			wide: 0.46,
			turn: round(chance() * Math.PI),
		});
	if (own.adverts === "yes") {
		const many = Math.max(1, Math.round(long / 1.9));
		const wide =
			own.seats === "rows" || own.seats === "box"
				? 0.5
				: Math.min(0.96, own.wide - 1.6);
		/** Under a vault its rail is as high as there is room at its ends, and hangs by two rods. */
		const ceiling = Math.min(
			...[-1, 1].map((s) => overAt(section, aisle.at + (s * wide) / 2)),
		);
		const hangs = own.high - ceiling > 0.02;
		const top = ceiling - (hangs ? 0.03 : 0.05);
		for (let i = 0; i < many; i++) {
			const z = ((i + 0.5) / many - 0.5) * long + 0.21;
			if (fans.some((fan) => Math.abs(fan - z) < 0.42)) continue;
			if (covers.some((lamp) => Math.abs(lamp - z) < 0.24)) continue;
			items.push({
				is: "board",
				stuff: "alu",
				low: [aisle.at - wide / 2, top - 0.02, z - 0.008],
				high: [aisle.at + wide / 2, hangs ? top : own.high, z + 0.008],
			});
			if (hangs)
				for (const s of [-1, 1]) {
					const x = aisle.at + s * wide * 0.3;
					items.push({
						is: "pole",
						stuff: "alu",
						from: [x, top - 0.01, z],
						to: [x, overAt(section, x), z],
						thick: 0.012,
					});
				}
			const sheets = wide > 0.7 ? 2 : 1;
			for (let k = 0; k < sheets; k++) {
				const each = wide / sheets;
				const x = aisle.at - wide / 2 + (k + 0.5) * each;
				const stuff = prints[Math.floor(chance() * prints.length)]!;
				const high = 0.34;
				const foot = top - 0.02 - high;
				items.push({
					is: "board",
					stuff: "paper",
					low: [x - each / 2 + 0.008, foot, z - 0.0015],
					high: [x + each / 2 - 0.008, top - 0.02, z + 0.0015],
				});
				/** A picture, and under or over it a line or two. */
				const up = chance() < 0.5;
				const cut = high * (0.55 + 0.2 * chance());
				const [a, b] = up
					? [foot + 0.02, foot + cut]
					: [top - 0.02 - cut, top - 0.04];
				const [c, d] = up
					? [foot + cut + 0.035, foot + cut + 0.06]
					: [foot + 0.045, foot + 0.07];
				items.push(
					{
						is: "board",
						stuff,
						low: [x - each / 2 + 0.03, a, z - 0.0028],
						high: [x + each / 2 - 0.03, b, z + 0.0028],
					},
					{
						is: "board",
						stuff: "print-dark",
						low: [x - each * 0.36, c, z - 0.0028],
						high: [x + each * (0.1 + 0.25 * chance()), d, z + 0.0028],
					},
				);
			}
		}
	}
	if (own.screens === "yes")
		for (const at of doorAt) items.push(...screensOver(own, section, at));
	return items;
}

/** Two screens over a door on both sides. Their housing comes as far into the coach as the ceiling is high enough for it. */
function screensOver(
	own: CoachValues,
	section: Overhead["section"],
	at: number,
): Item[] {
	const half = own.wide / 2;
	const foot = DOOR + 0.015;
	const top = Math.min(DOOR + 0.25, own.high - 0.05);
	let front = half - 0.07;
	while (front > half - 0.6 && overAt(section, front + 0.03) < top)
		front -= 0.01;
	/** Up to there it goes back to the wall. */
	const wall = Math.min(top, overAt(section, half - 0.002));
	const w = own.doorWide / 2;
	return [-1, 1].flatMap((s): Item[] => {
		const board = (
			stuff: RoomStuff,
			[x0, x1]: readonly [number, number],
			[z0, z1]: readonly [number, number],
			[y0, y1]: readonly [number, number],
		): Item => ({
			is: "board",
			stuff,
			low: [s > 0 ? x0 : -x1, y0, z0],
			high: [s > 0 ? x1 : -x0, y1, z1],
		});
		const screens = (["lit-sky", "lit-teal"] as const).flatMap((stuff, k) => {
			const middle = at + (k ? 1 : -1) * Math.min(0.2, w / 2);
			const wide = Math.min(0.17, w / 2 - 0.02);
			const framed = (more: number, out: number) =>
				board(
					more ? "black-glass" : stuff,
					[front - out, front + 0.01],
					[middle - wide - more, middle + wide + more],
					[foot + 0.027 - more, top - 0.027 + more],
				);
			return [framed(0.012, 0.008), framed(0, 0.0095)];
		});
		return [
			board("white-body", [front, half + 0.02], [at - w, at + w], [foot, wall]),
			...(wall < top - 1e-6
				? [
						board(
							"white-body",
							[front, front + 0.03],
							[at - w, at + w],
							[wall - 0.01, top],
						),
					]
				: []),
			...screens,
		];
	});
}
