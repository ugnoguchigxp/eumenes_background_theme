import {
	block,
	boxed,
	cornered,
	plate,
	raised,
	rounds,
} from "../algorithms/solid";
import { clamp, type V } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { vents } from "./kit/fans";
import { floppy, led } from "./kit/fronts";
import {
	cord,
	heap,
	type Heap,
	patch,
	ringOf,
	roundOf,
	sheet,
	toUp,
} from "./kit/heap";
import { dark, keyboard, keyOf, keys, keysOf, mouse, sloped } from "./kit/keys";
import { type Shows, shows } from "./kit/pictures";
import { framed, glassOf } from "./kit/screens";
import { inOrder, leant, moved, type To } from "./kit/soft";
import { type Spot, thing } from "./kit/thing";

/** What is usual for each kind: how wide, high and deep its case is, what it is of, and what lies before it. */
const kinds = {
	upright: {
		size: [0.246, 0.345, 0.277],
		stuff: "beige-plastic",
		beside: "keys-and-mouse",
		shows: "desk",
	},
	desk: {
		size: [0.43, 0.36, 0.47],
		stuff: "beige-plastic",
		beside: "none",
		shows: "text",
	},
	keys: {
		size: [0.39, 0.1, 0.34],
		stuff: "beige-plastic",
		beside: "none",
		shows: "nothing",
	},
	round: {
		size: [0.385, 0.4, 0.44],
		stuff: "blue-plastic",
		beside: "keys-and-mouse",
		shows: "desk",
	},
} as const satisfies Record<
	string,
	{ size: V; stuff: StuffName; beside: string; shows: Shows }
>;
type Kind = keyof typeof kinds;
/** Metres from one thing in a picture to the next, and from a case to what is drawn on it. */
const LIFT = 0.00035;
const DRAWN = 0.0008;
/** Of how many flat pieces its glass is: what shines has no shades, and only at its edges one sees that it stands out. */
const PIECES = [2, 2] as const;

/** What a case is made with: how large it is, of what, and what its screen shows. */
type Case = {
	into: Heap;
	size: V;
	stuff: StuffName;
	other: StuffName;
	drives: number;
	on: boolean;
	shows: Shows;
	chance: () => number;
};

