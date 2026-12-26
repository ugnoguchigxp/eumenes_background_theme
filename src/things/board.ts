import { block, post, solid, type Solid } from "../algorithms/solid";
import { clamp, mix, type V } from "../algorithms/vector";
import { hands, runs, starts } from "../algorithms/writing";
import type { StuffName } from "../parts/household/kinds";
import { leant, partsOf, put, type To } from "./kit/soft";
import { alike, type Face, thing } from "./kit/thing";
import { finishes, grains } from "./kit/woods";

/** What it is framed with besides wood. */
const metals = ["steel", "black-steel", "brass"] as const;
/** What is written with, on slate and on enamel. */
const chalks = {
	natural: "chalk-white",
	yellow: "chalk-yellow",
	red: "chalk-red",
	blue: "chalk-blue",
	green: "chalk-green",
} as const;
const pens = {
	natural: "ink-black",
	yellow: "ink-yellow",
	red: "ink-red",
	blue: "ink-blue",
	green: "ink-green",
} as const;
const inks = Object.keys(chalks) as (keyof typeof chalks)[];

/** How far its frame stands out before what one writes on, and how far that is before the middle of it. */
const LIP = 0.006;
const PLATE = 0.009;
/** An easel leans back by so many radians, and its third leg stands out behind by so much of its height. */
const LEANS = 0.17;
const BEHIND = 0.34;

