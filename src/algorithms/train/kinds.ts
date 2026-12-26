/**
 * What each kind of train measures, from published figures (checked 2026-12-26). A train goes along +z, its
 * front at +z, y = 0 at the top of the rail. One entry is one leading car, except `steam`, which is a
 * locomotive and its tender together, as they are always seen.
 */
export type TrainKind = {
	power: "electric" | "steam";
	/** The whole length, and the width and height of the body over the rail. */
	long: number;
	wide: number;
	high: number;
	/** How high its floor is over the rail. */
	floor: number;
	/** How much of its front is nose: its length, and how wide and how high it still is at its tip. */
	nose: number;
	tipWide: number;
	tipHigh: number;
	/** How square its section is: 2 is an ellipse, 4 and over a box with round corners. */
	boxiness: number;
	/** Doors on one side, and pantographs on this car (electric only). */
	doors: number;
	pantographs: number;
	/** How long a car between the ends is (a steam coach, for steam). */
	trailer: number;
	/** Steam only: the drivers, how many and how wide, and the boiler it carries. */
	driver: number;
	drivers: number;
	boiler: number;
};
export const trainKinds = {
	/** C62 of the old national railway: 21.475 m with its tender, drivers of 1.75 m, the largest in Japan. */
	steam: {
		power: "steam",
		long: 21.475,
		wide: 2.95,
		high: 3.98,
		floor: 1.15,
		nose: 0,
		tipWide: 1,
		tipHigh: 1,
		boxiness: 3,
		doors: 0,
		pantographs: 0,
		driver: 1.75,
		drivers: 3,
		boiler: 1.85,
		trailer: 19.5,
	},
	/** A TGV Duplex power car: 22.15 m, 2.896 m wide, 4.303 m high for its two decks. */
	tgv: {
		power: "electric",
		long: 22.15,
		wide: 2.896,
		high: 4.303,
		floor: 1.1,
		nose: 5.5,
		tipWide: 0.38,
		tipHigh: 0.52,
		boxiness: 2.6,
		doors: 1,
		pantographs: 1,
		driver: 0,
		drivers: 0,
		boiler: 0,
		trailer: 18.7,
	},
	/** An E5 leading car: 26.5 m, 3.35 m wide, 3.65 m high, 15 m of it nose against tunnel boom. */
	shinkansen: {
		power: "electric",
		long: 26.5,
		wide: 3.35,
		high: 3.65,
		floor: 1.1,
		nose: 15,
		tipWide: 0.3,
		tipHigh: 0.42,
		boxiness: 2.3,
		doors: 2,
		pantographs: 0,
		driver: 0,
		drivers: 0,
		boiler: 0,
		trailer: 25,
	},
	/** A 20 m car of the E231 kind: 2.95 m wide, four doors a side. */
	zairai: {
		power: "electric",
		long: 20,
		wide: 2.95,
		high: 3.7,
		floor: 1.15,
		nose: 0.6,
		tipWide: 0.92,
		tipHigh: 0.96,
		boxiness: 4,
		doors: 4,
		pantographs: 1,
		driver: 0,
		drivers: 0,
		boiler: 0,
		trailer: 20,
	},
	/** An 18 m metro car of the 2000 kind: 2.78 m wide, three doors a side. */
	metro: {
		power: "electric",
		long: 18,
		wide: 2.78,
		high: 3.65,
		floor: 1.12,
		nose: 0.5,
		tipWide: 0.93,
		tipHigh: 0.96,
		boxiness: 4.2,
		doors: 3,
		pantographs: 1,
		driver: 0,
		drivers: 0,
		boiler: 0,
		trailer: 18,
	},
} as const satisfies Record<string, TrainKind>;
export type TrainName = keyof typeof trainKinds;
export const trainNames = Object.keys(trainKinds) as TrainName[];
/** What each part of the shape is, by the number in `extra.part`. */
export const trainParts = ["body", "glass", "frame", "accent", "gear"] as const;
