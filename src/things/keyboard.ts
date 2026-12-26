import { block, boxed, cornered } from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { faceted, heap, patch, roundOf, sheet } from "./kit/heap";
import {
	caps,
	EACH,
	foldedKeys,
	type Key,
	lead,
	roomOf,
	rowsOf,
	sloped,
} from "./kit/keys";
import { shineOf, shines, shone } from "./kit/shine";
import { inOrder, leant, moved } from "./kit/soft";
import { alike, thing } from "./kit/thing";

/**
 * What is usual for each kind, in metres: what its case, its keys, those of them without a letter and what is between them are of;
 * how high it is at its near edge and at its far one; what there is of it before its keys, behind them and beside them; how
 * round its corners are; how high its keys are, by how much smaller at their top, and how far apart at their foot.
 */
const kinds = {
	classic: {
		stuff: "beige-plastic",
		caps: "beige-plastic",
		others: "grey-body",
		well: "graphite",
		keys: "full",
		cord: "yes",
		lights: "none",
		up: [0.017, 0.038],
		round: [0.014, 0.034, 0.016],
		corner: 0.006,
		high: 0.0095,
		less: 0.003,
		room: [0, 0],
	},
	office: {
		stuff: "dark-plastic",
		caps: "graphite",
		others: "graphite",
		well: "well",
		keys: "full",
		cord: "yes",
		lights: "none",
		up: [0.009, 0.019],
		round: [0.01, 0.022, 0.009],
		corner: 0.009,
		high: 0.006,
		less: 0.0018,
		room: [0, 0],
	},
	slim: {
		stuff: "alu",
		caps: "white-plastic",
		others: "white-plastic",
		well: undefined,
		keys: "short",
		cord: "none",
		lights: "none",
		up: [0.0045, 0.0105],
		round: [0.0045, 0.0045, 0.0045],
		corner: 0.009,
		high: 0.0014,
		less: 0,
		room: [0.0013, 0.0013],
	},
	gaming: {
		stuff: "black-steel",
		caps: "dark-plastic",
		others: "dark-plastic",
		well: "well",
		keys: "compact",
		cord: "yes",
		lights: "rainbow",
		up: [0.015, 0.025],
		round: [0.006, 0.007, 0.006],
		corner: 0.004,
		high: 0.0095,
		less: 0.0026,
		room: [0, 0.0009],
	},
} as const;
type Kind = keyof typeof kinds;

