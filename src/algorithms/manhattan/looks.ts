/** What a building looks like, by what it is for, its year and its height. Not measured: general knowledge of how the city was built, as odds. */
import { skins, type Use } from "../nyc/kinds";
import { randomOf } from "../random";
import type { BuildingKind, CityBuilding } from "./city";

/** What walls are of, and what is behind the windows. Whoever draws them gives them colours. */
export const wallStuffs = [
	"brownstone",
	"redbrick",
	"buffbrick",
	"whitebrick",
	"limestone",
	"terracotta",
	"concrete",
	"granite",
	"bronze",
	"aluminium",
	"slab",
] as const;
export type WallStuff = (typeof wallStuffs)[number];
export const glassStuffs = [
	"dark",
	"smoked",
	"grey",
	"green",
	"blue",
	"pale",
] as const;
export type GlassStuff = (typeof glassStuffs)[number];

/** How a building's walls are cut up: metres from window to window and from floor to floor, and which share of that a window takes. */
export type CityLook = {
	wall: WallStuff;
	glass: GlassStuff;
	bay: number;
	storey: number;
	wide: number;
	from: number;
	to: number;
	/** A number of its own, 0 to 1. */
	seed: number;
};

type Style = {
	years: readonly [number, number];
	/** Metres. */
	high: readonly [number, number];
	often: Partial<Record<BuildingKind, number>>;
	walls: Partial<Record<WallStuff, number>>;
	glass: readonly GlassStuff[];
	bay: number;
	storey: number;
	window: readonly [wide: number, from: number, to: number];
};
const before: Style[] = [
	// Houses in a row.
	{
		years: [0, 1929],
		high: [0, 24],
		often: { house: 10, walkup: 2, public: 1 },
		walls: { brownstone: 3, redbrick: 3, buffbrick: 1, limestone: 1 },
		glass: ["dark"],
		bay: 2,
		storey: 3.5,
		window: [0.48, 0.22, 0.78],
	},
	// Tenements.
	{
		years: [0, 1945],
		high: [0, 34],
		often: {
			walkup: 10,
			flats: 5,
			shop: 6,
			house: 2,
			public: 3,
			office: 2,
			loft: 2,
			hotel: 3,
		},
		walls: { redbrick: 4, buffbrick: 3, brownstone: 1, limestone: 1 },
		glass: ["dark"],
		bay: 2.1,
		storey: 3.3,
		window: [0.47, 0.25, 0.76],
	},
	// Lofts, and offices up to the first tall ones.
	{
		years: [1865, 1945],
		high: [14, 85],
		often: { loft: 10, office: 8, shop: 5, public: 3, flats: 1, hotel: 1 },
		walls: { limestone: 3, buffbrick: 3, terracotta: 2, redbrick: 2 },
		glass: ["dark", "grey"],
		bay: 2.6,
		storey: 4.1,
		window: [0.66, 0.2, 0.8],
	},
	// Blocks of flats between the wars.
	{
		years: [1893, 1949],
		high: [18, 170],
		often: { flats: 10, hotel: 8, walkup: 1, public: 3 },
		walls: { buffbrick: 4, redbrick: 4, limestone: 2 },
		glass: ["dark"],
		bay: 2.7,
		storey: 3.15,
		window: [0.46, 0.28, 0.78],
	},
	// Towers that go back in steps.
	{
		years: [1900, 1949],
		high: [45, 150],
		often: { office: 12, hotel: 3, public: 4, loft: 6, shop: 4 },
		walls: { limestone: 6, buffbrick: 3, terracotta: 1, redbrick: 1 },
		glass: ["dark", "grey"],
		bay: 2.1,
		storey: 3.75,
		window: [0.5, 0.2, 0.76],
	},
	// The highest of them.
	{
		years: [1900, 1949],
		high: [150, 500],
		often: { office: 1, hotel: 1, public: 1, loft: 1, shop: 1, flats: 1 },
		walls: { limestone: 5, terracotta: 1 },
		glass: ["dark", "grey"],
		bay: 2.1,
		storey: 3.75,
		window: [0.5, 0.2, 0.76],
	},
	// Slabs of flats after the war.
	{
		years: [1940, 1973],
		high: [8, 110],
		often: { flats: 10, walkup: 6, house: 2, public: 2, hotel: 3 },
		walls: { redbrick: 6, whitebrick: 3, buffbrick: 3, concrete: 1 },
		glass: ["grey", "dark"],
		bay: 3.1,
		storey: 2.85,
		window: [0.56, 0.32, 0.79],
	},
	// Glass and metal.
	{
		years: [1950, 1973],
		high: [25, 500],
		often: { office: 12, hotel: 3, public: 3, flats: 1 },
		walls: { bronze: 2, aluminium: 4, limestone: 1 },
		glass: ["smoked", "grey", "green"],
		bay: 1.5,
		storey: 3.85,
		window: [0.84, 0.24, 0.96],
	},
	// Windows in ribbons.
	{
		years: [1946, 1973],
		high: [0, 160],
		often: { office: 6, hotel: 4, public: 8, shop: 8, loft: 5, house: 1 },
		walls: { whitebrick: 2, buffbrick: 2, concrete: 3, limestone: 1 },
		glass: ["grey"],
		bay: 1.7,
		storey: 3.7,
		window: [0.93, 0.3, 0.76],
	},
];

