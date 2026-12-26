/** The face of a floor of any kind (./floors.ts), as it is asked for: its layers, its pattern and its colours. */
import {
	carpet,
	checks,
	type Laying,
	type LayingName,
	layings,
	type Pattern,
	kilim,
	stripes,
	type Surface,
} from "../../algorithms/floors";
import { clamp } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import {
	type FloorFace,
	type FloorKind,
	floorKinds,
	type Kind,
	wools,
} from "./floors";

export const laidAs = [
	"whole",
	"rows",
	"bricks",
	"herringbone",
	"pairs",
	"basket",
	"mats",
	"pinwheel",
	"mixed",
	"hexagons",
	"broken",
	"round",
] as const;
export type LaidAs = (typeof laidAs)[number];
export const lying = ["flat", "end", "rolled", "stairs", "ruffled"] as const;

export type FloorAsked = {
	kind: FloorKind;
	wide?: number;
	long?: number;
	outline?: Kind["outline"];
	edge?: Kind["edge"];
	lies?: (typeof lying)[number];
	/** How much of it is rolled up, how many steps or folds there are, 0 to 1. */
	much?: number;
	/** How much more uneven than usual the ground is, 0 to 1. */
	uneven?: number;
	laid?: LaidAs;
	/** So many times as large as usual: a piece, the joint, and the pile. */
	unit?: number;
	joint?: number;
	pile?: number;
	/** Degrees that it is laid round, over what is usual. */
	turn?: number;
	loops?: "sheared" | "looped";
	/** Shinier than usual, or duller if it is less than 0: -1 to 1. */
	shine?: number;
	pattern?: Pattern;
	/** What most of it is of, and the second and the third. */
	tone?: StuffName;
	accent?: StuffName;
	third?: StuffName;
	wet?: number;
	puddles?: number;
	trodden?: number;
	wear?: number;
	seed: number;
	chance: () => number;
};

/** Its outline; ground that one sinks into has corners, whatever is asked for. */
export const outlineFor = ({ kind, outline }: FloorAsked) => {
	const own = floorKinds[kind];
	return own.soft ? "square" : (outline ?? own.outline ?? "square");
};

/** What a kind is of, where another way of laying it is asked for: the narrower side of a piece stays. */
function relaid(face: FloorFace, as: LaidAs): FloorFace["laid"] {
	if (as === "whole") return undefined;
	const {
		turned: _,
		slides: _slides,
		loose: _loose,
		rounded: _rounded,
		...own
	} = face.laid ?? {
		by: "rows",
		unit: [0.3, 0.3],
		joint: 0.004,
		deep: 0.002,
		bevel: 0.003,
		tilts: 0.002,
		varies: 0.08,
	};
	const was = own.by === "points" ? undefined : (layings[own.by] as Laying);
	const narrow = was
		? Math.min(
				...was.rects.map(([, , wide, high]) =>
					Math.min(wide * own.unit[0], high * own.unit[1]),
				),
			)
		: own.unit[1];
	if (as === "hexagons" || as === "broken" || as === "round")
		return {
			...own,
			by: "points",
			unit: [narrow, narrow * (as === "hexagons" ? Math.sqrt(0.75) : 0.87)],
			...(as !== "hexagons" && { loose: as === "round" ? 0.3 : 0.8 }),
			...(as === "round" && {
				rounded: 1,
				bevel: Math.min(0.03, narrow * 0.3),
				deep: Math.min(0.015, narrow * 0.15),
			}),
		};
	const cell = as === "mixed" || as === "pinwheel" ? narrow / 2 : narrow;
	return {
		...own,
		by: as satisfies LayingName,
		unit: [cell, cell],
		...(as === "herringbone" && { turned: Math.PI / 4 }),
	};
}

/** Which of the eight colours is the first, the second and the third of a floor with that pattern. */
const placesOf = (pattern: Pattern): readonly [number, number, number] =>
	pattern === "medallion" || pattern === "allover" || pattern === "kilim"
		? [2, 4, 3]
		: [0, 1, 7];

