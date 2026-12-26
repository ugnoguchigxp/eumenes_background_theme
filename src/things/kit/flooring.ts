/** Makes a floor of any kind (./floors.ts): its face, its colours, and its shape as it lies there. */
import {
	carpet,
	checks,
	flat,
	folded,
	fringeOf,
	gridOf,
	groundOf,
	type LandName,
	lands,
	type Laying,
	type LayingName,
	layings,
	type Line,
	lyingOn,
	outlineOf,
	type Pattern,
	kilim,
	rolled,
	rollOf,
	seamOf,
	sheetOf,
	type Soft,
	type Step,
	stripes,
	type Surface,
	trodden,
	upStairs,
	walked,
	type Water,
	waterOn,
} from "../../algorithms/floors";
import type { Mesh } from "../../algorithms/mesh";
import { block, meshOf, solid } from "../../algorithms/solid";
import { clamp } from "../../algorithms/vector";
import type { StuffName } from "../../parts/household/kinds";
import { type FloorFace, type FloorKind, floorKinds, type Kind, wools } from "./floors";
import type { Made, Part } from "./thing";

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
export const lying = ["flat", "end", "rolled", "stairs", "folds"] as const;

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
	loops?: "cut" | "looped";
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

/** What a kind is of, where another way of laying it is asked for: the narrower side of a piece stays. */
function relaid(face: FloorFace, as: LaidAs): FloorFace["laid"] {
	if (as === "whole") return undefined;
	const { turned: _, slides: _slides, loose: _loose, rounded: _rounded, ...own } =
		face.laid ?? {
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
			...(as !== "hexagons" && { loose: 0.8 }),
			...(as === "round" && { rounded: 1, bevel: narrow * 0.35, deep: narrow * 0.2 }),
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
		(_, i) => (isFull && kind.tones.length < 8 ? wools[i]! : kind.tones[i]) ?? kind.tones[0]!,
	);
	if (isFull && kind.tones !== wools && kind.pattern !== pattern)
		own[2] = kind.tones[0]!;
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
	const outline = asked.outline ?? kind.outline ?? "square";
	const corner =
		outline === "rounded" ? (kind.corner ?? Math.min(...size) * 0.08) : 0;
	const { unit = 1, joint = 1, turn = 0, shine = 0 } = asked;
	const turned = (laid?.turned ?? 0) + (turn * Math.PI) / 180;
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
				shine < 0 ? face.rough + (0.95 - face.rough) * -shine : face.rough * (1 - 0.85 * shine),
				0.03,
				1,
			),
			...(laid && {
				laid: {
					...laid,
					unit: [laid.unit[0] * unit, laid.unit[1] * unit] as const,
					joint: laid.joint * joint,
					bevel: laid.bevel * Math.min(unit, 2),
					...(turned
						? { turned }
						: { from: [-size[0] / 2, -size[1] / 2] as const }),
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
				Math.max(asked.wet ?? 0, face.pile || kind.bends ? (asked.puddles ?? 0) : 0),
			),
			...(asked.wear && { worn: asked.wear }),
		},
		tones,
		main: tones[placesOf(drawnAs)[0]]!,
	};
}

/** Ground with its hollows, whoever has gone over it, and the water that stands there. */
function groundUnder(
	size: readonly [number, number],
	{ as, much }: { as: LandName; much: number },
	{ puddles = 0, uneven = 0, trodden: tracks = 0, seed, chance }: FloorAsked,
	soft?: { as: Soft; deep: number },
): Water {
	const cell = clamp(Math.max(...size) / 220, 0.0125, 0.05);
	const at = lands[as];
	const more = much + uneven * (as === "laid" || as === "churned" ? 2 : 1);
	const lies = gridOf(size, cell, (x, z) => at(x + 7, z + 5, seed) * more);
	const steps: Step[] = [];
	const [a, b] = [size[0] / 2, size[1] / 2];
	const many = soft ? Math.ceil(tracks * 5) : 0;
	for (let i = 0; i < many; i++) {
		// (From one end to the other, each a little otherwise.)
		const [from, to] = [chance(), chance()].map((v) => (v - 0.5) * 1.3 * a) as [
			number,
			number,
		];
		const way = i % 2 ? -1 : 1;
		steps.push(...walked([from, -way * b * 0.94], [to, way * b * 0.94], chance));
	}
	const gone = steps.length ? trodden(lies, steps, soft!.as, soft!.deep) : lies;
	return puddles > 0 && soft?.as !== "snow" ? waterOn(gone, puddles) : gone;
}

