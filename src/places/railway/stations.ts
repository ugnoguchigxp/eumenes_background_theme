/** The stations along the line (../../algorithms/station): which kind stands in which landscape, and where, so that something is to be seen from the window at the stop. */
import { board, built, frame } from "../../algorithms/house/pieces";
import {
	APRON,
	GROUND,
	planned,
	type StationPlan,
} from "../../algorithms/station";
import { DECK } from "./parts";
import {
	type Landscape,
	landscapeAt,
	type LineEvent,
	mix,
	type Route,
} from "./route";

/** The platform's edge by the train, its top, and the top of the rails, from which a station's heights are counted. */
export const EDGE = -2.6;
const TOP = DECK + 1.05;
const HIGH = 1.1;
export const RAILS = TOP - HIGH;
/** So much shorter than the stretch that is kept for it: it may be moved along by half of that. */
const SPARE = 24;

type Values = Parameters<typeof planned>[0];
/** In town one goes down to the street under the line. */
const below = {
	size: "town",
	wide: 6.5,
	exit: "down",
	crossing: "passage",
	house: "none",
} as const;
/** Out in the country its house stands right behind the platform. */
const beside = {
	size: "small",
	exit: "level",
	crossing: "none",
	wide: 5.5,
} as const;
const moving = { escalators: "up", lifts: 1 } as const;
/**
 * What stands there has been there for longer the further out it is, and all of it has the signs, the lamps and the paving of
 * now: along this line it is today.
 */
const kinds: Record<Landscape, readonly Values[]> = {
	sea: [
		{ ...beside, built: "1900", covered: 0.3 },
		{
			...beside,
			built: "1900",
			covered: 0.24,
			roof: "lean",
			cover: "corrugated",
			paint: "green",
		},
	],
	mountains: [
		{ ...beside, built: "1900", covered: 0.36, cover: "corrugated" },
		{ ...beside, built: "1900", covered: 0.28 },
	],
	fields: [
		{ ...beside, built: "1950", covered: 0.4 },
		{
			...beside,
			built: "1950",
			covered: 0.3,
			roof: "butterfly",
			paint: "green",
		},
	],
	suburb: [
		{ ...below, built: "1980", covered: 0.75 },
		{
			...below,
			built: "1980",
			covered: 0.7,
			roof: "gable",
			paint: "cream",
		},
	],
	industry: [
		{ ...below, built: "1950", covered: 0.6, paint: "grey" },
		{ ...below, built: "1980", covered: 0.6 },
	],
	city: [
		{ ...below, ...moving, built: "now", covered: 1 },
		{
			...below,
			...moving,
			built: "now",
			covered: 1,
			roof: "butterfly",
			paint: "grey",
		},
	],
};
const everywhere = {
	land: "japan",
	seen: "now",
	laid: "side",
	tracks: 1,
	vending: 3,
	clock: 1,
	benches: 8,
	lifts: 0,
} as const;

export type Station = {
	plan: StationPlan;
	/** Metres along the line to its own middle, and how much of the line it takes up. */
	at: number;
	from: number;
	to: number;
	/** What of the land behind it its house takes up: along the line, and back from it. */
	house?: { from: number; to: number; back: number };
};

/**
 * The line goes high over the land: whoever leaves a platform goes down through it, or through a house that stands as high
 * as that. So there is no street behind it, nor what stands on one, nor steps to it.
 */
function raised(plan: StationPlan): StationPlan {
	const [house] = plan.houses;
	const ends = house ? house.at[2] - house.deep - APRON : -1e3;
	return {
		...plan,
		gaps: house ? plan.gaps : [],
		floors: house ? plan.floors.filter(({ y }) => y > GROUND + 0.1) : [],
		flights: plan.flights.filter(({ on }) => on >= 0),
		fittings: plan.fittings.filter(({ on, z }) => on >= 0 || z > ends),
		lights: plan.lights.filter(({ z }) => z > ends),
	};
}

/** What bears it all, down to the land. */
export function borne({ platforms, houses }: StationPlan) {
	const out = built();
	const f = frame([0, 0, 0]);
	const [{ x, back }] = platforms as readonly [StationPlan["platforms"][0]];
	const wall = {
		stuff: "concrete",
		tint: [0.53, 0.525, 0.505],
		seed: 26,
	} as const;
	const low = -RAILS - 1;
	board(out, f, [x[0], low, back], [x[1], GROUND + 0.01, -0.1], wall, {
		but: "d",
		laid: true,
	});
	for (const { at, wide, deep } of houses)
		board(
			out,
			f,
			[at[0] - wide / 2 - 0.05, low, at[2] - deep - 0.05],
			[at[0] + wide / 2 + 0.05, at[1] - 0.3, back + 0.001],
			wall,
			{ but: "tdf", laid: true },
		);
	return out;
}

/** How much there is to look at from a place along it: signs and seats and a roof overhead, and no wall before all of it. */
function seenFrom({ fittings, sheds, houses, lanes }: StationPlan, x: number) {
	const near = (at: number, most: number) =>
		Math.max(0, 1 - Math.abs(at - x) / most);
	let much = 0;
	const best = (kind: string, most: number) =>
		Math.max(
			0,
			...fittings.map((it) =>
				it.on >= 0 && it.kind === kind ? near(it.x, most) : 0,
			),
		);
	// (What stands beside the middle is seen better than what stands right before it.)
	much +=
		1.6 * Math.min(0.7, best("name", 9)) + Math.min(0.7, best("bench", 9));
	much += 0.7 * Math.min(0.5, best("vending", 8)) + 0.3 * best("clock", 6);
	if (sheds.some((it) => x > it.from + 5 && x < it.to - 5)) much += 1.4;
	for (const { xs } of sheds)
		for (const at of xs) if (Math.abs(at - x) < 1.1) much -= 0.5;
	for (const { at, wide } of houses)
		if (Math.abs(at[0] - x) < wide / 2 + 7) much -= 1.2;
	for (const { x: low, long } of lanes)
		if (Math.abs(low - x) < long + 8) much -= 1.2;
	return much;
}

const known = new WeakMap<LineEvent, Station>();
/** The station that stands at that stretch of the line. */
export function stationAt(
	route: Pick<Route, "seed" | "landscape">,
	event: LineEvent,
): Station {
	const found = known.get(event);
	if (found) return found;
	const middle = (event.start + event.end) / 2;
	const { kind } = landscapeAt(route.seed, middle, route.landscape);
	const roll = mix(route.seed + 77, Math.floor(event.start));
	const all = kinds[kind];
	const long = event.end - event.start - SPARE;
	const plan = raised(
		planned(
			{ ...everywhere, long, high: HIGH, ...all[roll % all.length] },
			roll % 1000,
		),
	);
	// The train stops in the middle of that stretch: moved along a little, the station has its best place there.
	const shifts = Array.from({ length: SPARE + 1 }, (_, k) => k - SPARE / 2);
	const best = shifts.reduce(
		(a, b) => (seenFrom(plan, -b) > seenFrom(plan, -a) + 1e-9 ? b : a),
		0,
	);
	const at = middle + best;
	const house = plan.houses[0];
	const station: Station = {
		plan,
		at,
		from: at - long / 2,
		to: at + long / 2,
		...(house && {
			house: {
				from: at + house.at[0] - house.wide / 2,
				to: at + house.at[0] + house.wide / 2,
				back: EDGE + house.at[2] - house.deep - APRON,
			},
		}),
	};
	known.set(event, station);
	return station;
}
