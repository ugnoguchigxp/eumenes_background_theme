import { edges, framed, outlineOf, type P } from "../algorithms/rooms";
import {
	bent,
	block,
	meshOf,
	plate,
	post,
	type Solid,
	solid,
} from "../algorithms/solid";
import { about, add, sub, type V } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import {
	across,
	barred,
	filling,
	headValue,
	joined,
	joinery,
	openIn,
	overOf,
	sideOf,
	stepped,
	upright,
} from "./kit/joinery";
import { type Joint, type Part, thing } from "./kit/thing";

/** How wide its frame is as one sees it, and how deep. */
const FRAME = 0.034;
const DEEP = 0.12;
/** How thick a leaf is, how far it is from its frame and over the floor, and how far it opens. */
const THICK = 0.04;
const PLAY = 0.004;
const OVER = 0.008;
const MOST = 1.5;

export const door = thing({
	means:
		"A door in its frame, to be set into a wall, seen from in the room: with panels, plain, with glass, of planks, with two leaves, with a lattice, or of two panels that slide",
	values: {
		kind: {
			means:
				"what it is like: panelled, flush (plain), glazed, plank (boards with iron straps), double (two panelled leaves), lattice (two leaves with a Chinese lattice above) or slide (two papered panels that slide)",
			usual: "panelled",
			of: [
				"panelled",
				"flush",
				"glazed",
				"plank",
				"double",
				"lattice",
				"slide",
			],
		},
		head: headValue,
		wide: { means: "how wide it is", usual: 0.86, least: 0.7, most: 2.6 },
		high: { means: "how high it is", usual: 2.02, least: 1.8, most: 2.8 },
		open: {
			means: "how far it stands open into the room: 0 shut, 1 all the way",
			usual: 0,
			least: 0,
			most: 1,
		},
		stuff: { means: "what it is of", usual: "white-paint", of: joined },
	},
	make({ kind, head, wide, high, open, stuff }) {
		// (The floor cuts a little off a round one, for a sill to walk over.)
		const o = filling(
			head,
			head === "round" ? Math.max(wide, high / 0.94) : wide,
			high,
		);
		const up = joinery[stuff];
		const parts: Part[] = [];
		const joints: Joint[] = [];
		const part = (
			name: string,
			of: StuffName,
			box: Solid,
			on: string | undefined,
			turned: (at: V) => V,
		) => {
			if (!box.index.length) return;
			if (open) bent(box, turned);
			parts.push({ name, stuff: of, shape: meshOf(box), ...(on && { on }) });
		};
		const { extra: _, ...ring } = framed(
			outlineOf(o),
			outlineOf(o, FRAME),
			[-DEEP, 0],
			true,
		);
		parts.push({ name: "frame", stuff: up, shape: { ...ring, extra: {} } });
		/** All that is open within the frame, over the floor. */
		const clear = outlineOf(o, FRAME + PLAY).map(([x, y]): P => [
			x,
			Math.max(OVER, y),
		]);
		const inner = edges(o, FRAME + PLAY);
		const foot = Math.max(...clear.slice(0, 2).map(([x]) => Math.abs(x)));
		const two = kind === "double" || kind === "lattice" || kind === "slide";
		// (Where it springs from its jambs what is square ends.)
		const top =
			head === "flat"
				? high - FRAME - PLAY
				: Math.min(inner.springs, high - FRAME - 0.2);
		for (const side of two ? ([-1, 1] as const) : ([-1] as const)) {
			const tail = side < 0 ? "" : "-2";
			const outline = two ? sideOf(clear, side * PLAY * 0.5, side) : clear;
			const [a, b] = !two
				? [-foot, foot]
				: side < 0
					? [-foot, -0.002]
					: [0.002, foot];
			const slides = kind === "slide";
			const hinge: V = [side * foot, 0, 0];
			const joint = slides ? undefined : `leaf${tail}`;
			if (joint)
				joints.push({
					name: joint,
					at: hinge,
					turns: { about: [0, side, 0], most: MOST * (1 - open) },
				});
			// (Those that slide stand one before the other: the near one goes over the far one.)
			const back = slides ? (side < 0 ? -0.026 : -0.056) : -THICK;
			const thick = slides ? 0.022 : THICK;
			const front = back + thick;
			const turned = (at: V): V =>
				slides
					? side < 0
						? add(at, [open * (foot - 0.05), 0, 0])
						: at
					: add(hinge, about([0, side, 0], MOST * open, sub(at, hinge)));
			const box = {
				board: solid(),
				up: solid(),
				level: solid(),
				dark: solid(),
				metal: solid(),
				glass: solid(),
			};
			const boxes = { up: box.up, level: box.level };
			const long = b - a;
			if (slides) {
				plate(box.board, outline, "z", [back + 0.002, front - 0.002], 40);
				const rim = [back, front] as const;
				if (head === "flat") {
					for (const x of [a + 0.012, b - 0.012])
						upright(boxes, x, [OVER, top], 0.024, rim);
					for (const y of [OVER + 0.012, top - 0.012])
						across(boxes, y, [a + 0.024, b - 0.024], 0.024, rim);
				}
				const x = side < 0 ? a + 0.09 : b - 0.09;
				post(
					box.metal,
					[x, 0.95, front - 0.003],
					[x, 0.95, front + 0.002],
					[0.056, 0.056],
					{ sides: 20, bevel: 0.001 },
				);
			} else if (kind === "glazed" || kind === "lattice") {
				const stile = Math.min(0.09, long * 0.16);
				const low = kind === "lattice" ? high * 0.36 : 0.26;
				const deep = [back, front] as const;
				/** Within the stiles, over the panel below. */
				const pane = openIn(o, FRAME + PLAY + stile * 0.8);
				const clip = {
					...pane,
					low: (x: number) => Math.max(low, pane.low(x)),
				};
				const [l, r] = [a + stile, b - stile];
				if (head === "flat") {
					for (const x of [a + stile / 2, b - stile / 2])
						upright(boxes, x, [OVER, top], stile, deep);
					across(boxes, top - stile / 2, [l, r], stile, deep);
				} else {
					// (Its frame goes round under what it ends in.)
					const inside = sideOf(
						overOf(outlineOf(o, FRAME + PLAY + stile), low),
						two ? side * stile : -1e3,
						two ? side : 1,
					);
					hollow(box.board, outline, inside, deep);
				}
				if (head === "flat") {
					across(boxes, low - stile / 2, [l, r], stile, deep);
					block(
						box.board,
						[l, OVER, back + 0.01],
						[r, low - stile, front - 0.01],
						0.002,
					);
				}
				const z = [back + 0.01, front - 0.008] as const;
				if (kind === "lattice")
					stepped(boxes, clip, [l, r], [low, high - FRAME - stile], z);
				else
					barred(
						boxes,
						clip,
						[l, r],
						[Math.max(1, Math.round((r - l) / 0.3)), 4],
						0.022,
						z,
					);
				const seen = sideOf(
					overOf(outlineOf(o, FRAME + PLAY + stile * 0.6), low - 0.01),
					two ? side * stile * 0.6 : -1e3,
					two ? side : 1,
				);
				plate(box.glass, seen, "z", [back + 0.012, back + 0.015], 40);
			} else {
				if (head === "flat")
					block(box.board, [a, OVER, back], [b, top, front], 0.003);
				else plate(box.board, outline, "z", [back, front], 40);
				if (kind === "plank") {
					const n = Math.max(3, Math.round(long / 0.15));
					for (let i = 1; i < n; i++) {
						const x = a + (long * i) / n;
						const end = inner.high(x) - 0.02;
						block(
							box.dark,
							[x - 0.003, OVER + 0.01, front - 0.002],
							[x + 0.003, end, front + 0.0012],
							0,
						);
					}
					for (const y of [0.3, Math.min(top, 1.9) - 0.12])
						block(
							box.metal,
							[a + 0.004, y, front - 0.001],
							[b - long * 0.16, y + 0.05, front + 0.006],
							0.002,
						);
				} else if (kind !== "flush" && head !== "round")
					panels(box, [a, b], top, front);
			}
			if (!slides) {
				// (The knob is where the leaf ends; of two leaves on each, where they meet.)
				const x = side < 0 ? b - 0.06 : a + 0.06;
				const plain = kind === "plank" || kind === "lattice";
				post(
					box.metal,
					[x, 0.98, front - 0.002],
					[x, 0.98, front + 0.034],
					[plain ? 0.05 : 0.02, 0.018],
				);
				post(
					box.metal,
					[x, 0.98, front + 0.03],
					[x, 0.98, front + 0.058],
					plain ? [0.03, 0.03] : [0.05, 0.046],
					{ sides: 18, bevel: 0.006 },
				);
			}
			const lies = kind === "slide" ? "card" : up;
			part(`leaf${tail}`, lies, box.board, joint, turned);
			part(`stiles${tail}`, slides ? "lacquer" : up, box.up, joint, turned);
			part(
				`rails${tail}`,
				slides ? "lacquer" : stuff,
				box.level,
				joint,
				turned,
			);
			part(`grooves${tail}`, "print-dark", box.dark, joint, turned);
			part(
				`handle${tail}`,
				slides ? "lacquer" : kind === "plank" ? "iron" : "brass",
				box.metal,
				joint,
				turned,
			);
			const paper = kind === "lattice";
			part(
				`${paper ? "paper" : "pane"}${tail}`,
				paper ? "tea-paper" : "pane",
				box.glass,
				joint,
				turned,
			);
		}
		return { parts, joints };
	},
});

