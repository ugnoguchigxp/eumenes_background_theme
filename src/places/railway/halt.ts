/**
 * A small station under the open sky: a platform with a fence behind it, a shelter to wait in, a board with its name,
 * lamps, and trees whose crowns come up from the ground below. It is as high and as deep as a large one (./station.ts).
 */
import { createRandom } from "../../parts/backdrop-gl";
import {
	type Grid,
	Kind,
	pick,
	Ridge,
	Tree,
	tree,
	Wall,
	type Writer,
} from "../../parts/buildings/writer";
import { mostAt } from "../../algorithms/sights";
import type { Dry } from "../../parts/weather/three";
import { type Land, WATER } from "./land";
import { DECK } from "./parts";
import { mix, type Landscape, type LineEvent } from "./route";
import {
	BACK,
	bench,
	DARK_STEEL,
	EDGE,
	inside,
	platform,
	signBox,
	stair,
	standingNameBoard,
	stationVariant,
	STATION_FLAG,
	TOP,
	type Scope,
	vendingArea,
} from "./station";
import { SignType } from "./station-signs";
import { Leaf } from "./verge";

/** Its lamps: metres from one to the next, and from its end to the first of them; and where each hangs. */
export const LAMPS = { apart: 9, first: 9, up: TOP + 3.72, z: -7.7 } as const;
const flowers = [
	[0.72, 0.42, 0.45],
	[0.78, 0.69, 0.42],
	[0.72, 0.7, 0.74],
] as const;
/** With no marks of a station's own on it. */
const BARE: Grid = [3, 3, 0, 0];
/** The posts of the lamps and all that stands along the fence. */
const BEHIND = BACK + 0.55;

const woods = [
	[0.62, 0.51, 0.4],
	[0.55, 0.49, 0.43],
	[0.66, 0.6, 0.5],
] as const;
const roofs = [
	[0.43, 0.29, 0.26],
	[0.31, 0.37, 0.41],
	[0.34, 0.39, 0.35],
] as const;
const fences = [
	[0.72, 0.71, 0.67],
	[0.5, 0.55, 0.53],
	[0.62, 0.56, 0.49],
] as const;

/** Its slab, that the weather has been on. */
const slabs = [
	[0.49, 0.48, 0.46],
	[0.46, 0.46, 0.45],
	[0.51, 0.48, 0.44],
] as const;

type V = readonly [x: number, y: number, z: number];
type Colour = readonly number[];
/** Boxes of one thing that stands about `worldX`: written with it, if that lies in this chunk. */
function boxes({ out, from }: Scope, worldX: number) {
	return (
		[x, y, z]: V,
		[wide, tall, deep]: V,
		colour: Colour,
		grid: Grid = STATION_FLAG,
		kind: number = Kind.plain,
	) =>
		out.put(
			"box",
			[worldX + x - from, y, z, 0],
			[wide, tall, deep, kind],
			colour,
			0,
			grid,
		);
}

/** The side of the slab towards the rails: a stone along its edge, and the joints between its pieces. */
function face({ out, from, a, b, event }: Scope) {
	out.put(
		"box",
		[(a + b) / 2 - from, TOP - 0.17, EDGE + 0.04, 0],
		[b - a, 0.16, 0.1, Kind.plain],
		[0.52, 0.51, 0.49],
	);
	for (let x = event.start + 3; x < event.end; x += 3)
		if (x >= a && x < b)
			out.put(
				"box",
				[x - from, DECK - 0.05, EDGE + 0.005, 0],
				[0.035, TOP - DECK - 0.12, 0.012, Kind.plain],
				[0.27, 0.27, 0.26],
			);
}

function lamp(scope: Scope, worldX: number) {
	if (!inside(scope, worldX)) return;
	const put = boxes(scope, worldX);
	scope.out.put(
		"cylinder",
		[worldX - scope.from, TOP, BEHIND, 0],
		[0.13, LAMPS.up - TOP + 0.16, 0.13, Kind.plain],
		DARK_STEEL,
	);
	put([0, TOP, BEHIND], [0.26, 0.22, 0.26], DARK_STEEL);
	const arm = LAMPS.z - BEHIND;
	put(
		[0, LAMPS.up + 0.08, BEHIND + arm / 2],
		[0.07, 0.07, arm + 0.1],
		DARK_STEEL,
	);
	put([0, LAMPS.up + 0.02, LAMPS.z], [0.3, 0.09, 0.52], DARK_STEEL);
	put(
		[0, LAMPS.up - 0.03, LAMPS.z],
		[0.24, 0.06, 0.44],
		[0.96, 0.86, 0.68],
		BARE,
		Kind.light,
	);
}