export const homecomputer = thing({
	means:
		"A computer of the first that people had at home, all in one case with its screen or its keys: a small upright one with a handle, as the first with a mouse, one for the desk with screen and keys, one that is all in its keyboard, or a round one in a colour, of 1998",
	values: {
		kind: {
			means:
				"how it is built: upright (a small beige box with its screen, of 1984), desk (screen, drives and keys in one large case, of about 1980), keys (all of it under its keys: a monitor goes on it, of 1977 to the eighties) or round (an egg in a colour with a white face, of 1998)",
			usual: "upright",
			of: Object.keys(kinds) as [Kind, ...Kind[]],
		},
		tall: {
			means: "how high its case is, 1 being usual for its kind",
			usual: 1,
			least: 0.85,
			most: 1.25,
		},
		broad: {
			means: "how wide its case is, 1 being usual for its kind",
			usual: 1,
			least: 0.9,
			most: 1.25,
		},
		deep: {
			means: "how deep its case is, 1 being usual for its kind",
			usual: 1,
			least: 0.75,
			most: 1.25,
		},
		drives: {
			means:
				"how many discs go in at its front; the round one has a tray for one or none, and one that is all keys has none",
			usual: 1,
			least: 0,
			most: 2,
			whole: true,
		},
		beside: {
			means:
				"what lies before it on the desk: a keyboard, that and a mouse, or nothing; natural is as usual for its kind, and one with keys of its own never has another keyboard",
			usual: "natural",
			of: ["natural", "keys-and-mouse", "keys", "none"],
		},
		shows: {
			means:
				"what is on its screen, if it has one: as is usual for its kind, if natural, or nothing, lines of text, a desk with windows, a program being written, charts, a landscape, a game or a table of times; that of the upright one has no colours",
			usual: "natural",
			of: ["natural", ...shows],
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
				"blue-plastic",
				"green-plastic",
				"terra-plastic",
			],
		},
	},
	make(asked, chance) {
		const { kind } = asked;
		const own = kinds[kind];
		const stuff: StuffName =
			asked.stuff === "natural" ? own.stuff : asked.stuff;
		const other: StuffName =
			stuff === "beige-plastic"
				? "beige-deep"
				: stuff === "white-plastic"
					? "grey-body"
					: "graphite";
		const size: V = [
			own.size[0] * asked.broad,
			own.size[1] * asked.tall,
			own.size[2] * asked.deep,
		];
		const [wide, , deep] = size;
		const all = heap();
		const held = cases[kind]({
			into: all,
			size,
			stuff,
			other,
			drives: asked.drives,
			// (That without a screen is on.)
			on: asked.shows !== "nothing" || kind === "keys",
			shows: asked.shows === "natural" ? own.shows : asked.shows,
			chance,
		});
		const hasKeys = kind === "desk" || kind === "keys";
		const wished = asked.beside === "natural" ? own.beside : asked.beside;
		const front = deep / 2;
		const isRound = kind === "round";
		const white: StuffName = isRound ? "white-plastic" : stuff;
		if (wished !== "none" && !hasKeys) {
			const x = wished === "keys" ? 0 : -0.045;
			const from = front + 0.075;
			const [, long] = keyboard(
				all,
				{
					stuff,
					well: other,
					keys: isRound ? "graphite" : stuff,
					others: isRound ? "graphite" : other,
				},
				moved(x, 0, from),
			);
			// (Its cord goes under the case.)
			cord(
				all.of(other, "cords"),
				[
					[x - 0.09, 0.012, from - long / 2 + 0.004],
					[x - 0.06, 0.003, front - 0.04],
				],
				0.004,
			);
		}
		if (wished === "keys-and-mouse") {
			const at = hasKeys
				? ([wide / 2 + 0.06, front - 0.08] as const)
				: ([0.165, front + 0.1] as const);
			mouse(all, {
				stuff: white,
				other: isRound ? stuff : other,
				isRound,
				to: at,
				tail: hasKeys
					? [
							[at[0] + 0.004, 0.003, at[1] - 0.09],
							[at[0] - 0.02, 0.003, at[1] - 0.15],
							[wide / 2 - 0.01, 0.003, at[1] - 0.17],
						]
					: [
							[at[0] - 0.004, 0.003, front + 0.012],
							[Math.min(at[0] - 0.08, wide / 2 - 0.02), 0.003, front - 0.05],
						],
			});
		}

		// Its middle is that of all it takes up.
		const [[a, b], [c, d]] = [all.reach(0), all.reach(2)];
		const off = moved(-(a + b) / 2, 0, -(c + d) / 2);
		const done = heap();
		done.take(all, off);
		const { palm, top } = held;
		const spots: Record<string, Spot> = top
			? { top: { ...top, at: off(top.at) } }
			: {};
		return {
			parts: done.parts(),
			grips: {
				both: {
					left: { palm: off(palm), into: [-1, 0, 0] },
					right: { palm: off([-palm[0], palm[1], palm[2]]), into: [1, 0, 0] },
				},
			},
			spots,
		};
	},
});

/** The slot that a small stiff disc goes into, and where a finger pushes it in; without a button, for it comes out by itself. */
function slot(into: Heap, x: number, y: number, far: number) {
	const well = into.of("well");
	patch(well, [x - 0.048, y - 0.0022], [x + 0.048, y + 0.0022], far);
	patch(well, [x + 0.004, y - 0.0075], [x + 0.03, y + 0.0075], far);
}
/** Places for plugs in a row behind, looking back. */
function plugs(into: Heap, y: number, wide: number, z: number, many: number) {
	const each = wide / many;
	for (let i = 0; i < many; i++) {
		const [x, half] = [(i + 0.5) * each - wide / 2, each * (i % 3 ? 0.3 : 0.4)];
		patch(
			into.of("well"),
			[x - half, y - 0.005],
			[x + half, y + 0.005],
			z - DRAWN,
			-1,
		);
	}
}
/** The largest screen of 4 to 3 that goes into so much. */
function screenIn(wide: number, high: number) {
	const own = Math.min(high, wide * 0.75);
	return [own / 0.75, own] as const;
}

