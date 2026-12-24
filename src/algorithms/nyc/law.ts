/**
 * What the city lets stand on a lot: its Zoning Resolution of 1961 as its densest districts of offices and shops
 * (C5 and C6) have it, and as those have it that keep to the line of a street, by the numbers of its sections. Lengths are metres; a lot's middle is at 0, 0 and its
 * front looks along +z.
 */
export const FOOT = 0.3048;

export const sides = ["front", "back", "left", "right"] as const;
export type Side = (typeof sides)[number];
/** How wide the street on each side is; a side without one is a neighbour's. */
export type Streets = Partial<Record<Side, number>>;
/** A floor from above. */
export type Plate = { x0: number; x1: number; z0: number; z1: number };
export type Ground = { width: number; depth: number; streets: Streets };

export const wideOf = ({ x0, x1 }: Plate) => x1 - x0;
export const deepOf = ({ z0, z1 }: Plate) => z1 - z0;
export const areaOf = (plate: Plate) => wideOf(plate) * deepOf(plate);

/** 12-10: a street from this width on is a wide one. */
const WIDE = 75 * FOOT;
const isWide = (street: number) => street >= WIDE;

/** 33-432: how high, and how many floors, a wall may stand right at the street. */
export const WALL = 85 * FOOT;
export const WALL_FLOORS = 6;
/** How far from a street the top of what is higher has to be, under a plane that leans back from it. */
export function backAt(street: number, top: number, floors: number) {
	if (top <= WALL && floors <= WALL_FLOORS) return 0;
	const [least, slope] = isWide(street) ? [15 * FOOT, 5.6] : [20 * FOOT, 2.7];
	return Math.max(least, (top - WALL) / slope);
}

/** 23-432: feet at which a wall along the street may first end, at which it has to, and at which the whole house has to. */
type Line = readonly [least: number, most: number, all: number];
/**
 * Districts that hold a new house to the line of the old ones beside it, the lowest first: R8A, R9A and R10A within
 * 100 feet of a wide street, and R8B, R8A, R9A and R10A along the others. Those of shops and offices follow them.
 */
const LINES: Readonly<Record<"wide" | "narrow", readonly Line[]>> = {
	wide: [
		[60, 95, 125],
		[60, 105, 145],
		[125, 155, 215],
	],
	narrow: [
		[55, 65, 75],
		[60, 95, 125],
		[60, 95, 135],
		[60, 125, 185],
	],
};
export function linesOf({ width, depth, streets }: Ground): Line[] {
	const wide = sides.some(
		(side) =>
			isWide(streets[side] ?? 0) &&
			(side === "front" || side === "back" ? depth : width) <= CORNER + 1e-9,
	);
	return LINES[wide ? "wide" : "narrow"].map(
		([least, most, all]) => [least * FOOT, most * FOOT, all * FOOT] as const,
	);
}
/** 23-433: how far what stands above such a wall draws back from its street. */
export const drawnBack = (street: number) => (isWide(street) ? 10 : 15) * FOOT;

/** 33-23, 33-26 and, for homes, 23-342: what is higher than this keeps off the neighbour behind. */
const YARD_FROM = 23 * FOOT;
/** 33-301: this near to a corner of two streets nothing has to. */
const CORNER = 100 * FOOT;
/** How far from the lot's back what reaches up to `top` has to be, where there is no street behind. */
export function yardAt({ width, streets }: Ground, home: boolean, top: number) {
	const corners = (streets.left ? 1 : 0) + (streets.right ? 1 : 0);
	if (streets.back || top <= YARD_FROM || width <= corners * CORNER) return 0;
	return (home ? 30 : 20) * FOOT;
}

/** 33-25: a gap to the neighbour at the side is none, or at least this. */
export const GAP = 8 * FOOT;

