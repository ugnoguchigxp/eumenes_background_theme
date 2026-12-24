/** One building as numbers, before it is a shape: which floors lie where, what it is clad in, what stands on its roof. */
import { randomOf } from "../random";
import { mix } from "../vector";
import { skins, skinNames, type Form, type SkinName, type Use } from "./kinds";
import {
	areaOf,
	backAt,
	deepOf,
	drawnBack,
	linesOf,
	sides,
	towerOn,
	WALL,
	WALL_FLOORS,
	wideOf,
	within,
	yardAt,
	type Ground,
	type Plate,
	type Side,
} from "./law";
import { check } from "./limits";
import { drawn, storeys } from "./tables";

/** A piece of ground, and what is wanted on it. */
export type Lot = Ground & {
	/** 1974 to 2016. */
	year: number;
	/** As many as the law and the ground have room for, if not all. */
	floors: number;
	use: Use;
	/** If one is wanted, and not whichever suits the lot and the year. */
	form?: Form;
	skin?: SkinName;
};

/** Floors that lie right over one another, from the one numbered `from` up to but not `to`; the ground floor is 0. */
export type Tier = Plate & { from: number; to: number };
/** What ends it at the top: a house for its machines, a screen round them, a slope, or water tanks. */
export type Crown = {
	kind: "house" | "screen" | "slope" | "tanks";
	high: number;
};
export type Building = Ground & {
	year: number;
	use: Use;
	form: Form;
	skin: SkinName;
	floors: number;
	/** Metres from the street to the first floor, and from each floor to the next. */
	ground: number;
	storey: number;
	/** Metres from one upright of its front to the next. */
	bay: number;
	tiers: Tier[];
	crown: Crown;
	/** Homes with balconies. */
	balconies: boolean;
	seed: number;
};

/** How high above the street a floor lies; the one after the last is the roof. */
export const levelOf = (
	{ ground, storey }: Pick<Building, "ground" | "storey">,
	floor: number,
) => (floor ? ground + (floor - 1) * storey : 0);
export const highOf = (building: Building) =>
	levelOf(building, building.floors);
/** Floor area, as a multiple of the lot's. */
export const ratioOf = ({ tiers, width, depth }: Building) =>
	tiers.reduce((sum, tier) => sum + areaOf(tier) * (tier.to - tier.from), 0) /
	(width * depth);

/** Of a floor of each use: its area, and how deep it is from window to window, at the most. */
const plans = {
	home: { area: 1100, deep: 25 },
	hotel: { area: 1000, deep: 22 },
	office: { area: 3200, deep: 48 },
} as const satisfies Record<Use, { area: number; deep: number }>;
/** Metres across that a floor has at the least, and how many times higher than that a tower gets. */
const ACROSS = 7;
const SLENDER = 18;

type Heights = Pick<Building, "ground" | "storey">;
type Wanted = Lot & Heights;

const acrossOf = (plate: Plate) => Math.min(wideOf(plate), deepOf(plate));
/** The least that has to be across on this lot: a narrow one is built up from side to side. */
const leastOn = ({ width }: Ground) => Math.min(ACROSS, width);

/** What may stand of floors up to `to` under the plane that leans back from the streets, or as far off them as `back` says. */
function under(
	lot: Wanted,
	to: number,
	back: (street: number) => number = (street) =>
		backAt(street, levelOf(lot, to), to),
): Plate {
	const top = levelOf(lot, to);
	const off = (side: Side) => {
		const street = lot.streets[side];
		if (street) return back(street);
		return side === "back" ? yardAt(lot, lot.use === "home", top) : 0;
	};
	return within(lot, {
		front: off("front"),
		back: off("back"),
		left: off("left"),
		right: off("right"),
	});
}
/** How many floors may stand right at the street. */
function wallOf(lot: Wanted) {
	let floors = Math.min(lot.floors, WALL_FLOORS);
	while (floors > 1 && levelOf(lot, floors) > WALL) floors--;
	return floors;
}
const same = (a: Plate, b: Plate) =>
	a.x0 === b.x0 && a.x1 === b.x1 && a.z0 === b.z0 && a.z1 === b.z1;
