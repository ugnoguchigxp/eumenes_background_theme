/** A block of the grid: its lots, each as wide as the city's own lots are, and what was built on them. */
import { counted, positive, seeded, within } from "../limits";
import { randomOf } from "../random";
import { building, weighed, type Building, type Lot } from "./building";
import { uses, type Use } from "./kinds";
import { FOOT, type Streets } from "./law";
import { YEARS } from "./limits";
import { drawn, meanOf, places, type District, type Place } from "./tables";

/** A block's streets and size in metres; what is not given is as it is between the Fifth and the Sixth Avenue. */
export type Block = District & {
	/** Along the streets and along the avenues. */
	long?: number;
	deep?: number;
	/** How wide the avenues are at its ends, and the streets along it. */
	avenue?: number;
	street?: number;
};
/** Where a building's lot has its middle, and how many quarter turns to the left it stands turned. */
export type Placed = {
	x: number;
	z: number;
	quarter: number;
	building: Building;
};
/** Its middle is at 0, 0, the avenues to its left and right. */
export type Blocked = {
	long: number;
	deep: number;
	/** How wide the streets round it are: the next block is `long + avenue` or `deep + street` further on. */
	avenue: number;
	street: number;
	/** How far the pavement goes beyond the lots. */
	walk: { avenue: number; street: number };
	buildings: Placed[];
};

/** Feet: how wide a lot has to be, and how wide it may be in a district's table. */
const NARROW = 20;
const BROAD = 420;
const LEAST = NARROW * FOOT;
/** An avenue's lots are as deep as this, and so are a street's, back to back. */
const DEEP = 100 * FOOT;

/** Stops a table that no block comes of. */
function check({ through, fronts, built, years }: District) {
	within("through", through, 0, 1);
	const spread = (
		what: string,
		own: readonly number[],
		many: number,
		low: number,
		high: number,
	) => {
		if (
			!Array.isArray(own) ||
			own.length !== many ||
			own.some((v, i) => i > 0 && !(v >= own[i - 1]))
		)
			throw new RangeError(`${what} is ${many} numbers that grow, not ${own}`);
		for (const value of own) within(what, value, low, high);
	};
	for (const place of places)
		spread(`fronts.${place}`, fronts?.[place], 5, NARROW, BROAD);
	for (const place of places) {
		if (!built?.[place]?.length)
			throw new RangeError(`built.${place} has nothing in it`);
		built[place].forEach(({ under, floors, office, hotel }, i) => {
			const what = `built.${place}[${i}]`;
			positive(`${what}.under`, under);
			spread(`${what}.floors`, floors, 6, 1, 110);
			within(`${what}.office`, office, 0, 1);
			within(`${what}.hotel`, hotel, 0, 1 - office);
		});
	}
	for (const use of uses) {
		const what = `years.${use}`;
		if (!years?.[use]?.length)
			throw new RangeError(`${what} has nothing in it`);
		years[use].forEach(([from, to, share], i) => {
			counted(`${what}[${i}]`, from, ...YEARS);
			counted(`${what}[${i}]`, to, from, YEARS[1]);
			within(`the share of ${what}[${i}]`, share, 0, 1);
		});
		if (!years[use].some(([, , share]) => share > 0))
			throw new RangeError(`${what} has shares, and not all of them are 0`);
	}
}

