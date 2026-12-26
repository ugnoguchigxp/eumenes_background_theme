import {
	bent,
	boxed,
	cornered,
	drawn,
	type Flat,
	meshOf,
	oval,
	post,
	raised,
	rounds,
	solid,
} from "../algorithms/solid";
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
/** How far off its curves may be, in the numbers of its path, of which most are 24 wide: less than half a pixel, if it fills 512. */
const FINE = 0.018;
/** How thick a bar or a pin is, how high a foot, and how far over that hangs what stands on a pin. */
const BAR = 0.026;
const FOOT = 0.06;
const HANGS = 0.035;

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
		"The mark of an AI, of who makes it or of a service on the web, as a solid thing: by itself, or on a board like the one an app has",
	values: {
		mark: {
			means:
				"whose it is: Claude Code's little animal, Gemini's star, Grok's ring with a stroke, OpenAI's knot, DeepSeek's whale, Qwen's three bars, the wave of Meta's Muse, Google's G, Microsoft's four squares, Amazon's a with its smile, Instagram's camera, or X's letter",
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
		const fine =
			board === "none"
				? (own.fine?.alone ?? FINE)
				: (own.fine?.board ?? FINE) / ACROSS;
		const shapes = own.layers.map((layer) => ({
			layer,
			drawings: drawn(layer.path, fine),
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
					? oval(wide, wide, 48)
					: cornered(wide, wide, 0.23 * wide, 8),
				rounds(
					[
						[-edge, -deep / 2],
						[0, -deep / 2, edge],
						[0, deep / 2, edge],
						[-edge, deep / 2],
					],
					3,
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
			parts.push({
				name: i ? `mark-${i + 1}` : "mark",
				stuff,
				shape: meshOf(box),
				...(own.turns && { turns: on(middle) }),
				...(washes.length && {
					washes: washes.map(({ stuff, from, to }) => ({
						stuff,
						from: on(from),
						to: on(to),
					})),
				}),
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
					3,
				),
				rounds(
					[
						[0, 0],
						[0, FOOT * wide, round],
						[-round, FOOT * wide],
					],
					2,
				),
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
					{ sides: 8, bevel: 0 },
				);
				parts.push({ name: "pin", stuff: "steel", shape: meshOf(pin) });
			}
		}

		const hold =
			board === "none" && own.held !== undefined
				? on([0, own.held])[1]
				: centre;
		const sides =
			board === "none"
				? meets(
						shapes.flatMap(({ drawings }) =>
							drawings.flat().map((ring) => ring.map(on)),
						),
						1,
						hold + 1e-6,
					)
				: [-wide / 2, wide / 2];
		const palm = (x: number) => [x, hold, 0] as const;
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