export const board = thing({
	means:
		"A blackboard or a whiteboard with whatever is to be read on it, written there by hand with chalk or with pens: a small one on an easel before a café, one on wheels for a class or a meeting, or one without anything under it, to be put up on a wall",
	values: {
		kind: {
			means: "green or black slate, for chalk, or white enamel, for pens",
			usual: "green",
			of: ["green", "black", "white"],
		},
		words: {
			means:
				"what is written on it; \\n begins a new line, [[ ]] is of another colour, {{ }} larger, and __ __ has a line under it",
			usual: "",
			longest: 240,
		},
		letters: {
			means:
				"how high a letter is, in metres: 0.3 for one word to be read from afar; less, if all would not fit",
			usual: 0.1,
			least: 0.02,
			most: 0.8,
		},
		hand: {
			means:
				"how it is written: a scrawl leans, strays, climbs and runs into itself",
			usual: "neat",
			of: hands,
		},
		slant: {
			means:
				"how many degrees its lines climb to the right, beyond what the hand does of itself",
			usual: 0,
			least: -12,
			most: 12,
		},
		thick: {
			means: "how broad its strokes are, 1 being usual",
			usual: 1,
			least: 0.5,
			most: 3,
		},
		ink: {
			means:
				"the colour it is written in: white on slate and black on enamel, if natural",
			usual: "natural",
			of: inks,
		},
		runs: {
			means:
				"in rows, or from above in columns, the first of them on the right",
			usual: "rows",
			of: runs,
		},
		from: {
			means: "from the upper corner on, or all of it in the middle",
			usual: "corner",
			of: starts,
		},
		wiped: {
			means: "how much is left of what was wiped off before",
			usual: 0.5,
			least: 0,
			most: 1,
		},
		wide: {
			means: "how wide what one writes on is",
			usual: 1.8,
			least: 0.25,
			most: 3.6,
		},
		face: {
			means: "how high that is, from its lower edge to its upper one",
			usual: 0.9,
			least: 0.2,
			most: 1.8,
		},
		up: {
			means: "how high its lower edge is over the floor",
			usual: 0.85,
			least: 0.25,
			most: 1.2,
		},
		stands: {
			means:
				"what it stands on: a frame on wheels, an easel, or nothing, to be put up on a wall",
			usual: "wheels",
			of: ["wheels", "easel", "none"],
		},
		behind: {
			means:
				"what is on its other side, if not on an easel: a clean one, or a copy with the same words, for those who see it from there",
			usual: "nothing",
			of: ["nothing", "clean", "copy"],
		},
		frame: {
			means:
				"what its frame and its stand are of: wood round slate and steel round enamel, if natural",
			usual: "natural",
			of: ["natural", ...finishes, ...metals],
		},
		tray: {
			means:
				"the ledge under it, filled with chalk or pens and something to wipe with",
			usual: "filled",
			of: ["filled", "empty", "none"],
		},
	},
	make(asked, chance) {
		const { kind, wide, face: tall, stands, behind, tray, wiped } = asked;
		const { words, letters, hand, slant, thick, ink, runs, from } = asked;
		const enamel = kind === "white";
		const frame =
			asked.frame === "natural" ? (enamel ? "steel" : "oak") : asked.frame;
		const colours = enamel ? pens : chalks;
		const least = Math.min(wide, tall);
		/** How broad its frame is, and how far it goes before its middle and behind it. */
		const edge = clamp(0.035 * least + 0.012, 0.016, 0.042);
		const two = behind !== "nothing" && stands !== "easel";
		const far = PLATE + LIP;
		const back = two ? far : PLATE + 0.002;
		const low = stands === "none" ? edge : Math.max(asked.up, edge + 0.1);
		const [x, top] = [wide / 2, low + tall];
		/** An easel has all that hangs on it lean back, about its lower edge. */
		const to: To = stands === "easel" ? leant(LEANS, [0, low, 0]) : (at) => at;

		const [slate, sides, rails, legs, feet] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const [ledge, felt, grip, wheels, caps] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const sticks = new Map<keyof typeof chalks, Solid>(
			inks.map((it) => [it, solid()]),
		);
		const laid = (out: Solid, make: () => void) => put(out, make, to);

		laid(slate, () =>
			block(
				slate,
				[-x - 0.003, low - 0.003, -PLATE],
				[x + 0.003, top + 0.003, PLATE],
				0.001,
			),
		);
		for (const g of [-1, 1])
			laid(sides, () =>
				block(
					sides,
					[g * x, low - edge, -back],
					[g * (x + edge), top + edge, far],
					0.002,
				),
			);
		for (const [a, b] of [
			[low - edge, low],
			[top, top + edge],
		] as const)
			laid(rails, () =>
				block(rails, [-x, a, -back], [x, b, far - 0.0008], 0.002),
			);

		// The ledge, and what lies on it.
		const deep = clamp(0.05 * tall + 0.03, 0.04, 0.07);
		const floor = low - edge + 0.008;
		if (tray !== "none") {
			const long = stands === "easel" ? x + edge : 0.94 * x;
			laid(ledge, () => {
				block(
					ledge,
					[-long, floor - 0.008, far - 0.001],
					[long, floor, far + deep],
					0.0015,
				);
				block(
					ledge,
					[-long, floor - 0.008, far + deep - 0.005],
					[long, floor + 0.007, far + deep],
					0.0015,
				);
			});
			if (tray === "filled") lies(long);
		}
		function lies(long: number) {
			const z = far + deep * 0.45;
			// Something to wipe with, to the right.
			const half = Math.min(0.07, long * 0.28);
			const [right, turn] = [long - half - 0.03, (chance() - 0.5) * 0.12];
			const wiper = Math.min(0.022, deep * 0.34);
			const about: To = ([a, b, c]) => [
				right + a * Math.cos(turn) - c * Math.sin(turn),
				b,
				z + a * Math.sin(turn) + c * Math.cos(turn),
			];
			laid(felt, () =>
				put(
					felt,
					() =>
						block(
							felt,
							[-half, floor, -wiper],
							[half, floor + 0.016, wiper],
							0.002,
						),
					about,
				),
			);
			laid(grip, () =>
				put(
					grip,
					() =>
						block(
							grip,
							[-half, floor + 0.016, -wiper],
							[half, floor + 0.034, wiper],
							0.004,
						),
					about,
				),
			);
			// Sticks of chalk of which some are used up more, or pens with their caps on, to the left.
			const all = [ink, ...inks.filter((it) => it !== ink)].slice(
				0,
				clamp(Math.floor((long - 0.06) / 0.12), 1, 4),
			);
			const [r, most] = enamel ? [0.0085, 0.135] : [0.0055, 0.072];
			let at = -long + 0.03;
			for (const [i, it] of all.entries()) {
				const l = Math.min(
					long * 0.5,
					enamel ? most : most * (0.45 + 0.55 * chance()),
				);
				const lean = (chance() - 0.5) * 0.5 * Math.min(1, (deep * 0.5) / l);
				const [y, off] = [floor + r, (i % 2 ? 0.006 : -0.004) + z];
				const place = (t: number) =>
					[at + l * t, y, off + lean * l * (t - 0.5)] as const;
				const own = sticks.get(it)!;
				if (enamel) {
					laid(caps, () =>
						post(caps, place(0), place(0.62), [2 * r, 2 * r], { sides: 12 }),
					);
					laid(own, () =>
						post(own, place(0.62), place(1), [2.1 * r, 1.9 * r], {
							sides: 12,
						}),
					);
				} else
					laid(own, () =>
						post(own, place(0), place(1), [2 * r, 1.8 * r], { sides: 12 }),
					);
				at += l + 0.02 + 0.03 * chance();
			}
		}

		// What it stands on.
		if (stands === "wheels") {
			const beam = clamp(0.03 + 0.008 * wide, 0.032, 0.05);
			/** Its posts are beside the frame, and it hangs between them on two bolts. */
			const p = x + edge + 0.012 + beam / 2;
			const r = Math.min(0.036, low * 0.12);
			const foot = 2 * r + 0.014;
			const reach = clamp(0.16 * (low + tall), 0.2, 0.33);
			for (const g of [-1, 1]) {
				block(
					legs,
					[g * p - beam / 2, foot, -beam / 2],
					[g * p + beam / 2, low + 0.62 * tall, beam / 2],
					0.003,
				);
				post(
					caps,
					[g * (x + edge - 0.002), low + tall / 2, 0],
					[g * (p + beam / 2 + 0.018), low + tall / 2, 0],
					[0.02, 0.026],
					{ sides: 14 },
				);
				block(
					feet,
					[g * p - beam / 2 - 0.002, foot - 0.001, -reach],
					[g * p + beam / 2 + 0.002, foot + beam, reach],
					0.004,
				);
				for (const s of [-1, 1]) {
					const z = s * (reach - 0.035);
					post(caps, [g * p, foot, z], [g * p, r * 1.5, z], [0.016, 0.02], {
						sides: 10,
					});
					post(
						wheels,
						[g * p - 0.011, r, z],
						[g * p + 0.011, r, z],
						[2 * r, 2 * r],
						{ sides: 20, bevel: 0.004 },
					);
				}
			}
			const bar = foot + beam + Math.min(0.1, 0.2 * low);
			block(
				rails,
				[-p, bar, -beam * 0.36],
				[p, bar + beam * 0.9, beam * 0.36],
				0.003,
			);
		}
		if (stands === "easel") {
			const beam = clamp(0.02 + 0.012 * tall, 0.022, 0.04);
			const inner = x * 0.62;
			/** The line of its legs behind the board, from the floor up to over it. */
			const plane = -back - beam / 2;
			const high = top + edge + Math.min(0.09, 0.12 * tall);
			const at = (px: number, y: number, z = plane) => to([px, y, z]);
			/** So high along the board, a leg would be on the floor. */
			const ends = low - (low + Math.sin(LEANS) * plane) / Math.cos(LEANS);
			/** Leant over without being tilted: so its foot lies flat on the floor. */
			const leg = (a: V, b: V) =>
				put(
					legs,
					() =>
						post(legs, [0, 0, 0], [0, b[1], 0], [beam, beam], { sides: 10 }),
					([px, y, pz]) => [
						px + mix(a[0], b[0], y / b[1]),
						y,
						pz + mix(a[2], b[2], y / b[1]),
					],
				);
			for (const g of [-1, 1])
				leg(at(g * inner * 1.22, ends), at(g * inner * 0.5, high));
			const over = at(0, high - 0.06);
			leg(
				[0, 0, over[2] - BEHIND * (over[1] + 0.2)],
				[0, over[1], over[2] - beam * 0.6],
			);
			const bar = at(0, high - 0.05);
			block(
				feet,
				[-inner * 0.62, bar[1] - beam * 0.7, bar[2] - beam * 0.9],
				[inner * 0.62, bar[1] + beam * 0.7, bar[2] - beam * 0.05],
				0.002,
			);
			const under = low - edge - 0.008 - beam * 0.4;
			laid(rails, () =>
				block(
					rails,
					[-inner * 1.2, under - beam * 0.4, plane - beam * 0.4],
					[inner * 1.2, under + beam * 0.4, far],
					0.002,
				),
			);
		}

		const [upright, along]: readonly StuffName[] =
			frame in grains
				? [grains[frame as keyof typeof grains].up, frame]
				: [frame, frame];
		const text: Face["text"] = {
			words,
			size: letters,
			hand,
			slant,
			runs,
			from,
			broad: (enamel ? 0.0038 : 0.0066) * thick,
			seed: Math.floor(chance() * 2 ** 31),
		};
		const middle = to([0, low + tall / 2, PLATE]);
		const over = to([0, low + tall / 2 + 1, PLATE]);
		const before = to([0, low + tall / 2, PLATE + 1]);
		const way = (a: readonly number[]) =>
			a.map((v, k) => v - middle[k]!) as never as Face["up"];
		const front: Omit<Face, "text"> = {
			at: middle,
			up: way(over),
			out: way(before),
			wide,
			high: tall,
			with: enamel ? "pen" : "chalk",
			ink: colours[ink],
			mark: colours[
				enamel
					? ink === "red"
						? "blue"
						: "red"
					: ink === "yellow"
						? "natural"
						: "yellow"
			],
			wiped,
		};
		const has = words.trim() !== "";
		const faces: Face[] = [{ ...front, ...(has && { text }) }];
		if (two)
			faces.push({
				...front,
				at: [0, middle[1], -PLATE],
				out: [0, 0, -1],
				...(behind === "copy" && has && { text }),
			});
		return {
			parts: partsOf([
				[
					"face",
					enamel ? "enamel-white" : `slate-${kind as "green" | "black"}`,
					slate,
				],
				["sides", upright!, sides],
				["rails", along!, rails],
				["legs", upright!, legs],
				["feet", grainOf(frame), feet],
				["ledge", along!, ledge],
				["felt", "felt", felt],
				["grip", enamel ? "dark-plastic" : "beech", grip],
				["wheels", "rubber-dark", wheels],
				["fittings", enamel ? "white-plastic" : "black-steel", caps],
				...inks.map(
					(it) => [`${it}-stick`, colours[it], sticks.get(it)!] as const,
				),
			]),
			grips: {
				both: alike({
					palm: to([x + edge, low + tall * 0.25, 0]),
					into: [-1, 0, 0],
				}),
			},
			faces,
		};
	},
});

/** The same of what runs from its front to its back. */
const grainOf = (frame: string): StuffName =>
	frame in grains
		? grains[frame as keyof typeof grains].in
		: (frame as StuffName);