/** A block of a district (./tables.ts), built up lot by lot. */
export function block(values: Block, seed: number): Blocked {
	const {
		long = 920 * FOOT,
		deep = 200 * FOOT,
		avenue = 100 * FOOT,
		street = 60 * FOOT,
		...district
	} = values;
	seeded(seed);
	check(district);
	for (const [what, value] of Object.entries({ avenue, street })) {
		positive(what, value);
		within(what, value, 6, 60);
	}
	within("deep", deep, 40, 120);
	within("long", long, 80, 400);
	const random = randomOf(seed, 2);
	const buildings: Placed[] = [];
	const half = deep / 2;

	/** What the city's tables say of a lot so wide, along its front, that lies there. */
	const lotOf = (
		place: Place,
		width: number,
		depth: number,
		streets: Streets,
	): Lot => {
		const built = district.built[place];
		const { floors, office, hotel } =
			built.find(({ under }) => width / FOOT < under) ?? built.at(-1)!;
		const use = weighed<Use>(
			[
				["office", office],
				["hotel", hotel],
				["home", 1 - office - hotel],
			],
			random(),
		);
		const [from, to] = weighed(
			district.years[use].map((span) => [span, span[2]] as const),
			random(),
		);
		return {
			width,
			depth,
			streets,
			year: Math.min(to, from + Math.floor(random() * (to - from + 1))),
			floors: Math.max(1, Math.round(drawn(floors, random()))),
			use,
		};
	};
	const add = (x: number, z: number, quarter: number, lot: Lot) =>
		buildings.push({
			x,
			z,
			quarter,
			building: building(lot, Math.floor(random() * 2 ** 31)),
		});
	const drawnOf = (kind: Place) =>
		drawn(district.fronts[kind], random()) * FOOT;
	/** So many metres in lots between others: as many as come nearest to filling them, all a little wider or narrower for it. */
	const row = (whole: number) => {
		const widths: number[] = [];
		let sum = 0;
		while (sum < whole) {
			widths.push(drawnOf("inside"));
			sum += widths.at(-1)!;
		}
		const last = widths.at(-1)!;
		if (widths.length > 1 && sum - whole > whole - (sum - last)) {
			widths.pop();
			sum -= last;
		}
		for (;;) {
			const least = Math.min(...widths);
			if (widths.length === 1 || (least * whole) / sum >= LEAST) break;
			widths.splice(widths.indexOf(least), 1);
			sum -= least;
		}
		return widths.map((width) => (width * whole) / sum);
	};
	/** An avenue's side of the block, from corner to corner. */
	const side = () => {
		const first = drawnOf("corner");
		if (deep - first < LEAST) return [deep];
		const widths = [first, ...row(deep - first)];
		return random() < 0.5 ? widths : widths.reverse();
	};

	const end = Math.min(DEEP, long / 3);
	for (const way of [-1, 1] as const) {
		let z = -half;
		const widths = side();
		widths.forEach((width, i) => {
			const streets: Streets = { front: avenue };
			// (Turned to the avenue, a lot has the streets at its sides.)
			if (i === 0) streets[way > 0 ? "right" : "left"] = street;
			if (i === widths.length - 1) streets[way > 0 ? "left" : "right"] = street;
			add(
				way * (long / 2 - end / 2),
				z + width / 2,
				way > 0 ? 1 : 3,
				lotOf(
					streets.left || streets.right ? "corner" : "inside",
					width,
					end,
					streets,
				),
			);
			z += width;
		});
	}
	const inner = long - 2 * end;
	/** Of lots back to back there are, along the street, so many metres between two that go through. */
	const { through } = district;
	const between =
		through > 0
			? (((1 - through) / through) * meanOf(district.fronts.inside) * FOOT) / 2
			: Infinity;
	let next = through < 1 ? between * (0.5 + random()) * random() : 0;
	for (let x = 0; x < inner - 1e-6;) {
		const left = inner - x;
		const width = left - next < LEAST * 2 ? left : next < LEAST ? 0 : next;
		if (width)
			for (const way of [1, -1] as const) {
				let at = x - inner / 2;
				for (const own of row(width)) {
					add(
						at + own / 2,
						(way * half) / 2,
						way > 0 ? 0 : 2,
						lotOf("inside", own, half, { front: street }),
					);
					at += own;
				}
			}
		x += width;
		next = through < 1 ? between * (0.5 + random()) : 0;
		const rest = inner - x;
		if (rest < 1e-6) break;
		const drawnWidth = drawnOf("through");
		const own = rest - drawnWidth < LEAST * 2 ? rest : drawnWidth;
		add(
			x - inner / 2 + own / 2,
			0,
			0,
			lotOf("through", own, deep, { front: street, back: street }),
		);
		x += own;
	}
	return {
		long,
		deep,
		avenue,
		street,
		walk: { avenue: avenue * 0.18, street: street * 0.22 },
		buildings,
	};
}