/** The skins of the buildings that are made up (../nyc), here as flat walls. */
const useOf = (kind: BuildingKind): Use =>
	kind === "hotel"
		? "hotel"
		: kind === "house" || kind === "walkup" || kind === "flats"
			? "home"
			: "office";
const wallOf = {
	bronze: ["bronze"],
	bands: ["concrete"],
	granite: ["granite"],
	brick: ["redbrick", "buffbrick"],
	curtain: ["aluminium"],
	clear: ["slab"],
	grid: ["limestone"],
} as const satisfies Record<keyof typeof skins, readonly WallStuff[]>;
const glassOf = {
	smoked: "smoked",
	grey: "grey",
	blue: "blue",
	pale: "pale",
} as const satisfies Record<
	(typeof skins)[keyof typeof skins]["glass"],
	GlassStuff
>;

/** One of several, each as often as its number says. */
function drawn<T>(of: readonly (readonly [T, number])[], random: number) {
	let left = random * of.reduce((sum, [, often]) => sum + often, 0);
	return (of.find(([, often]) => (left -= often) < 0) ?? of.at(-1)!)[0];
}

/** `at` is its number in the city: the same building always looks the same. */
export function lookOf(
	{ year: known, kind, floors, roofs }: CityBuilding,
	at: number,
	seed: number,
): CityLook {
	const random = randomOf(at, seed);
	const high = roofs.reduce((most, { top }) => Math.max(most, top), 0);
	// (Most of those whose year nobody knows are old and small.)
	const year = known || 1920;
	const own = random();
	/** From floor to floor, if so many are counted in it; a spire has none. */
	const storeyOf = (usual: number) =>
		floors ? Math.min(usual * 1.25, Math.max(2.7, high / floors)) : usual;
	if (year >= 1974) {
		const use = useOf(kind);
		const name = drawn(
			(Object.keys(skins) as (keyof typeof skins)[]).map((name) => {
				const { years, often } = skins[name];
				const taken = year >= years[0] && year <= years[1] ? often[use] : 0;
				// (Homes of a few floors are of brick, not of glass; the highest towers never are.)
				const brick = name === "brick";
				const odd = brick ? high > 120 : high < 30 && use === "home";
				return [name, taken * (odd ? (brick ? 0 : 0.2) : 1)] as const;
			}),
			random(),
		);
		const { bay, pier, band, glass } = skins[name];
		const walls = wallOf[name];
		const wide = bay[0] + (bay[1] - bay[0]) * random();
		const storey = storeyOf(use === "home" ? 3.05 : 3.9);
		return {
			wall: walls[Math.floor(random() * walls.length)]!,
			glass: glassOf[glass],
			bay: wide,
			storey,
			wide: 1 - pier[0] / wide,
			from: band[1] / storey,
			to: 1 - band[0] / storey,
			seed: own,
		};
	}
	const odds = before.map((style) => {
		const fits =
			year >= style.years[0] &&
			year <= style.years[1] &&
			high >= style.high[0] &&
			high < style.high[1];
		return [style, fits ? (style.often[kind] ?? 0) : 0] as const;
	});
	const style = odds.some(([, often]) => often)
		? drawn(odds, random())
		: before[1]!;
	const [wide, from, to] = style.window;
	return {
		wall: drawn(Object.entries(style.walls) as [WallStuff, number][], random()),
		glass: style.glass[Math.floor(random() * style.glass.length)]!,
		bay: style.bay * (0.9 + 0.25 * random()),
		storey: storeyOf(style.storey),
		wide,
		from,
		to,
		seed: own,
	};
}