function tonesOf(
	kind: Kind,
	pattern: Pattern,
	{ tone, accent, third }: FloorAsked,
) {
	const places = placesOf(pattern);
	const isFull = places[0] !== 0;
	const own: StuffName[] = Array.from(
		{ length: 8 },
		(_, i) =>
			(isFull && kind.tones !== wools ? wools[i]! : kind.tones[i]) ??
			kind.tones[0]!,
	);
	if (isFull && kind.tones !== wools) own[2] = kind.tones[0]!;
	// (Of the wools for a full pattern the first is the darkest, and lies round the others.)
	if (!isFull && kind.tones === wools) {
		own[0] = wools[2]!;
		own[1] = wools[3]!;
	}
	// (Where each piece may be of any of them, all but the second are of the first.)
	const any = kind.face.laid?.colours === "any";
	if (tone)
		for (let i = 0; i < 7; i++)
			if (i === places[0] || (any && i !== 1 && !isFull)) own[i] = tone;
	if (accent) own[places[1]] = accent;
	if (third) own[places[2]] = third;
	return own;
}

/** What is on something so large, seen from above; nothing, if it is all of one colour or has lines alone. */
function planOf(
	pattern: Pattern,
	[wide, long]: readonly [number, number],
	seed: number,
	finest: number,
) {
	const short = Math.min(wide, long);
	switch (pattern) {
		case "stripes":
			return stripes(wide, long, clamp(short / 12, 0.03, 0.12), 2);
		case "checks":
			return checks(wide, long, clamp(short / 9, 0.05, 0.3));
		case "medallion":
			return carpet(wide, long, seed, true, finest);
		case "allover":
			return carpet(wide, long, seed, false, finest);
		case "kilim":
			return kilim(wide, long);
		default:
			return undefined;
	}
}

/** The face of a floor of that kind and size, and what it is of: for whoever has a shape for it already, as a room has. */
export function faceOf(
	asked: FloorAsked,
	size: readonly [number, number],
): { surface: Surface; tones: readonly StuffName[]; main: StuffName } {
	const kind = floorKinds[asked.kind];
	const { face } = kind;
	const wanted = asked.pattern ?? kind.pattern ?? "plain";
	const laid =
		face.pile || kind.soft
			? undefined
			: asked.laid
				? relaid(face, asked.laid)
				: face.laid;
	// (Ground that one sinks into has no pattern, and pieces of two colours are a pattern of their own.)
	const pattern = kind.soft ? "plain" : wanted;
	const byTurns = laid && (pattern === "checks" || laid.colours === "turns");
	const outline = outlineFor(asked);
	const corner =
		outline === "rounded" ? (kind.corner ?? Math.min(...size) * 0.08) : 0;
	const { unit = 1, joint = 1, turn = 0, shine = 0 } = asked;
	const turned =
		(((laid?.turned ?? 0) * 180) / Math.PI + turn) * (Math.PI / 180);
	const pile = face.pile && asked.pile !== 0 ? face.pile : undefined;
	const by = asked.pile ?? 1;
	const cloth = (asked.edge ?? kind.edge) === "cloth";
	const line = cloth
		? ([0, Math.min(0.028, size[0] / 8)] as const)
		: pattern === "line"
			? ([size[0] * 0.04, size[0] * 0.04 + 0.014] as const)
			: undefined;
	const plan =
		byTurns && pattern === "checks"
			? undefined
			: planOf(pattern, size, asked.seed, pile?.pitch ?? 0.004);
	const { pile: _, laid: _laid, ...rest } = face;
	const drawnAs = plan || pattern === "line" ? pattern : "plain";
	const tones = tonesOf(kind, drawnAs, asked);
	return {
		surface: {
			...rest,
			size: [...size],
			corner,
			...((outline === "round" || outline === "oval") && { oval: true }),
			rough: clamp(
				shine < 0
					? face.rough + (0.95 - face.rough) * -shine
					: face.rough * (1 - 0.85 * shine),
				0.03,
				1,
			),
			...(laid && {
				laid: {
					...laid,
					unit: [laid.unit[0] * unit, laid.unit[1] * unit] as const,
					joint: laid.joint * joint,
					bevel: laid.bevel * Math.min(unit, 2),
					turned,
					...(!turned && { from: [-size[0] / 2, -size[1] / 2] as const }),
					...(byTurns && { colours: "turns" as const }),
				},
			}),
			...(pile && {
				pile: {
					...pile,
					high: Math.min(0.06, pile.high * by),
					leans: Math.min(0.02, pile.leans * by),
					...(asked.loops && { loops: asked.loops === "looped" ? 1 : 0 }),
				},
			}),
			...(plan && { plan }),
			...(line && { line }),
			// (Water that stands on a carpet is in it.)
			wet: clamp(
				Math.max(
					asked.wet ?? 0,
					face.pile || kind.bends ? (asked.puddles ?? 0) : 0,
				),
			),
			...(asked.wear && { worn: asked.wear }),
		},
		tones,
		main: tones[placesOf(drawnAs)[0]]!,
	};
}