/** Steps that a carpet lies on. */
const STEP = { high: 0.15, deep: 0.34 };
/** An outline from corner to corner, up its one side and down the other. */
const outlinePlaces = (
	half: (far: number) => number,
	rows: readonly number[],
): (readonly [number, number])[] => [
	...rows.map((far) => [half(far), far] as const),
	...rows
		.toReversed()
		.map((far) => [-half(far), far] as const)
		.filter(([x]) => x < -1e-3),
];

function lineFor(
	{ lies = "flat", much = 0.5, chance }: FloorAsked,
	long: number,
	thick: number,
): { line: Line; steps?: number } {
	switch (lies) {
		case "end": {
			const from = long * (1 - clamp(much, 0.05, 0.9) * 0.7);
			return { line: rolled(long, from, thick, Math.max(0.018, 2.2 * thick)) };
		}
		case "rolled":
			return { line: rolled(long, 0, thick, Math.max(0.018, 2.2 * thick)) };
		case "stairs": {
			// (It goes over the edge of a step no closer than it is thick, or its back would lie through its face.)
			const [over, under] = [Math.max(0.012, thick * 0.6), thick * 1.15 + 0.004];
			const each = STEP.high + STEP.deep;
			const most = Math.floor((long - 0.5) / each);
			if (most < 1) return { line: flat(long) };
			const steps = clamp(Math.round(1 + much * 5), 1, Math.min(6, most));
			const [round, corner] = [
				(2 - Math.PI / 2) * over,
				(2 - Math.PI / 2) * under,
			];
			const rest =
				long - steps * (STEP.high - round - corner) - (steps - 1) * STEP.deep;
			return {
				steps,
				line: upStairs({
					many: steps,
					...STEP,
					before: rest * 0.55,
					after: rest * 0.45,
					over,
					under,
				}),
			};
		}
		case "folds": {
			const many = Math.max(1, Math.round(1 + much * 4));
			return {
				line: folded(
					long,
					Array.from({ length: many }, (_, i) => ({
						at: ((i + 0.35 + 0.3 * chance()) / many) * long,
						wide: Math.min(0.9 / many, 0.16) * long ** 0.5,
						high: 0.012 + 0.022 * chance(),
					})),
				),
			};
		}
		default:
			return { line: flat(long) };
	}
}

const lowestOf = ({ position }: Mesh) => {
	let low = Infinity;
	for (let i = 1; i < position.length; i += 3) low = Math.min(low, position[i]!);
	return low;
};
const raised = (shape: Mesh, by: number): Mesh => ({
	...shape,
	position: shape.position.map((v, i) => (i % 3 === 1 ? v + by : v)),
});

