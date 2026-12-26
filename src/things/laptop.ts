import { block, boxed, cornered, post, rounds } from "../algorithms/solid";
import type { StuffName } from "../parts/household/kinds";
import {
	heap,
	type Heap,
	patch,
	ringOf,
	roundOf,
	sheet,
	toUp,
} from "./kit/heap";
import { caps, foldedKeys, keyOf, roomOf } from "./kit/keys";
import { pictured, shows } from "./kit/pictures";
import { screenOf } from "./kit/screens";
import { inOrder, leant, moved, type To } from "./kit/soft";
import { alike, thing } from "./kit/thing";

const ratios = {
	"16:10": [16, 10],
	"16:9": [16, 9],
	"3:2": [3, 2],
	"4:3": [4, 3],
} as const;
type Ratio = keyof typeof ratios;
/**
 * What is usual for each kind, in metres: how thick its lower half and its lid are, what there is round its screen, how round
 * its corners are, and how far it opens, in degrees.
 */
const kinds = {
	slim: {
		stuff: "alu",
		base: 0.0098,
		lid: 0.0044,
		edge: 0.0055,
		brow: 0.0065,
		chin: 0.0125,
		round: 0.011,
		hinge: 0.0045,
		most: 135,
	},
	business: {
		stuff: "black-steel",
		base: 0.0118,
		lid: 0.0064,
		edge: 0.0075,
		brow: 0.0105,
		chin: 0.0155,
		round: 0.003,
		hinge: 0.0055,
		most: 180,
	},
} as const;
type Kind = keyof typeof kinds;
/** Metres: how high its feet are, how far its lid is from what is under it, from one thing in a picture to the next, and from it to what is drawn on it. */
const FEET = 0.0012;
const APART = 0.0008;
const LIFT = 0.00022;
const DRAWN = 0.0005;
/** Metres that its keys stand out. */
const PRESSED = 0.0014;
/** Opened less than that, in degrees, it is shut: its screen would touch its keys. */
const SHUT = 12;

/** Its lower half: how large it is, up to where, and where its keys begin behind. */
type Deck = {
	into: Heap;
	wide: number;
	deep: number;
	up: number;
	stuff: StuffName;
	from: number;
};

