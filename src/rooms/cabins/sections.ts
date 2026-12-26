/** The sections of the three vehicles: the round one of an aeroplane, the upright one of a coach, and that of a wagon. */
import type { Band, Hanging, Section, XY } from "../../algorithms/cabins";
import type { RoomStuff } from "../../parts/rooms/kinds";

type S = Section<RoomStuff>;
type B = Band<RoomStuff>;
/** How far the band with the windows in it goes past them. */
export const PAST = 0.045;

/** Places on a quarter of an oval from an upright wall over to a level ceiling, without the first. */
const bent = (from: XY, to: XY, many: number): XY[] =>
	Array.from({ length: many }, (_, i) => {
		const turn = ((i + 1) / many) * (Math.PI / 2);
		return [
			to[0] + (from[0] - to[0]) * Math.cos(turn),
			from[1] + (to[1] - from[1]) * Math.sin(turn),
		];
	});
const bands = (stuff: RoomStuff, all: readonly XY[], smooth = true): B[] =>
	all.map((to, i) => ({
		to,
		stuff,
		...((smooth || i > 0) && { smooth: true as const }),
	}));

/** How high an aeroplane is widest, over its floor. */
const WIDEST = 1.02;
/** How high the lockers overhead begin, how far they stand out from the wall, and how long one is. */
const [LOW, DEEP, LID] = [1.63, 0.62, 1.02] as const;
/** Half of how wide the ones in the middle are, and how low they hang. */
const [MIDDLE, HUNG] = [0.62, 1.64] as const;

export function hull({
	wide,
	high,
	windows: [low, top],
	bins,
	wall,
}: {
	wide: number;
	high: number;
	windows: readonly [low: number, high: number];
	bins: "none" | "sides" | "both";
	wall: RoomStuff;
}): { section: S; hanging?: Hanging<RoomStuff> } {
	const round = wide / 2;
	const at = (y: number): XY => [
		Math.sqrt(round * round - (y - WIDEST) ** 2),
		y,
	];
	const heights = [0.12, 0.34, 0.6, low - PAST, top + PAST];
	const lower: B[] = heights.map((y, i) => ({
		to: at(y),
		stuff: i ? wall : "grey-body",
		...(i > 1 && { smooth: true as const }),
	}));
	const base = { from: at(0), glazed: heights.length - 1 };
	const lit = 0.05;
	if (bins === "none") {
		const spring = at(1.62);
		const start: XY = [spring[0] - 0.2, high - 0.32];
		return {
			section: {
				...base,
				bands: [
					...lower,
					...bands(wall, [spring, start]),
					{ to: [start[0] - 0.02, start[1] + lit], stuff: "lit-glass" },
					...bands(
						"white-ceiling",
						bent(
							[start[0] - 0.02, start[1] + lit],
							[Math.max(0, start[0] - 0.8), high],
							5,
						),
						false,
					),
					...(start[0] > 0.8 ? bands("white-ceiling", [[0, high]]) : []),
				],
			},
		};
	}
	const under = at(LOW);
	const out = under[0] - DEEP;
	const top_ = Math.min(2.04, high - 0.13);
	const lids: B[] = [
		{ to: [out + 0.1, LOW + 0.004], stuff: "white-plastic", lids: LID },
		{
			to: [out + 0.02, LOW + 0.06],
			stuff: "white-body",
			smooth: true,
			lids: LID,
		},
		{ to: [out, LOW + 0.16], stuff: "white-body", smooth: true, lids: LID },
		{
			to: [out + 0.03, top_ - 0.09],
			stuff: "white-body",
			smooth: true,
			lids: LID,
		},
		{ to: [out + 0.12, top_], stuff: "white-body", smooth: true, lids: LID },
	];
	const cove: XY = [out + 0.1, top_ + lit];
	const far = Math.max(0, out - 0.45);
	const section: S = {
		...base,
		bands: [
			...lower,
			{ to: under, stuff: wall, smooth: true },
			...lids,
			{ to: cove, stuff: "lit-glass" },
			...bands("white-ceiling", bent(cove, [far, high], 5), false),
			...(far > 0 ? bands("white-ceiling", [[0, high]]) : []),
		],
	};
	if (bins !== "both") return { section };
	return {
		section,
		hanging: {
			from: [0, HUNG],
			bands: [
				{ to: [MIDDLE - 0.1, HUNG + 0.004], stuff: "white-plastic", lids: LID },
				{
					to: [MIDDLE - 0.02, HUNG + 0.06],
					stuff: "white-body",
					smooth: true,
					lids: LID,
				},
				{
					to: [MIDDLE, HUNG + 0.16],
					stuff: "white-body",
					smooth: true,
					lids: LID,
				},
				{
					to: [MIDDLE - 0.03, top_ - 0.09],
					stuff: "white-body",
					smooth: true,
					lids: LID,
				},
				{
					to: [MIDDLE - 0.12, top_],
					stuff: "white-body",
					smooth: true,
					lids: LID,
				},
				{ to: [MIDDLE - 0.12, high], stuff: "lit-glass" },
			],
		},
	};
}
/** Half of how wide the lockers in the middle are: there is room for them over no less than that between two aisles. */
export const hangs = MIDDLE;

/** How high the wall of a coach is upright at the least: racks and screens are on it. */
const UPRIGHT = 1.93;
export function car({
	wide,
	high,
	windows: [low, top],
	roof,
	cove,
	wall,
	ceiling,
}: {
	wide: number;
	high: number;
	windows: readonly [low: number, high: number];
	roof: "flat" | "round";
	/** Hidden lamps shine along both sides of its ceiling. */
	cove: boolean;
	wall: RoomStuff;
	ceiling: RoomStuff;
}): S {
	const x = wide / 2;
	const spring: XY = [
		x,
		Math.max(UPRIGHT, high - (roof === "round" ? 0.55 : 0.3)),
	];
	const start: XY = cove ? [x - 0.1, spring[1] + 0.05] : spring;
	const over = roof === "round" ? 0 : Math.max(0, start[0] - 0.42);
	return {
		from: [x, 0],
		glazed: 2,
		bands: [
			{ to: [x, 0.1], stuff: "grey-body" },
			{ to: [x, low - PAST], stuff: wall },
			{ to: [x, top + PAST], stuff: wall },
			{ to: spring, stuff: wall },
			...(cove ? ([{ to: start, stuff: "lit-glass" }] satisfies B[]) : []),
			...bands(
				ceiling,
				bent(start, [over, high], roof === "round" ? 9 : 5),
				!cove,
			),
			...(over > 0 ? bands(ceiling, [[0, high]]) : []),
		],
	};
}

export function hold({
	wide,
	high,
	wall,
	ceiling,
}: {
	wide: number;
	high: number;
	wall: RoomStuff;
	ceiling: RoomStuff;
}): S {
	const x = wide / 2;
	const spring = high - Math.min(0.32, high * 0.13);
	const many = 6;
	return {
		from: [x, 0],
		bands: [
			{ to: [x, spring], stuff: wall },
			...Array.from({ length: many }, (_, i): B => {
				const t = (i + 1) / many;
				return {
					to: [x * (1 - t), spring + (high - spring) * (1 - (1 - t) ** 2)],
					stuff: ceiling,
					...(i > 0 && { smooth: true as const }),
				};
			}),
		],
	};
}