/** The shelter's middle: it is open to the rails, of boards up to one's waist and of glass over that. */
const SHELTER = { wide: 4.7, back: BACK + 0.55, front: -6.95, eaves: 2.5 };
function shelter(scope: Scope, worldX: number, wood: Colour, roof: Colour) {
	if (!inside(scope, worldX)) return;
	const { wide, back, front, eaves } = SHELTER;
	const put = boxes(scope, worldX);
	const deep = front - back;
	const boards: Grid = [3, 0.14, 0, Wall.sheet];
	const beam = wood.map((c) => c * 0.84);
	for (const x of [-wide / 2, 0, wide / 2])
		for (const z of [back, front])
			if (x || z === back) put([x, TOP, z], [0.13, eaves, 0.13], beam, BARE);
	for (const z of [back, front])
		put([0, TOP + eaves, z], [wide + 0.5, 0.16, 0.13], beam, BARE);
	put([0, TOP + 0.08, back], [wide - 0.13, 0.94, 0.07], wood, boards);
	put(
		[0, TOP + 1.02, back],
		[wide - 0.13, eaves - 1.02, 0.05],
		[0.58, 0.63, 0.66],
		[eaves, 1.5, 0, Wall.clear],
		Kind.glass,
	);
	for (const x of [-wide / 2, wide / 2]) {
		put(
			[x, TOP + 0.08, (back + front) / 2],
			[0.07, 0.94, deep - 0.13],
			wood,
			boards,
		);
		put(
			[x, TOP + 1.02, (back + front) / 2],
			[0.05, eaves - 1.02, deep - 0.13],
			[0.58, 0.63, 0.66],
			[eaves, 1.5, 0, Wall.clear],
			Kind.glass,
		);
	}
	scope.out.put(
		"prism",
		[worldX - scope.from, TOP + eaves + 0.16, (back + front) / 2, Ridge.along],
		[wide + 0.9, 0.72, deep + 1.1, Kind.plain],
		roof,
		7,
		[0.5, 0.45, 0.4, Wall.sheet],
	);
	// (From below its roof would be seen through.)
	put(
		[0, TOP + eaves + 0.13, (back + front) / 2],
		[wide + 0.86, 0.045, deep + 1.06],
		wood,
		BARE,
	);
	bench(scope, worldX - 1.05, -8.15);
	signBox(
		scope,
		worldX + 1.2,
		TOP + 0.2,
		back + 0.07,
		0.98,
		0.7,
		0.03,
		SignType.poster,
		scope.variant,
		0.25,
	);
}

/** A trough of flowers by the fence; the leaves in it are cards, as the verge's (./verge.ts). */
function trough(
	scope: Scope,
	worldX: number,
	random: () => number,
	cards: number[],
) {
	const wide = 1.1 + 0.5 * random();
	const colour = pick(flowers, random);
	const own = createRandom(Math.floor(random() * 1e6));
	if (!inside(scope, worldX)) return;
	const put = boxes(scope, worldX);
	const z = BEHIND + 0.1;
	put([0, TOP, z], [wide, 0.34, 0.36], [0.5, 0.45, 0.4], BARE);
	put([0, TOP + 0.34, z], [wide - 0.08, 0.012, 0.28], [0.25, 0.21, 0.18], BARE);
	const spread = (n: number) => (own() - 0.5) * n;
	for (let k = 0; k < 20 * wide; k++)
		cards.push(
			worldX - scope.from + spread(wide - 0.3),
			TOP + 0.33,
			z + spread(0.2),
			own() * Math.PI,
			0.26 + 0.16 * own(),
			0.2 + 0.14 * own(),
			own() < 0.7 ? Leaf.shrub : Leaf.fern,
			spread(0.5),
			0.85 + 0.3 * own(),
		);
	for (let k = 0; k < 16 * wide; k++) {
		const size = 0.03 + 0.025 * own();
		put(
			[spread(wide - 0.1), TOP + 0.42 + 0.17 * own(), z + spread(0.34)],
			[size, size * 0.8, size],
			colour,
			BARE,
		);
	}
}

/** Trees that stand on the ground below, along the fence, their crowns over it: with gaps for the land to show. */
function crowns(
	out: Writer,
	land: Land,
	{ start, end }: LineEvent,
	from: number,
	to: number,
	random: () => number,
) {
	const kinds = [Tree.cherry, Tree.cherry, Tree.broad, Tree.ginkgo];
	for (let x = start + 3; x < end; x += 5 + 9 * random()) {
		const z = BACK - 4.2 - 2.5 * random();
		const [kind, scale] = [pick(kinds, random), 1.35 + 0.25 * random()];
		const ground = land.height(x, z);
		const own = createRandom(mix(land.seed, Math.round(x * 10)));
		if (x < from || x >= to || ground < WATER + 0.5) continue;
		tree(out, x - from, z, own, scale, ground, kind);
	}
}