/** Puts floors on top, one tier with those below where they lie alike. */
function put(tiers: Tier[], plate: Plate, from: number, to: number) {
	const last = tiers.at(-1);
	if (last && same(last, plate)) last.to = to;
	else tiers.push({ ...plate, from, to });
}

/** Floors at the street, `floors` of them or the ground floor alone: it takes all of the lot, those above it keep off the yard. */
function foot(lot: Wanted, floors: number, back?: (street: number) => number) {
	const tiers: Tier[] = [];
	put(tiers, under(lot, 1), 0, 1);
	const plate = under(lot, floors, back);
	if (floors > 1 && acrossOf(plate) >= leastOn(lot))
		put(tiers, plate, 1, floors);
	return tiers;
}
/** Floors that draw back every `least` of them or more, for as long as there is room: twice at the most, more was the way of the law before this one. */
function steps(lot: Wanted, least: number) {
	const wall = wallOf(lot);
	const rise = Math.max(least, Math.ceil((lot.floors - wall) / 2));
	const tiers = foot(lot, wall);
	if (tiers.at(-1)!.to < wall) return tiers;
	for (let from = wall; from < lot.floors; from += rise) {
		const to = Math.min(lot.floors, from + rise);
		const plate = under(lot, to);
		if (acrossOf(plate) < leastOn(lot)) break;
		put(tiers, plate, from, to);
	}
	return tiers;
}
/** One wall along the street as high as its row has them, and what is higher drawn back once. */
function row(lot: Wanted, pick: number) {
	const lines = linesOf(lot);
	/** The most floors that stay under so many metres. */
	const upTo = (high: number) => {
		let floors = lot.floors;
		while (floors > 1 && levelOf(lot, floors) > high + 1e-9) floors--;
		return floors;
	};
	for (const [i, [least, most, all]] of lines.entries()) {
		const floors = upTo(all);
		if (floors < lot.floors && i < lines.length - 1) continue;
		const high = upTo(most);
		if (high === floors) return foot(lot, floors, () => 0);
		let low = high;
		while (low > 1 && levelOf(lot, low - 1) >= least) low--;
		// (No floor of this house ends where this row's walls do.)
		if (levelOf(lot, low) < least) continue;
		// Most go nearly as high as they may.
		const wall = low + Math.floor((high - low + 1) * Math.sqrt(pick));
		const tiers = foot(lot, wall, () => 0);
		const plate = under(lot, floors, drawnBack);
		if (tiers.at(-1)!.to === wall && acrossOf(plate) >= leastOn(lot))
			put(tiers, plate, wall, floors);
		return tiers;
	}
	return null;
}
/** A tower, on a base of `low` floors or, of 0, right on its plaza. */
function tower(lot: Wanted, low: number, lean: number, full: number) {
	const { area, deep } = plans[lot.use];
	// (Something of it has to stand above its base.)
	const base = Math.min(low, wallOf(lot), lot.floors - 1);
	const plate = towerOn(
		lot,
		lot.use === "home",
		base > 0,
		{ area: area * full, deep },
		leastOn(lot),
		lean,
	);
	if (!plate) return null;
	const tiers = base ? foot(lot, base) : [];
	const from = tiers.at(-1)?.to ?? 0;
	let floors = lot.floors;
	while (floors > from + 1 && levelOf(lot, floors) > acrossOf(plate) * SLENDER)
		floors--;
	put(tiers, plate, from, floors);
	return tiers;
}

/** One of several, each as likely as its number says. */
export function weighed<T>(
	all: readonly (readonly [T, number])[],
	u: number,
): T {
	let left = u * all.reduce((sum, [, often]) => sum + often, 0);
	for (const [one, often] of all) {
		left -= often;
		if (left < 0) return one;
	}
	return all.findLast(([, often]) => often > 0)![0];
}

/** The forms that suit a lot, and how often each is taken. What is not high fills its lot; of the first years many a tower stands on a plaza. */
function formsOf(lot: Wanted): readonly (readonly [Form, number])[] {
	const roomy = Math.min(lot.width, lot.depth) >= 28 && lot.width >= 30;
	const plaza = !roomy ? 0 : lot.year < 1990 ? 1.6 : 0.25;
	// Rows were first held to a line in the early eighties. (What goes through its block would be too deep a house.)
	const rows = lot.year >= 1985 && !(lot.streets.back && lot.depth > 36);
	return [
		["wall", rows ? 5 : 0],
		["steps", lot.floors < 20 ? 2.4 : 1],
		["tower", 1.1],
		["plaza", plaza],
	];
}