/** Where a hand holds it on its left, and what something can stand on: some are round, lean back, or are held at their top. */
type Held = { palm: V; top?: Spot };
const cases: Record<Kind, (on: Case) => Held> = {
	/** It stands on a foot that is set back, so that the keyboard goes under its chin; it is held by a bar at its top. */
	upright({ into, size: [w, h, d], stuff, other, drives, on, shows, chance }) {
		const own = heap();
		const [foot, face, pit] = [h * 0.12, 0.022, 0.03];
		const [x, back, ahead] = [w / 2, -d / 2, d / 2];
		const from = ahead - face;
		const [glass, up] = screenIn(w - 0.06, (h - foot) * 0.47);
		const y = h - 0.036 - up / 2;
		own.moved(
			() => {
				framed(own, [glass, up], {
					stuff,
					other,
					size: [w, h - foot],
					middle: [0, (h + foot) / 2 - y],
					face,
					round: 0.007,
					steps: 1,
					flush: false,
				});
				// (All of it is before the wall behind it.)
				own.moved(
					() =>
						glassOf(own, [glass, up], shows, chance, {
							lift: LIFT,
							grey: true,
							pieces: PIECES,
						}),
					moved(0, 0, 0.004),
				);
			},
			moved(0, y, from),
		);
		const [long, middle] = [from - back, (from + back) / 2];
		const outline = [w - 0.001, long] as const;
		own.moved(
			() =>
				boxed(own.of(stuff), cornered(...outline, 0.007, 1), [
					[0, foot, 1, 0],
					[0, h - pit, 1, 0],
				]),
			moved(0, 0, middle),
		);
		// The pit that a hand goes into, and so the bar behind it that it is carried by.
		const grip = [w * 0.52, 0.036] as const;
		own.moved(
			() =>
				raised(
					own.of(stuff),
					[
						roundOf([0, 0], outline, 0.007, 1),
						roundOf([0, long / 2 - 0.05], grip, 0.008, 1),
					],
					[0, pit],
					{ bevel: 0.004, flush: true },
				),
			toUp([0, h - pit, middle]),
		);
		block(
			own.of(stuff),
			[-x + 0.004, 0, back + 0.004],
			[x - 0.004, foot, from - 0.012],
			0.002,
			["+y"],
		);
		for (let i = 0; i < drives; i++)
			slot(
				own,
				w * 0.17,
				foot +
					(y - up / 2 - 0.012 - foot) * (drives === 1 ? 0.5 : 0.66 - 0.34 * i),
				ahead + DRAWN,
			);
		patch(
			own.of(other),
			[-x + 0.022, foot + 0.022],
			[-x + 0.034, foot + 0.034],
			ahead + DRAWN,
		);
		led(own, on, "lit-green", -x + 0.05, foot + 0.028, ahead + DRAWN);
		// Air goes in at the foot of its sides, and out at their top.
		for (const s of [-1, 1])
			own.moved(
				() => {
					for (const [y, tall] of [
						[h - pit - 0.028, 0.034],
						[foot + 0.026, 0.026],
					] as const)
						vents(own, [0, y], [long * 0.72, tall], DRAWN, { each: 0.0085 });
				},
				([a, b, c]) => [s * (x - 0.0005 + c), b, middle - s * a],
			);
		plugs(own, foot + 0.026, w * 0.7, back, 5);
		vents(own, [0, h * 0.66], [w * 0.6, h * 0.16], back - DRAWN, { look: -1 });
		// It looks up a little at whoever sits before it.
		into.take(own, ([a, b, c]) => [
			a,
			b,
			c - (0.045 * Math.max(0, b - foot) * (c - back)) / d,
		]);
		return { palm: [x, h * 0.35, 0] };
	},

	/** A deck with the keys, and a head on it with the screen, and the drives beside that. */
	desk({ into, size: [w, h, d], stuff, drives, on, shows, chance }) {
		const [x, back, ahead] = [w / 2, -d / 2, d / 2];
		const [lip, deck] = [0.035, h * 0.27];
		const each = keyOf(w - 0.05, true);
		const [across, along] = keysOf(each, true);
		const slope = along + 0.045;
		const from = ahead - slope;
		plate(
			into.of(stuff),
			[
				[back, 0.006],
				[ahead - 0.004, 0.006],
				[ahead, 0.01],
				[ahead, lip - 0.005],
				[ahead - 0.005, lip],
				[from, deck],
				[back, deck],
			],
			"x",
			[-x, x],
			10,
		);
		block(
			into.of("rubber-dark"),
			[-x + 0.02, 0, back + 0.02],
			[x - 0.02, 0.006, ahead - 0.03],
			0,
			["+y"],
		);
		const lies = sloped([ahead, lip], [from, deck]);
		dark(into, "well", [across, along], lies);
		keys(
			into,
			{ stuff: "graphite", others: "grey-body", each, pad: true },
			lies,
		);

		// Its head leans back, and is smaller behind.
		const head = heap();
		const tall = h - deck;
		const face = 0.02;
		const column = drives ? clamp(w * 0.36, 0.13, 0.156) : 0;
		const room = w - 0.03 - column;
		const [glass, up] = screenIn(room - 0.05, tall - 0.066);
		const aside = -(w / 2 - 0.015 - room / 2);
		const middle = tall / 2;
		head.moved(
			() => {
				framed(head, [glass, up], {
					stuff,
					other: "graphite",
					size: [w - 0.012, tall],
					middle: [-aside, 0],
					face,
					round: 0.012,
					steps: 2,
				});
				glassOf(head, [glass, up], shows, chance, {
					lift: LIFT,
					pieces: PIECES,
				});
			},
			moved(aside, middle, 0),
		);
		const long = from - 0.03 - back;
		head.moved(
			() =>
				boxed(
					head.of(stuff),
					cornered(w - 0.012, tall, 0.012, 2),
					rounds([
						[0, 0],
						[0, long * 0.35],
						[-0.012, long - 0.004],
						[-0.018, long],
					]),
					{ open: "below" },
				),
			inOrder(toUp([0, middle, 0]), ([a, b, c]) => {
				const t = clamp((-c - long * 0.35) / (long * 0.65), 0, 1);
				return [a * (1 - 0.16 * t), b * (1 - 0.14 * t), c];
			}),
		);
		const at = w / 2 - 0.02 - column / 2;
		for (let i = 0; i < drives; i++)
			floppy(
				head,
				{ to: face, on },
				at,
				middle + (drives === 1 ? 0 : (0.5 - i) * Math.min(0.09, tall * 0.4)),
				column - 0.014,
			);
		patch(
			head.of("grey-body"),
			[aside - glass / 2, 0.008],
			[aside - glass / 2 + 0.04, 0.015],
			face + DRAWN,
		);
		led(head, on, "lit-red", aside + glass / 2 - 0.006, 0.0115, face + DRAWN);
		vents(head, [0, tall * 0.5], [w * 0.5, tall * 0.4], -long - DRAWN, {
			look: -1,
		});
		const leans = inOrder(
			leant(0.07, [0, 0, 0]),
			moved(0, deck - 0.0015, from - 0.03),
		);
		into.take(head, leans);
		plugs(into, deck * 0.5, w * 0.6, back, 4);
		return { palm: [x, deck * 0.5, 0] };
	},

	/** A wedge: its keys on the slope, and behind them a lid that a monitor stands on. */
	keys({ into, size: [w, h, d], stuff, other, on }) {
		const [x, back, ahead] = [w / 2, -d / 2, d / 2];
		const each = keyOf(w - 0.04);
		const [across, along] = keysOf(each);
		const [lip, brow] = [0.03, 0.03 + h * 0.24];
		const edge = ahead - along - 0.036;
		const lid = edge - 0.03;
		plate(
			into.of(stuff),
			[
				[back + 0.004, 0.005],
				[ahead - 0.005, 0.005],
				[ahead, 0.011],
				[ahead, lip - 0.006],
				[ahead - 0.006, lip],
				[edge, brow],
				[lid, h - 0.002],
				[lid - 0.006, h],
				[back + 0.006, h],
				[back, h - 0.006],
				[back, 0.01],
			],
			"x",
			[-x, x],
			10,
		);
		block(
			into.of("rubber-dark"),
			[-x + 0.02, 0, back + 0.02],
			[x - 0.02, 0.005, ahead - 0.02],
			0,
			["+y"],
		);
		const lies = sloped([ahead, lip], [edge, brow]);
		dark(into, "well", [across, along], lies);
		const brown: StuffName =
			stuff === "dark-plastic" ? "grey-body" : "graphite";
		keys(into, { stuff: brown, others: other, each }, lies);
		// Its name and a light on the brow behind the keys.
		const rise = sloped([edge, brow], [lid, h - 0.002]);
		into.moved(
			() => {
				patch(into.of(other), [-x + 0.02, -0.004], [-x + 0.07, 0.004], DRAWN);
				led(into, on, "lit-red", x - 0.03, 0, DRAWN);
			},
			inOrder(([a, b, c]) => [a, c, -b], rise),
		);
		// Holes for its warm air, at both sides of its lid; and the seam of that.
		const long = lid - back;
		into.moved(
			() => {
				for (const s of [-1, 1])
					vents(into, [s * w * 0.4, 0], [w * 0.1, long * 0.6], DRAWN, {
						each: 0.012,
					});
			},
			toUp([0, h, (lid + back) / 2]),
		);
		plugs(into, h * 0.4, w * 0.8, back, 7);
		return {
			palm: [x, h * 0.35, 0],
			top: { at: [0, h, (lid + back) / 2], wide: w * 0.9, deep: long * 0.86 },
		};
	},

	/** An egg that lies: a white face, and behind it what is of a colour and ever smaller. */
	round({ into, size: [w, h, d], stuff, drives, on, shows, chance }) {
		const [back, ahead] = [-d / 2, d / 2];
		const face = 0.026;
		const own = heap();
		const from = ahead - face;
		const [glass, up] = screenIn(w - 0.1, h * 0.55);
		const y = h - 0.042 - up / 2;
		const round = Math.min(w, h) * 0.2;
		own.moved(
			() => {
				framed(own, [glass, up], {
					stuff: "white-plastic",
					other: "grey-body",
					size: [w, h],
					middle: [0, h / 2 - y],
					face,
					round,
					steps: 4,
					bevel: 0.01,
				});
				glassOf(own, [glass, up], shows, chance, {
					lift: LIFT,
					pieces: PIECES,
				});
			},
			moved(0, y, from),
		);
		const long = from - back;
		const shares = [0, 0.2, 0.5, 0.8, 1];
		const egg: To = ([a, b, c]) => {
			const t = Math.max(0, (from - c) / long);
			const less = 1 - 0.36 * t ** 1.8 - 0.3 * t ** 9;
			return [a * less, h * 0.42 + (b - h * 0.42) * less - h * 0.05 * t * t, c];
		};
		own.moved(
			() =>
				boxed(
					own.of(stuff),
					cornered(w, h, round, 4),
					shares.map((t) => [0, t * long, 1, 0] as const),
					{ open: "below" },
				),
			inOrder(toUp([0, h / 2, from]), egg),
		);
		const low = (y - up / 2) / 2;
		const far = ahead + DRAWN;
		// (What it speaks through goes neither over its round corners nor into the tray.)
		const aside = w * 0.335;
		const off = Math.hypot(
			Math.max(0, aside - w / 2 + round),
			Math.max(0, round - low * 1.05),
		);
		const loud = Math.min(
			low * 0.42,
			round - 0.012 - off,
			w / 2 - 0.012 - aside,
			aside - w * 0.19 - 0.004,
		);
		for (const s of [-1, 1])
			sheet(
				own.of("grey-body"),
				[ringOf([s * aside, low * 1.05], loud, 12)],
				far,
			);
		if (drives) {
			patch(
				own.of("grey-body"),
				[-w * 0.19, low - 0.006],
				[w * 0.19, low + 0.016],
				far,
			);
			patch(
				own.of("well"),
				[-w * 0.18, low + 0.0085],
				[w * 0.18, low + 0.0105],
				far + DRAWN,
			);
		}
		sheet(
			own.of(on ? "lit-green" : "grey-body", on ? "led" : "grey-body"),
			[ringOf([w * 0.2 + 0.012, low * 0.6], 0.005, 10)],
			far,
		);
		// It leans back on two feet, one of them under its chin.
		const lean = 0.06;
		const lift = 0.012;
		const lies = inOrder(leant(lean, [0, 0, ahead]), moved(0, lift, 0));
		into.take(own, lies);
		for (const z of [ahead - 0.085, from - long * 0.6]) {
			const [, under] = lies(egg([0, 0, z]));
			block(
				into.of("white-plastic"),
				[-w * 0.16, 0, z - 0.015],
				[w * 0.16, under + 0.008, z + 0.015],
				0.003,
				["+y"],
			);
		}
		return { palm: lies([w / 2, h * 0.5, from + face / 2]) };
	},
};