const ones = (many: number) => Array.from({ length: many }, () => 1);
const MAIN = [
	[...ones(13), 2],
	[1.5, ...ones(12), 1.5],
	[1.75, ...ones(11), 2.25],
	[2.25, ...ones(10), 2.75],
	[1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
];
/** What is over the letters is a little apart from them, and what is beside them too. */
const [OVER, BESIDE] = [1.4, 0.3];
const WITHOUT: readonly Key[] = [
	[0, 0, 1, 1, true],
	...[2, 6.5, 11].flatMap((from, i) =>
		[0, 1, 2, 3].map((k): Key => [from + k, 0, 1, 1, i === 1]),
	),
	...rowsOf(MAIN, [0, OVER]),
	...[0, OVER, OVER + 1].flatMap((far) =>
		[0, 1, 2].map((k): Key => [15 + BESIDE + k, far, 1, 1, true]),
	),
	[16 + BESIDE, OVER + 3, 1, 1, true],
	...[0, 1, 2].map((k): Key => [15 + BESIDE + k, OVER + 4, 1, 1, true]),
];
const NUMBERS = 18 + 2 * BESIDE;
/** Which keys there are, and how many. */
const boards = {
	full: [
		...WITHOUT,
		...[0, 1, 2, 3].map((k): Key => [NUMBERS + k, OVER, 1, 1, true]),
		...rowsOf([ones(3), ones(3), ones(3)], [NUMBERS, OVER + 1]),
		[NUMBERS, OVER + 4, 2, 1],
		[NUMBERS + 2, OVER + 4, 1, 1],
		[NUMBERS + 3, OVER + 1, 1, 2, true],
		[NUMBERS + 3, OVER + 3, 1, 2, true],
	],
	"no-numbers": WITHOUT,
	short: foldedKeys(),
	compact: rowsOf(MAIN),
} satisfies Record<string, readonly Key[]>;
type Board = keyof typeof boards;

/** Metres that a flat thing lies over what is under it, and that its feet lift its far edge. */
const DRAWN = 0.0007;
const LIFTED = 0.011;

export const keyboard = thing({
	means:
		"A keyboard to lie before a screen: a thick one of around 1990, a plain black one from an office, a flat one of aluminium, or one for games that shines between its keys",
	values: {
		kind: {
			means:
				"what it is like: classic (thick and beige, its keys in two colours), office (plain and black), slim (flat keys on a sheet of aluminium) or gaming (high keys on a plate that shines)",
			usual: "classic",
			of: Object.keys(kinds) as [Kind, ...Kind[]],
		},
		keys: {
			means:
				"which keys it has: full (104, with numbers at their right), no-numbers (87), short (78, as a computer has that is folded up), compact (61, only the letters and what is about them), or as is usual for its kind, if natural",
			usual: "natural",
			of: ["natural", ...(Object.keys(boards) as [Board, ...Board[]])],
		},
		feet: {
			means:
				"whether the two feet under its far edge are folded in, or out, so that it slopes more",
			usual: "in",
			of: ["in", "out"],
		},
		cord: {
			means:
				"whether a cord with a plug lies behind it: as is usual for its kind, if natural",
			usual: "natural",
			of: ["natural", "yes", "none"],
		},
		lights: {
			means:
				"in which colour it shines between its keys, in none, or as is usual for its kind, if natural: in all of them that for games, and no other",
			usual: "natural",
			of: ["natural", ...shines],
		},
		stuff: {
			means: "what its case is of: as is usual for its kind, if natural",
			usual: "natural",
			of: [
				"natural",
				"beige-plastic",
				"white-plastic",
				"grey-body",
				"dark-plastic",
				"black-steel",
				"alu",
				"rose-gold",
				"blue-plastic",
				"green-plastic",
				"terra-plastic",
			],
		},
		caps: {
			means:
				"what its keys are of: as is usual for its kind, if natural, those without a letter in a colour of their own on the classic one; or all of them of one",
			usual: "natural",
			of: [
				"natural",
				"white-plastic",
				"beige-plastic",
				"grey-body",
				"dark-plastic",
				"blue-plastic",
				"green-plastic",
				"terra-plastic",
			],
		},
	},
	make(asked) {
		const own = kinds[asked.kind];
		const stuff: StuffName =
			asked.stuff === "natural" ? own.stuff : asked.stuff;
		const all: readonly Key[] =
			boards[asked.keys === "natural" ? own.keys : asked.keys];
		const lights = asked.lights === "natural" ? own.lights : asked.lights;
		const hasCord =
			(asked.cord === "natural" ? own.cord : asked.cord) === "yes";
		const [across, along] = roomOf(all, EACH);
		const [near, far, side] = own.round;
		const [wide, deep] = [across + 2 * side, along + near + far];
		const front = deep / 2;
		const [low, high] = own.up;
		/** How high it is there, from its near edge to its far one. */
		const highAt = (z: number) => mix(high, low, z / deep + 0.5);

		const made = heap();
		boxed(made.of(stuff), cornered(wide, deep, own.corner, 1), [
			[0, 0, 1, 0],
			[0, 0.86, 1, 0],
			[-0.002, 1, 1, 0],
		]);
		const shaped = heap();
		shaped.take(made, ([x, y, z]) => [x, y * highAt(z), z]);
		faceted(shaped.of(stuff));

		// The keys lie on its slope, and what is between them is seen.
		const [from, to] = [front - near, front - near - along];
		const lies = sloped([from, highAt(from)], [to, highAt(to)]);
		const well: StuffName | undefined =
			lights === "none" ? own.well : shineOf(lights);
		if (well) {
			const [x, z] = [across / 2 + 0.0015, along / 2 + 0.0015];
			shaped.moved(
				() => {
					// (Where its case has large corners, this has them too.)
					const corner = own.corner - side + 0.0015;
					if (corner > 0.002)
						sheet(
							shaped.of(well, "well"),
							[roundOf([0, 0], [2 * x, 2 * z], corner, 1)],
							DRAWN,
						);
					else patch(shaped.of(well, "well"), [-x, -z], [x, z], DRAWN);
				},
				inOrder(([a, b, c]) => [a, c, -b], lies),
			);
			shone(shaped, "well", lights, [-x, 0], [x, 0]);
		}
		const hasOwn = asked.caps === "natural";
		caps(
			shaped,
			all,
			{
				stuff: hasOwn ? own.caps : asked.caps,
				others: hasOwn ? own.others : asked.caps,
				each: EACH,
				high: own.high,
				room: own.room,
				less: own.less,
			},
			lies,
		);

		// Its feet turn it about its near edge.
		const done = heap();
		const by = asked.feet === "out" ? Math.asin(LIFTED / deep) : 0;
		const turned = leant(-by, [0, 0, front]);
		done.take(shaped, turned);
		if (by)
			for (const s of [-1, 1]) {
				const [x, z] = [s * (wide / 2 - 0.045), 0.02 - front];
				const [, under] = turned([x, 0, z + 0.004]);
				block(
					done.of("rubber-dark"),
					[x - 0.012, 0, z - 0.004],
					[x + 0.012, under + 0.001, z + 0.004],
					0,
					["+y"],
				);
			}
		if (hasCord)
			lead(
				done,
				stuff === "beige-plastic" ? "beige-deep" : "graphite",
				turned([-wide * 0.18, high * 0.45, 0.002 - front]),
				0.13,
				0.0045,
				"grey-body",
			);

		const [a, b] = done.reach(2);
		const off = moved(0, 0, -(a + b) / 2);
		const middle = heap();
		middle.take(done, off);
		const palm = off(turned([wide / 2, highAt(0) / 2, 0]));
		return {
			parts: middle.parts(),
			grips: { both: alike({ palm, into: [-1, 0, 0] }) },
		};
	},
});