/**
 * The building these values and this seed make. Its floors lie within what the law lets stand there (./law.ts); there
 * are fewer of them than asked for where the ground has no room for more.
 */
export function building(lot: Lot, seed: number): Building {
	check(lot, seed);
	const { width, depth, streets, year, use } = lot;
	const random = randomOf(seed, 1);
	const mean = drawn(storeys[use], random());
	// The ground floor is the highest, and the few above it in a low house give up little for it.
	const above = lot.floors - 1;
	const more = mean * Math.min(mix(0.3, 0.6, random()), 0.08 * above);
	const wanted: Wanted = {
		...lot,
		ground: above ? mean + more : mean * 1.2,
		storey: above ? mean - more / above : mean,
	};
	const [lean, full, rise, low, pick] = [
		random(),
		mix(0.45, 1, random()),
		3 + Math.floor(random() * 4),
		3 + Math.floor(random() * (WALL_FLOORS - 2)),
		random(),
	];
	const made: Record<Form, () => Tier[] | null> = {
		low: () => steps(wanted, 2),
		steps: () => steps(wanted, rise),
		wall: () => row(wanted, pick),
		tower: () => tower(wanted, low, lean, full),
		plaza: () => tower(wanted, 0, lean, full),
	};
	const floorsOf = (tiers: Tier[] | null) => tiers?.at(-1)?.to ?? 0;
	const chance = random();
	let form: Form;
	let tiers: Tier[] | null;
	if (lot.form) {
		form = lot.form;
		tiers = made[form]();
	} else if (lot.floors <= WALL_FLOORS) {
		form = "low";
		tiers = made.low();
	} else {
		// Whatever has room for all of the floors; if nothing has, whatever has room for the most.
		const could = formsOf(wanted)
			.filter(([, often]) => often > 0)
			.map(([one, often]) => ({ one, often, tiers: made[one]() }));
		const most = Math.max(...could.map(({ tiers }) => floorsOf(tiers)));
		const best = could.filter(({ tiers }) => floorsOf(tiers) === most);
		const chosen = weighed(
			best.map((own) => [own, own.often] as const),
			chance,
		);
		form = chosen.one;
		tiers = chosen.tiers;
	}
	if (!tiers)
		throw new RangeError(
			`the lot has no room for a ${form}: ${width} by ${depth} metres (a wider or deeper lot, or another form)`,
		);
	const own =
		lot.skin ??
		weighed(
			skinNames.map((name) => {
				const { years, often } = skins[name];
				const [first, last] = years;
				return [name, year >= first && year <= last ? often[use] : 0] as const;
			}),
			random(),
		);
	const { bay } = skins[own];
	const floors = floorsOf(tiers);
	return {
		width,
		depth,
		streets: Object.fromEntries(
			sides.flatMap((side) => (streets[side] ? [[side, streets[side]]] : [])),
		),
		year,
		use,
		form,
		skin: own,
		floors,
		ground: wanted.ground,
		storey: wanted.storey,
		bay: mix(bay[0], bay[1], random()),
		tiers,
		crown: crownOf(use, own, floors, acrossOf(tiers.at(-1)!), random),
		balconies: use === "home" && own !== "grid" && random() < 0.45,
		seed,
	};
}

function crownOf(
	use: Use,
	skin: SkinName,
	floors: number,
	across: number,
	random: () => number,
): Crown {
	const [which, much] = [random(), random()];
	if (floors < 10) return { kind: "house", high: mix(2.8, 3.8, much) };
	// (A tank's legs need a house of four metres under them.)
	if (skin === "brick" && which < 0.6 && across >= 10)
		return { kind: "tanks", high: mix(3.2, 4.5, much) };
	if (floors > 24 && across > 14 && which > (use === "office" ? 0.86 : 0.94))
		return { kind: "slope", high: across * mix(0.45, 0.8, much) };
	if (which < 0.55) return { kind: "screen", high: mix(5, 10, much) };
	return { kind: "house", high: mix(4.5, 9, much) };
}
