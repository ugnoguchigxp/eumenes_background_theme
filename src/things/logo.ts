import {
	bent,
	boxed,
	cornered,
	drawn,
	type Flat,
	type Mesh,
	meshOf,
	oval,
	post,
	raised,
	rounds,
	scored,
	solid,
	type V,
} from "../algorithms/solid";
import { clamp } from "../algorithms/vector";
import { type Mark, markNames, marks } from "./kit/marks";
import { thing, type Part } from "./kit/thing";

/** All of these are parts of how wide it is. How thick a mark is by itself, how far it stands out from a board, and that. */
const THICK = 0.15;
const OUT = 0.05;
const BOARD = 0.11;
/** So much of a board a mark takes, and so much of a round one it may reach over from the middle. */
const ACROSS = 0.68;
const REACH = 0.82;
/** So much is taken off its edges. */
const BEVEL = 0.011;
/** How fine its curves are drawn, in the numbers of its path: most are 24 wide. */
const FINE = 0.02;
/** How thick a bar or a pin is, how high a foot, and how far over that hangs what stands on a pin. */
const BAR = 0.026;
const FOOT = 0.06;
const HANGS = 0.035;
/** A colour that goes over into another does so in so many steps. */
const STEPS = 2;

/** Where outlines meet a line: how high, straight over a place (`k` is 0), or how far out, at a height (1). */
function meets(rings: readonly (readonly Flat[])[], k: 0 | 1, at: number) {
	return rings.flatMap((ring) =>
		ring.flatMap((a, i) => {
			const b = ring[(i + 1) % ring.length]!;
			if (a[k] > at === b[k] > at) return [];
			const t = (at - a[k]) / (b[k] - a[k]);
			return [a[1 - k]! + (b[1 - k]! - a[1 - k]!) * t];
		}),
	);
}