export function flooring(asked: FloorAsked & { snow?: number }): Made {
	const { snow = 0, chance } = asked;
	const kind = floorKinds[asked.kind];
	const deep =
		kind.soft?.as === "snow" ? snow || kind.soft.deep : (kind.soft?.deep ?? 0);
	const outline = asked.outline ?? kind.outline ?? "square";
	const wide = asked.wide || kind.size[0];
	const long = outline === "round" ? wide : asked.long || kind.size[1];
	const size = [wide, long] as const;
	const { surface, tones, main } = faceOf(asked, size);
	const parts: Part[] = [];
	const share = surface.oval ? 0.6 : 0.9;
	const spot = (high: number) => ({
		top: { at: [0, high, 0] as const, wide: wide * share, deep: long * share },
	});

	// Ground, or anything hard that is not level.
	/** How high whatever falls on it comes to lie. */
	let upper: number;
	const uneven = kind.land ?? { as: "laid" as const, much: 0 };
	const isGround =
		!kind.bends &&
		outline === "square" &&
		!surface.pile &&
		(kind.soft || uneven.much > 0 || asked.uneven || asked.puddles);
	if (isGround) {
		const land = asked.puddles ? { ...uneven, much: Math.max(1, uneven.much) } : uneven;
		const heights = groundUnder(size, land, asked, kind.soft && { ...kind.soft, deep });
		const low = heights.height.reduce((least, v) => Math.min(least, v), Infinity);
		// (Under the deepest print there is still some of it.)
		const foot = Math.max(kind.thick, deep * 1.05, 0.01) - Math.min(0, low);
		upper = foot + low;
		parts.push({
			name: "floor",
			stuff: main,
			shape: groundOf(heights, size, { off: kind.soft ? 0.0022 : 0.003, foot }),
			laid: { surface: { ...surface, heights }, tones },
		});
	} else {
		const high = surface.pile?.high ?? 0;
		const thick = kind.thick + high;
		const { line, steps } = lineFor(kind.bends ? asked : { ...asked, lies: "flat" }, long, thick);
		const { half, stops } = outlineOf(wide, long, surface.corner, surface.oval);
		const shape = sheetOf({ line, half, stops, thick, pile: high });
		// (A roll may lie a hair lower than what goes into it.)
		const by = -lowestOf(shape);
		const lies = lyingOn(line);
		parts.push({
			name: "floor",
			stuff: main,
			shape: raised(shape, by),
			laid: { surface, tones },
		});
		const edge = asked.edge ?? kind.edge;
		const isFlat = line.stops.length <= 2;
		if (kind.bends && edge === "fringe" && (asked.lies ?? "flat") !== "rolled")
			parts.push({
				name: "fringe",
				stuff: "wool-cream",
				shape: raised(
					fringeOf(line, lies, half, {
						hangs: clamp(long * 0.025, 0.03, 0.08),
						apart: Math.max(0.028, wide / 90),
						thick: Math.max(0.004, kind.thick),
						chance,
						both: asked.lies !== "end",
					}),
					by,
				),
			});
		if (kind.bends && edge === "seam") {
			const round = Math.max(0.0025, thick * 0.32);
			const rows = [...new Set([...line.stops, ...stops])]
				.toSorted((a, b) => a - b)
				.filter((far, i, all) => !i || far - all[i - 1]! > 1e-4);
			parts.push({
				name: "seam",
				stuff: tones[1]!,
				shape: raised(
					seamOf(lies, outlinePlaces(half, rows), Math.max(round, thick * 0.4), round),
					by,
				),
			});
		}
		if (steps)
			parts.push({
				name: "steps",
				stuff: "limestone",
				shape: stairsUnder(line, wide, steps),
			});
		if (!isFlat) return { parts };
		if (!snow) return { parts, spots: spot(thick) };
		upper = thick;
	}
	if (snow && kind.soft?.as !== "snow") {
		const { trodden: tracks = 0, seed } = asked;
		const own = flooring({
			kind: "snow",
			// (A hair wider: two sides in one place would show by turns.)
			wide: wide + 0.004,
			long: long + 0.004,
			snow,
			trodden: tracks,
			seed,
			chance,
		});
		for (const part of own.parts)
			parts.push({ ...part, name: "snow", shape: raised(part.shape, upper) });
	}
	return { parts };
}

function stairsUnder(line: Line, wide: number, steps: number): Mesh {
	const all = solid();
	const z = lyingOn(line);
	const last = z(0, line.long, 0)[2];
	// (The front of each is where the carpet goes straight up.)
	for (let i = 0; i < steps; i++) {
		const high = STEP.high * (i + 1);
		let [low, up] = [0, line.long];
		for (let turn = 0; turn < 40; turn++) {
			const mid = (low + up) / 2;
			if (line.at(mid).y < high - STEP.high / 2) low = mid;
			else up = mid;
		}
		const front = z(0, low, 0)[2];
		const back = i < steps - 1 ? front + STEP.deep : last;
		const side = wide / 2 + 0.15;
		block(all, [-side, high - STEP.high, front], [side, high, back], 0.004);
	}
	return meshOf(all);
}