export const laptop = thing({
	means:
		"A computer that is folded up like a book and carried along: a slim one of aluminium with round corners, black keys and a large plate under them, or a square black one for work, with a red point among its keys",
	values: {
		kind: {
			means:
				"what it is like: slim (of one piece of aluminium, its screen black to its edges with a notch at its top) or business (black and square, with two hinges that are seen, and over its plate three buttons, two of them with a red line)",
			usual: "slim",
			of: Object.keys(kinds) as [Kind, ...Kind[]],
		},
		inches: {
			means: "how large its screen is from corner to corner, in inches",
			usual: 14,
			least: 11,
			most: 18,
		},
		ratio: {
			means:
				"how wide its screen is to how high: the older ones for work had 4:3",
			usual: "16:10",
			of: Object.keys(ratios) as [Ratio, ...Ratio[]],
		},
		open: {
			means:
				"how far it is open, in degrees: under 12 it is shut, at 90 its screen stands upright, and at 180 it lies flat; the slim one goes to 135 at the most",
			usual: 112,
			least: 0,
			most: 180,
		},
		thick: {
			means:
				"how thick it is, 1 being usual for its kind today; those of around the year 2000 were twice as thick",
			usual: 1,
			least: 0.8,
			most: 2.4,
		},
		shows: {
			means:
				"what is on its screen while it is open: nothing, lines of text, a desk with windows, a program being written, charts, a landscape, a game or a table of times",
			usual: "desk",
			of: shows,
		},
		stuff: {
			means: "what it is of outside: as is usual for its kind, if natural",
			usual: "natural",
			of: [
				"natural",
				"alu",
				"rose-gold",
				"white-plastic",
				"grey-body",
				"graphite",
				"black-steel",
			],
		},
	},
	make(asked, chance) {
		const { kind } = asked;
		const own = kinds[kind];
		const isSlim = kind === "slim";
		const stuff: StuffName =
			asked.stuff === "natural" ? own.stuff : asked.stuff;
		const open = asked.open < SHUT ? 0 : Math.min(asked.open, own.most);
		const [glass, tall] = screenOf(asked.inches, ratios[asked.ratio]);
		const wide = glass + 2 * own.edge;
		const long = tall + own.brow + own.chin;
		// (Its lid begins a little beyond the middle of its hinge: so it goes past its lower half, laid flat.)
		const axis = own.hinge;
		const begins = axis + 0.0002;
		const deep = long + axis + begins;
		const up = FEET + own.base * asked.thick;
		// (What a lid has in it was never as thick as all of what is under it.)
		const lid = own.lid * (0.5 + 0.5 * asked.thick);
		const back = -deep / 2;
		const all = heap();

		boxed(
			all.of(stuff),
			cornered(wide, deep, own.round, isSlim ? 3 : 1),
			rounds(
				isSlim
					? [
							[-0.012, FEET],
							[-0.003, FEET + (up - FEET) * 0.16],
							[0, FEET + (up - FEET) * 0.5],
							[0, up],
						]
					: [
							[-0.003, FEET],
							[0, FEET + 0.003],
							[0, up],
						],
			),
		);
		for (const z of [back + 0.03, -back - 0.03])
			block(
				all.of("rubber-dark"),
				[-wide * 0.38, 0, z - 0.004],
				[wide * 0.38, FEET + 0.0004, z + 0.004],
				0,
				["+y"],
			);
		// Places for plugs, the same at both its sides.
		const plug = Math.min(0.003, (up - FEET) * 0.3);
		for (const s of [-1, 1])
			all.moved(
				() => {
					for (const [at, half] of [
						[0.03, 0.0045],
						[0.046, 0.0045],
						[0.066, 0.0075],
					] as const)
						patch(
							all.of("well"),
							[-s * (back + at) - half, -plug / 2],
							[-s * (back + at) + half, plug / 2],
							DRAWN,
						);
				},
				([a, b, c]) => [
					s * (wide / 2 + c),
					FEET + (up - FEET) * 0.72 + b,
					-s * a,
				],
			);
		// What it turns on: one long roll, or two short ones that are seen.
		for (const [a, b] of isSlim
			? [[-0.38, 0.38] as const]
			: ([
					[-0.42, -0.3],
					[0.3, 0.42],
				] as const))
			post(
				all.of("graphite"),
				[a * wide, up, back + axis],
				[b * wide, up, back + axis],
				[own.hinge * 1.96, own.hinge * 1.96],
				{ sides: 8, bevel: 0 },
			);

		// A finger opens it there.
		if (isSlim)
			patch(
				all.of(lineOn(stuff)),
				[-0.024, up - 0.0022],
				[0.024, up - 0.0002],
				-back + DRAWN,
			);

		if (open) {
			const deck: Deck = {
				into: all,
				wide,
				deep,
				up,
				stuff,
				from: back + axis + begins + 0.008,
			};
			if (isSlim) plain(deck);
			else pointed(deck);
		}

		// Its lid, upright on the middle of its hinge, with its screen ahead.
		const head = heap();
		const middle = begins + long / 2;
		head.moved(
			() =>
				boxed(
					head.of(stuff),
					cornered(wide, long, own.round, isSlim ? 3 : 1),
					rounds(
						isSlim
							? [
									[0, 0],
									[0, lid * 0.5],
									[-0.004, lid],
								]
							: [
									[0, 0],
									[0, lid - 0.001],
									[-0.001, lid],
								],
					),
				),
			toUp([0, middle, 0]),
		);
		if (isSlim)
			sheet(
				head.of("steel"),
				[ringOf([0, middle], long * 0.055, 12)],
				-lid - DRAWN,
				-1,
			);
		else
			badge(head, [wide / 2 - 0.034, begins + long - 0.026], -lid - DRAWN, -1);
		if (open) {
			const y = begins + own.chin + tall / 2;
			const face = isSlim ? 0.0015 : 0;
			sheet(
				head.of("black-glass"),
				[
					isSlim
						? roundOf(
								[0, middle],
								[wide - 2 * face, long - 2 * face],
								own.round - face,
								3,
							)
						: roundOf([0, y], [glass + 0.002, tall + 0.002], 0.001, 1),
				],
				DRAWN,
			);
			head.moved(
				() => {
					pictured(head, asked.shows, [glass, tall], chance, {
						lift: LIFT,
						dock: isSlim,
					});
					// (The eye that sees whoever sits before it hangs down into the picture.)
					if (isSlim)
						patch(
							head.of("black-glass"),
							[-glass * 0.065, tall * 0.463],
							[glass * 0.065, tall / 2 + 0.0002],
							LIFT * 5,
						);
				},
				moved(0, y, DRAWN),
			);
		}
		all.take(
			head,
			inOrder(
				moved(0, 0, -APART),
				leant(((open - 90) * Math.PI) / 180, [0, 0, 0]),
				moved(0, up, back + axis),
			),
		);

		// Its middle is that of all it takes up.
		const [a, b] = all.reach(2);
		const off = moved(0, 0, -(a + b) / 2);
		const done = heap();
		done.take(all, off);
		const palm = off([wide / 2, FEET + (up - FEET) * 0.7, 0]);
		return {
			parts: done.parts(),
			grips: { both: alike({ palm, into: [-1, 0, 0] }) },
		};
	},
});

/** Lays what `make` draws on its lower half: as on a wall there, whose upper side is away from whoever writes. */
const drawnOn = ({ into, up }: Deck, make: () => void, over = 0) =>
	into.moved(make, toUp([0, up + over, 0]));