/** 33-451 and 33-454: the share of its lot that a tower of any height may take. */
export function shareOf(area: number) {
	const feet = area / FOOT ** 2;
	if (feet >= 20_000) return 0.4;
	return (
		0.5 - Math.min(9, Math.max(0, Math.ceil((feet - 10_500) / 1000))) / 100
	);
}
/** 33-451: how near to a street such a tower may come, and how much of a floor may lie within a strip along it. */
export function nearOf(street: number, base: boolean) {
	const wide = isWide(street);
	return {
		least: (wide ? 10 : 15) * FOOT + (base ? 0 : 5 * FOOT),
		strip: (wide ? 40 : 50) * FOOT,
		area: (wide ? 1600 : 1875) * (base ? 1 : wide ? 1.25 : 1.2) * FOOT ** 2,
	};
}

/** The lot without what lies nearer to each side than `from` says. */
export const within = (
	{ width, depth }: Ground,
	from: Record<Side, number>,
): Plate => ({
	x0: -width / 2 + from.left,
	x1: width / 2 - from.right,
	z0: -depth / 2 + from.back,
	z1: depth / 2 - from.front,
});

/**
 * The largest floor of a tower no larger than `most` wants it: `base` if something lower stands round its foot.
 * `lean` from 0 to 1 says to which side it is moved where it has room, and none is given where nothing `least`
 * metres across fits.
 */
export function towerOn(
	ground: Ground,
	home: boolean,
	base: boolean,
	most: { area: number; deep: number },
	least: number,
	lean: number,
): Plate | null {
	const { width, depth, streets } = ground;
	const lot = width * depth;
	const area = Math.min(most.area, shareOf(lot) * lot);
	const yard = yardAt(ground, home, Infinity);
	/** What a wall `along` metres long has to keep off that side. */
	const off = (side: Side, along: number) => {
		const street = streets[side];
		if (!street) return side === "back" ? yard : 0;
		const near = nearOf(street, base);
		return Math.max(near.least, near.strip - near.area / along);
	};
	let [w, d] = [width, depth];
	const from = { front: 0, back: 0, left: 0, right: 0 };
	// How far off it stands depends on its size, and that on how far off it stands.
	for (let i = 0; i < 24; i++) {
		from.front = off("front", w);
		from.back = off("back", w);
		from.left = off("left", d);
		from.right = off("right", d);
		w = width - from.left - from.right;
		d = depth - from.front - from.back;
		if (w < least || d < least) return null;
		// Rooms far from a window are no homes: the shorter way through is held to `deep`.
		if (Math.min(w, d) > most.deep) {
			if (w < d) w = most.deep;
			else d = most.deep;
		}
		if (w * d > area) {
			const short = Math.min(w, d, Math.sqrt(area));
			const long = area / short;
			[w, d] = w < d ? [short, long] : [long, short];
		}
	}
	if (w < least || d < least) return null;
	for (const side of sides)
		from[side] = off(side, side === "front" || side === "back" ? w : d);
	// (Where the two did not settle, the smaller of each still keeps off as far as is asked.)
	w = Math.min(w, width - from.left - from.right);
	d = Math.min(d, depth - from.front - from.back);
	let room = width - from.left - from.right - w;
	if (!streets.left && !streets.right && room > 1e-9 && room < GAP) {
		// Too little to be left on either side: it gives way until there is a whole gap.
		w -= GAP - room;
		room = GAP;
	}
	if (w < least || d < least) return null;
	const behind = depth - from.front - from.back - d;
	/** Beside a neighbour there is a whole gap or none, and what is over goes to the other side. */
	const whole = (gap: number) =>
		gap >= GAP ? gap : gap < GAP / 2 || room < GAP ? 0 : GAP;
	let left = room * lean;
	if (!streets.left) left = whole(left);
	if (!streets.right) {
		left = room - whole(room - left);
		// (With neighbours on both sides and room for one gap only.)
		if (!streets.left && left < GAP) left = 0;
	}
	const x0 = -width / 2 + from.left + left;
	// Towards the front, where the street is; the yard behind is the wider for it.
	const z1 = depth / 2 - from.front - (streets.back ? behind / 2 : 0);
	return { x0, x1: x0 + w, z0: z1 - d, z1 };
}