export const logo = thing({
	means:
		"The mark of an AI or of who makes it, as a solid thing: by itself, or on a board like the one an app has",
	values: {
		mark: {
			means:
				"whose it is: Claude Code's little animal, Gemini's star, Grok's ring with a stroke, OpenAI's knot, DeepSeek's whale, Qwen's three bars, or the wave of Meta's Muse",
			usual: "claude",
			of: markNames,
		},
		wide: {
			means: "how wide it is; as high as it is wide, or less",
			usual: 0.24,
			least: 0.05,
			most: 2,
		},
		thickness: {
			means: "how thick it is for its size: 1 is usual",
			usual: 1,
			least: 0.4,
			most: 2.5,
		},
		board: {
			means:
				"what it lies on: nothing, a square board with round corners, or a round one",
			usual: "none",
			of: ["none", "square", "round"],
		},
		foot: {
			means:
				"what it stands on: nothing, or a block of wood; without one, most marks stand on a point",
			usual: "none",
			of: ["none", "block"],
		},
	},
	make({ mark, wide, thickness, board, foot }) {
		const own: Mark = marks[mark];
		const shapes = own.layers.map((layer) => ({
			layer,
			drawings: drawn(layer.path, FINE),
		}));
		const places = shapes.flatMap(({ drawings }) => drawings.flat(2));
		const ends = ([0, 1] as const).map((k) => {
			const all = places.map((place) => place[k]);
			return [Math.min(...all), Math.max(...all)] as const;
		}) as [Flat, Flat];
		const [across, up] = ends.map(([from, to]) => to - from) as [
			number,
			number,
		];
		const middle = ends.map(([from, to]) => (from + to) / 2) as [
			number,
			number,
		];
		const far = Math.max(
			...places.map(([x, y]) => Math.hypot(x - middle[0], y - middle[1])),
		);
		/** Metres to one of the numbers of its path. */
		const each =
			board === "none"
				? wide / across
				: wide *
					Math.min(
						ACROSS / Math.max(across, up),
						board === "round" ? (REACH * 0.5) / far : Infinity,
					);
		const high = board === "none" ? up * each : wide;
		const stands = foot === "block";
		const pinned = board === "none" && !own.feet;
		const floor = stands
			? wide * (FOOT + (board !== "none" ? -0.015 : pinned ? HANGS : 0))
			: 0;
		const centre = floor + high / 2;
		const on = ([x, y]: Flat): Flat => [
			(x - middle[0]) * each,
			centre - (y - middle[1]) * each,
		];
		const parts: Part[] = [];

		const thick =
			wide * thickness * (board === "none" ? (own.thick ?? THICK) : OUT);
		const deep = wide * thickness * BOARD;
		if (board !== "none") {
			const plate = solid();
			const edge = 0.3 * deep;
			boxed(
				plate,
				board === "round"
					? oval(wide, wide, 72)
					: cornered(wide, wide, 0.23 * wide, 10),
				rounds(
					[
						[-edge, -deep / 2],
						[0, -deep / 2, edge],
						[0, deep / 2, edge],
						[-edge, deep / 2],
					],
					4,
				),
			);
			bent(plate, ([x, y, z]) => [x, centre - z, y]);
			parts.push({ name: "board", stuff: own.board, shape: meshOf(plate) });
		}
		const back = board === "none" ? -thick / 2 : deep / 2;
		for (const [i, { layer, drawings }] of shapes.entries()) {
			const { stuff, deep: share = 1, over, washes = [] } = layer;
			const box = solid();
			const span: [number, number] = over
				? [back + thick, back + thick + 0.012 * wide]
				: board === "none"
					? [(-share * thick) / 2, (share * thick) / 2]
					: [back, back + share * thick];
			for (const drawing of drawings)
				raised(
					box,
					drawing.map((ring) => ring.map(on)),
					span,
					{
						bevel: Math.min(BEVEL * wide, (span[1] - span[0]) * 0.3),
						flush: over || board !== "none",
					},
				);
			const ways = washes.map(({ from, to }) => {
				const [a, b] = [on(from), on(to)];
				const [x, y] = [b[0] - a[0], b[1] - a[1]];
				const long = x * x + y * y;
				const way: V = [x / long, y / long, 0];
				return { way, from: a[0] * way[0] + a[1] * way[1] };
			});
			for (const { way, from } of ways)
				for (let k = 0; k <= STEPS; k++) scored(box, way, from + k / STEPS);
			const shape = meshOf(box);
			parts.push({
				name: i ? `mark-${i + 1}` : "mark",
				stuff,
				shape: washes.length ? washed(shape, ways) : shape,
				...(washes.length && { washes: washes.map(({ stuff }) => stuff) }),
			});
		}

		const bar = BAR * wide;
		if (board === "none" && own.bars) {
			const bars = solid();
			const z = back + 0.8 * bar;
			for (const [from, to] of own.bars)
				post(bars, [...on(from), z], [...on(to), z], [bar, bar], {
					sides: 8,
					bevel: 0,
				});
			parts.push({ name: "bars", stuff: "steel", shape: meshOf(bars) });
		}
		if (stands) {
			const block = solid();
			const round = 0.012 * wide;
			boxed(
				block,
				cornered(
					wide * (own.feet && board === "none" ? 0.94 : 0.56),
					Math.max(0.24 * wide, 1.5 * (board === "none" ? thick : deep)),
					0.03 * wide,
				),
				rounds([
					[-round / 2, 0],
					[0, round / 2],
					[0, FOOT * wide, round],
					[-round, FOOT * wide],
				]),
			);
			parts.push({ name: "foot", stuff: "walnut", shape: meshOf(block) });
			if (pinned) {
				const pin = solid();
				const rings = shapes[0]!.drawings.flat().map((ring) => ring.map(on));
				const x = own.pin === undefined ? 0 : (own.pin - middle[0]) * each;
				const under = Math.min(...meets(rings, 0, x + 1e-6));
				post(
					pin,
					[x, FOOT * wide * 0.5, 0],
					[x, under + 0.03 * wide, 0],
					[bar, bar],
					{ bevel: 0 },
				);
				parts.push({ name: "pin", stuff: "steel", shape: meshOf(pin) });
			}
		}

		const sides =
			board === "none"
				? meets(
						shapes.flatMap(({ drawings }) =>
							drawings.flat().map((ring) => ring.map(on)),
						),
						1,
						centre + 1e-6,
					)
				: [-wide / 2, wide / 2];
		const palm = (x: number) => [x, centre, 0] as const;
		return {
			parts,
			grips: {
				both: {
					left: { palm: palm(Math.max(...sides)), into: [-1, 0, 0] },
					right: { palm: palm(Math.min(...sides)), into: [1, 0, 0] },
				},
			},
		};
	},
});

/** How much of each colour that is laid over it there is at each of its corners. */
function washed(shape: Mesh, ways: readonly { way: V; from: number }[]): Mesh {
	const { position } = shape;
	const size = ways.length as 1 | 2 | 3;
	const data = new Float32Array((position.length / 3) * size);
	for (let i = 0; i < position.length / 3; i++) {
		// (What is laid on later hides what was there.)
		let left = 1;
		for (let k = size - 1; k >= 0; k--) {
			const { way, from } = ways[k]!;
			const gone =
				position[i * 3]! * way[0] + position[i * 3 + 1]! * way[1] - from;
			const much = left * (1 - clamp(gone));
			data[i * size + k] = much;
			left -= much;
		}
	}
	return { ...shape, extra: { ...shape.extra, washed: { size, data } } };
}