/** Its keys, in a dark hollow. Gives how broad each is, how wide all are, and where they end in front. */
function written(
	deck: Deck,
	keys: StuffName,
	least: number,
): { each: number; across: number; ends: number } {
	const { into, wide, deep, up, from } = deck;
	const all = foldedKeys(least);
	const each = Math.min(keyOf(wide - 0.014), (deep * 0.53) / roomOf(all, 1)[1]);
	const [across, along] = roomOf(all, each);
	const z = from + along / 2;
	drawnOn(deck, () =>
		sheet(
			into.of("well"),
			[roundOf([0, -z], [across + 0.002, along + 0.002], 0.002, 1)],
			DRAWN,
		),
	);
	caps(
		into,
		all,
		{ stuff: keys, each, high: PRESSED, room: [0.0013, 0.0013] },
		moved(0, up, z),
	);
	return { each, across, ends: from + along + 0.002 };
}
/** A small plate at a slant, where its name would be. */
function badge(
	into: Heap,
	[x, y]: readonly [number, number],
	far: number,
	look: 1 | -1,
) {
	const [c, s] = [Math.cos(0.65), Math.sin(0.65) * look];
	const turned: To = ([a, b, z]) => [x + a * c - b * s, y + a * s + b * c, z];
	into.moved(
		() =>
			patch(into.of("steel"), [-0.013, -0.0025], [0.013, 0.0025], far, look),
		turned,
	);
}

/** What thin lines on it are of: such that they are seen. */
const lineOn = (stuff: StuffName): StuffName =>
	stuff === "graphite" || stuff === "black-steel" ? "well" : "graphite";
/** The slim one: its keys between two nets that it speaks through, and a plate that is as large as there is room for. */
function plain(deck: Deck) {
	const { into, wide, deep, stuff } = deck;
	const line = lineOn(stuff);
	const { across, ends } = written(
		deck,
		stuff === "white-plastic" ? "white-plastic" : "dark-plastic",
		1,
	);
	const front = deep / 2;
	drawnOn(deck, () => {
		const [high, middle] = [front - ends - 0.009, -(front + ends) / 2];
		const plate = [wide * 0.42, high] as const;
		sheet(
			into.of(line),
			[
				roundOf([0, middle], plate, 0.004, 1),
				roundOf([0, middle], [plate[0] - 0.0012, high - 0.0012], 0.0035, 1),
			],
			DRAWN,
		);
		const room = (wide - across) / 2 - 0.002;
		if (room < 0.009) return;
		const broad = Math.min(0.011, room - 0.006);
		for (const s of [-1, 1])
			patch(
				into.of(line === "well" ? "well" : "grey-body"),
				[s * (wide / 2 - room / 2) - broad / 2, -ends + 0.002],
				[s * (wide / 2 - room / 2) + broad / 2, -deck.from],
				DRAWN,
			);
	});
}

/** The one for work: a red point that moves the arrow too, and under the keys its three buttons and a small plate. */
function pointed(deck: Deck) {
	const { into, wide, deep, up, stuff } = deck;
	const least = 0.62;
	const { each, across, ends } = written(deck, "dark-plastic", least);
	// (Between the three keys that are about the middle of its letters.)
	const [x, z] = [6.75 * each - across / 2, deck.from + (least + 3) * each];
	post(into.of("ink-red"), [x, up, z], [x, up + 0.003, z], [0.0076, 0.0068], {
		sides: 10,
		bevel: 0.0008,
	});
	const half = Math.min(0.053, wide * 0.17);
	const [from, to] = [ends + 0.002, ends + 0.0135];
	for (const [a, b, isLined] of [
		[-1, -0.24, true],
		[-0.24, 0.24, false],
		[0.24, 1, true],
	] as const) {
		const [left, right] = [x + a * half + 0.0005, x + b * half - 0.0005];
		block(
			into.of("dark-plastic"),
			[left, up, from],
			[right, up + 0.0012, to],
			0,
			["-y"],
		);
		if (isLined)
			drawnOn(
				deck,
				() =>
					patch(
						into.of("ink-red"),
						[left + 0.002, -to + 0.001],
						[right - 0.002, -to + 0.0026],
						DRAWN,
					),
				0.0012,
			);
	}
	const front = deep / 2;
	drawnOn(deck, () => {
		sheet(
			into.of(stuff === "graphite" ? "black-steel" : "graphite"),
			[
				roundOf(
					[x, -(front - 0.006 + to + 0.001) / 2],
					[2 * half, front - 0.007 - to],
					0.002,
					1,
				),
			],
			DRAWN,
		);
		badge(into, [wide / 2 - 0.03, -front + 0.02], DRAWN, 1);
		// What it is switched on with.
		sheet(
			into.of("steel"),
			[ringOf([wide / 2 - 0.022, -deck.from + 0.0045], 0.003, 10)],
			DRAWN,
		);
	});
}