/** What a station is made of, and where its shelter stands. (Alike for each chunk that it lies in: it hangs on the station alone.) */
function laidOut(seed: number, event: LineEvent) {
	const random = createRandom(mix(seed + 107, Math.round(event.start)));
	const [wood, roof, fence, slab] = [
		pick(woods, random),
		pick(roofs, random),
		pick(fences, random),
		pick(slabs, random),
	];
	// Nothing stands before what is to be seen. (One looks from over the rails: past what lies further back than that.)
	const sights = event.halt?.sights ?? [];
	const clear = (x: number, z: number, wide: number) =>
		mostAt(
			sights.filter(({ eye, to }) => z > Math.min(eye[1], to[1])),
			x,
			z,
			wide / 2,
		) >
		TOP + 3;
	const middle = (event.start + event.end) / 2;
	const bench = event.halt?.bench;
	// (Not over a bench in the middle.)
	const off = (bench ? 4.4 : 3) + 0.4 * random();
	const first = random() < 0.5 ? -1 : 1;
	const side = [first, -first].find((way) =>
		clear(middle + way * off, SHELTER.front, SHELTER.wide),
	);
	if (!side) throw new RangeError("a halt has no room for its shelter");
	const at = middle + side * off;
	return {
		wood,
		roof,
		fence,
		slab,
		clear,
		middle,
		side,
		at,
		random,
		bench: bench && { x: middle + bench.x, z: bench.z },
	};
}

/** Where the station's shelter keeps off rain and snow, in metres along the line and across it. */
export function shelterOf(seed: number, event: LineEvent): Dry {
	const { at } = laidOut(seed, event);
	const { wide, back, front, eaves } = SHELTER;
	const half = wide / 2 + 0.4;
	return {
		left: at - half,
		right: at + half,
		back: back - 0.5,
		front: front + 0.5,
		eaves: TOP + eaves,
	};
}

export function halt(
	out: Writer,
	land: Land,
	event: LineEvent,
	from: number,
	to: number,
	landscape: Landscape,
	/** The plants on it, as ./verge.ts has them. */
	cards: number[],
) {
	const a = Math.max(event.start, from);
	const b = Math.min(event.end, to);
	if (b <= a) return;
	const scope: Scope = {
		out,
		event,
		from,
		a,
		b,
		variant: stationVariant(event, landscape),
	};
	const own = laidOut(land.seed, event);
	const { wood, roof, fence, slab, clear, middle, side, at, random } = own;
	const mid = (a + b) / 2 - from;
	platform(scope, mid, b - a, slab);
	face(scope);
	out.put(
		"box",
		[mid, TOP, BACK + 0.12, 0],
		[b - a, 1.12, 0.06, Kind.fence],
		fence,
	);
	out.put(
		"box",
		[mid, TOP + 1.12, BACK + 0.12, 0],
		[b - a, 0.05, 0.11, Kind.plain],
		fence,
	);
	for (const end of [event.start, event.end])
		if (inside(scope, end - 0.01))
			out.put(
				"box",
				[end - from, TOP, (EDGE + BACK) / 2 - 0.4, 0],
				[0.06, 1.12, EDGE - BACK - 1.8, Kind.fence],
				fence,
			);
	for (let x = event.start + LAMPS.first; x < event.end; x += LAMPS.apart)
		lamp(scope, x);

	shelter(scope, at, wood, roof);
	if (own.bench) bench(scope, own.bench.x, own.bench.z);
	const beside = at + side * (SHELTER.wide / 2 + 1.1);
	if (clear(beside, -8.3, 2.4)) vendingArea(scope, beside, beside + 1.1 * side);
	const board = middle - side * (3.1 + 1.3 * random());
	if (clear(board, -8.55, 2.9)) standingNameBoard(scope, board, -8.55);
	for (const x of [board - side * 3.2, board - side * 5, board - side * 12])
		trough(scope, x, random, cards);
	for (const x of [middle - 22, middle + 17]) {
		if (inside(scope, x)) bench(scope, x, -8.3);
		standingNameBoard(scope, x + 4.6, -8.55);
	}
	stair(scope, event.end - 12);
	crowns(out, land, event, from, to, random);
}
