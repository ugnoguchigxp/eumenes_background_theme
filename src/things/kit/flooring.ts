/** Makes a floor of any kind (./floors.ts): its face (./floor-face.ts), and its shape as it lies there. */
import {
	flat,
	folded,
	fringeOf,
	gridOf,
	groundOf,
	type LandName,
	lands,
	type Line,
	lyingOn,
	outlineOf,
	rolled,
	seamOf,
	sheetOf,
	type Soft,
	type Step,
	trodden,
	upStairs,
	walked,
	type Water,
	waterOn,
} from "../../algorithms/floors";
import { type Mesh } from "../../algorithms/mesh";
import { block, meshOf, solid } from "../../algorithms/solid";
import { clamp } from "../../algorithms/vector";
import { floorKinds } from "./floors";
import { type FloorAsked, faceOf, outlineFor } from "./floor-face";
import type { Made, Part } from "./thing";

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
		steps.push(
			...walked([from, -way * b * 0.94], [to, way * b * 0.94], chance),
		);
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
			const [over, under] = [
				Math.max(0.012, thick * 0.6),
				thick * 1.15 + 0.004,
			];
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
		case "ruffled": {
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
	for (let i = 1; i < position.length; i += 3)
		low = Math.min(low, position[i]!);
	return low;
};
const raised = (shape: Mesh, by: number): Mesh => ({
	...shape,
	position: shape.position.map((v, i) => (i % 3 === 1 ? v + by : v)),
});
/** Its front where its back was. */
const facedAbout = (shape: Mesh): Mesh => {
	const about = (list: Float32Array<ArrayBuffer>) =>
		list.map((v, i) => (i % 3 === 1 ? v : -v));
	return {
		...shape,
		position: about(shape.position),
		normal: about(shape.normal),
	};
};

export function flooring(asked: FloorAsked & { snow?: number }): Made {
	const { snow = 0, chance } = asked;
	const kind = floorKinds[asked.kind];
	const deep =
		kind.soft?.as === "snow" ? snow || kind.soft.deep : (kind.soft?.deep ?? 0);
	const outline = outlineFor(asked);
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
		const land = asked.puddles
			? { ...uneven, much: Math.max(1, uneven.much) }
			: uneven;
		const heights = groundUnder(
			size,
			land,
			asked,
			kind.soft && { ...kind.soft, deep },
		);
		const low = heights.height.reduce(
			(least, v) => Math.min(least, v),
			Infinity,
		);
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
		const { line, steps } = lineFor(
			kind.bends ? asked : { ...asked, lies: "flat" },
			long,
			thick,
		);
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
						apart: Math.max(0.028, wide / 66),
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
					seamOf(
						lies,
						outlinePlaces(half, rows),
						Math.max(round, thick * 0.4),
						round,
					),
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
		// (Steps go up from whoever stands before them.)
		if (steps)
			return {
				parts: parts.map((part) => ({
					...part,
					shape: facedAbout(part.shape),
				})),
			};
		if (!isFlat) return { parts };
		if (!snow) return { parts, spots: spot(thick) };
		upper = thick;
	}
	// (Snow has corners.)
	if (snow && kind.soft?.as !== "snow" && outline === "square") {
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