/** Raised panels in a dark line each, two by two and three rows of them. */
function panels(
	box: { up: Solid; dark: Solid },
	[a, b]: P,
	top: number,
	front: number,
) {
	const long = b - a;
	const two = long > 0.62;
	const rim = Math.min(0.1, long * 0.18);
	const each = two ? (long - rim * 3) / 2 : long - rim * 2;
	for (const [low, high] of [
		[0.2, 0.86],
		[1.03, Math.min(1.62, top - 0.12)],
		[1.74, top - 0.12],
	] as const)
		for (let k = 0; k < (two ? 2 : 1); k++) {
			if (high - low < 0.1) continue;
			const x = a + rim + k * (each + rim);
			block(
				box.dark,
				[x, low, front - 0.002],
				[x + each, high, front + 0.001],
				0,
			);
			block(
				box.up,
				[x + 0.009, low + 0.009, front - 0.002],
				[x + each - 0.009, high - 0.009, front + 0.01],
				0.005,
			);
		}
}

/** A board of an outline with a hole of another in it: two plates that meet over and under the hole. */
function hollow(out: Solid, outer: readonly P[], inner: readonly P[], z: P) {
	const xs = inner.map(([x]) => x);
	const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
	for (const side of [-1, 1] as const) {
		const [o, i] = [outer, inner].map((it) => {
			const own = sideOf(it, middle, side);
			// (From the lowest place on the line in the middle, round to the highest.)
			const cut = own.flatMap(([x], k) =>
				Math.abs(x - middle) < 1e-9 ? [k] : [],
			);
			const low = cut.reduce((a, b) => (own[a]![1] < own[b]![1] ? a : b));
			const order = [...own.slice(low), ...own.slice(0, low)];
			return side > 0 ? order : [order[0]!, ...order.slice(1).toReversed()];
		}) as [P[], P[]];
		plate(out, [...o, ...i.toReversed()], "z", [z[0], z[1]], 40);
	}
}
