import {
	block,
	boxed,
	cornered,
	plate,
	post,
	rounds,
} from "../algorithms/solid";
import { clamp, type V } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { vents } from "./kit/fans";
import { heap, patch } from "./kit/heap";
import { pictured, shows } from "./kit/pictures";
import { bend, screenOf, slab } from "./kit/screens";
import { inOrder, moved, type To } from "./kit/soft";
import { alike, thing } from "./kit/thing";

/** Metres: how thick one of them is, and how much thicker in the middle behind. */
const THICK = 0.028;
const BULGE = 0.022;

export const bigscreen = thing({
	means:
		"A large flat screen for a room or a hall, or a wall put together of several: a television on its feet, one on wheels for a meeting, a sign that stands on the floor or hangs from the ceiling, or a whole wall of them, bent if asked",
	values: {
		inches: {
			means: "how large each screen is from corner to corner, in inches",
			usual: 65,
			least: 32,
			most: 110,
		},
		turned: {
			means:
				"whether each lies on its long side, or stands upright as signs do",
			usual: "level",
			of: ["level", "upright"],
		},
		across: {
			means: "how many of them there are side by side",
			usual: 1,
			least: 1,
			most: 5,
			whole: true,
		},
		rows: {
			means: "how many there are one over the other",
			usual: 1,
			least: 1,
			most: 4,
			whole: true,
		},
		curve: {
			means:
				"how much all of it is bent about those before it, as 1 over the metres to the middle of that bend; 0 is flat, and all of it goes no more than a third of the way round",
			usual: 0,
			least: 0,
			most: 0.5,
		},
		stands: {
			means:
				"what holds it: feet (two of them, on a sideboard), wheels (a frame that is pushed about), plinth (a heavy plate on the floor and a post), column (a case that goes down to the floor), rods (from the ceiling: its top is where that is) or wall (nothing, it is put up on a wall)",
			usual: "feet",
			of: ["feet", "wheels", "plinth", "column", "rods", "wall"],
		},
		up: {
			means:
				"how high its lower edge is over the floor on wheels, a plinth or a column, or how long the rods are that it hangs from",
			usual: 0.85,
			least: 0.3,
			most: 1.8,
		},
		edge: {
			means: "how broad the frame is round each screen",
			usual: 0.01,
			least: 0.003,
			most: 0.05,
		},
		shows: {
			means:
				"what is on it, all of them together: nothing, lines of text, a desk with windows, a program being written, charts, a landscape, a game or a table of times",
			usual: "view",
			of: shows,
		},
		stuff: {
			means: "what its frame and what holds it are of",
			usual: "black-steel",
			of: ["black-steel", "dark-plastic", "white-body", "grey-body", "alu"],
		},
	},
	make(asked, chance) {
		const { across, rows, stands, edge, shows } = asked;
		const stuff: StuffName = asked.stuff;
		const [wide, high] = screenOf(
			asked.inches,
			[16, 9],
			asked.turned === "upright",
		);
		/** From the middle of one to that of the next. */
		const [w, h] = [wide + 2 * edge, high + 2 * edge];
		const [broad, tall] = [w * across, h * rows];
		const curve = Math.min(asked.curve, (Math.PI * 2) / 3 / broad);
		const lift = 0.0005 * Math.max(1, broad / 2.4);
		const lip = lift * 13;
		const own = heap();
		for (let i = 0; i < across; i++)
			for (let k = 0; k < rows; k++)
				own.moved(
					() =>
						slab(own, [wide, high], {
							stuff,
							edge,
							thick: THICK,
							bulge: across * rows > 1 ? 0 : BULGE,
							lip,
						}),
					moved(w * (i - (across - 1) / 2), h * (k - (rows - 1) / 2), 0),
				);
		// (One picture over all of them, that goes on behind their frames.)
		pictured(own, shows, [broad - 2 * edge, tall - 2 * edge], chance, { lift });
		const isOne = across * rows === 1;
		if (isOne) {
			vents(
				own,
				[0, -high * 0.12],
				[wide * 0.3, high * 0.1],
				-THICK - BULGE - 0.0006,
				{ each: 0.012, upright: true, look: -1 },
			);
			patch(
				own.of("lit-red", "led"),
				[-0.004, -high / 2 - edge * 0.6],
				[0.004, -high / 2 - edge * 0.4],
				lip + 0.0003,
			);
		}
		const bends = bend(own, broad, curve, 0.005);

		const all = heap();
		const back = THICK + (isOne ? BULGE : 0);
		const foot =
			stands === "wall" || stands === "rods"
				? 0
				: stands === "feet"
					? 0.07
					: asked.up;
		const middle = foot + tall / 2;
		const placed = inOrder(bends, moved(0, middle, 0));
		all.take(own, moved(0, middle, 0));
		const out = all.of(stuff, "stand");
		/** Where the back of it is, so far to the side, and which way is to the side there. */
		const behind = (x: number, y: number, off = 0): V =>
			placed([x, y - middle, -back - off]);
		/** For what is made as if the back of it were at z = 0: so far to the side it is turned as the screen is there. */
		const turned = (x: number): To => {
			const [a, , c] = behind(x, 0);
			const [cos, sin] = [Math.cos(curve * x), Math.sin(curve * x)];
			return ([p, y, r]) => [a + p * cos - r * sin, y, c + p * sin + r * cos];
		};
		const x = broad / 2;
		if (stands === "feet") {
			const many = across > 2 ? across : 2;
			for (let i = 0; i < many; i++) {
				const at = x * 0.76 * ((2 * i) / (many - 1) - 1);
				const [a, , c] = behind(at, 0, -back / 2);
				const reach = clamp(tall * 0.16, 0.1, 0.24);
				plate(
					out,
					[
						[c - reach, 0],
						[c + reach, 0],
						[c + reach, 0.008],
						[c + 0.016, 0.052],
						[c + 0.016, foot + 0.03],
						[c - 0.012, foot + 0.03],
						[c - 0.012, 0.052],
						[c - reach, 0.008],
					],
					"x",
					[a - 0.012, a + 0.012],
				);
			}
		}
		if (stands === "wheels" || stands === "plinth") {
			// One frame for each of two that are side by side.
			const frames =
				stands === "plinth" ? across : Math.max(1, Math.round(broad / 2.2));
			/** Half as broad as a post is. */
			const beam = clamp(0.016 * (foot + tall), 0.026, 0.055);
			const top = foot + tall * (rows > 1 ? 0.92 : 0.68);
			const reach = clamp(0.2 * (foot + tall), 0.26, 0.75);
			const half = clamp((broad / frames) * 0.24, 0.12, 0.42);
			/** How far the screen comes away from the posts, if it is bent. */
			const gap = (curve * half * half) / 2;
			const low = stands === "wheels" ? 0.085 : 0.02;
			// (The posts are behind the back of it.)
			const behindIt = -0.03;
			const frame = () => {
				for (const a of [-half, half]) {
					block(
						out,
						[a - beam, low, behindIt - 0.02],
						[a + beam, top, behindIt + 0.02],
						0.004,
					);
					// (What is between the post and the screen.)
					for (const y of [foot + tall * 0.16, top - 0.09])
						block(
							out,
							[a - 0.022, y - 0.03, behindIt + 0.018],
							[a + 0.022, y + 0.03, gap + 0.006],
							0.001,
						);
					if (stands === "plinth") continue;
					const [from, to] = [behindIt - reach * 0.8, behindIt + reach];
					block(out, [a - 0.028, 0.068, from], [a + 0.028, 0.11, to], 0.006);
					for (const z of [from + 0.035, to - 0.035]) {
						post(all.of("steel"), [a, 0.05, z], [a, 0.07, z], [0.024, 0.03], {
							sides: 10,
						});
						post(
							all.of("rubber-dark"),
							[a - 0.013, 0.031, z],
							[a + 0.013, 0.031, z],
							[0.062, 0.062],
							{ sides: 16, bevel: 0.005 },
						);
					}
				}
				if (stands === "plinth") {
					const deep = clamp(reach * 1.3, 0.34, 0.8);
					// (Of a bent one, those side by side come nearer to one another in front.)
					const each = (broad / frames) * (1 - curve * (deep / 2 + 0.045));
					all.moved(
						() =>
							boxed(
								out,
								cornered(Math.min(2 * half + 0.24, each - 0.01), deep, 0.03, 3),
								rounds([
									[0, 0],
									[0, 0.018, 0.004],
									[-0.01, 0.021],
								]),
							),
						moved(0, 0, 0.015),
					);
					return;
				}
				block(
					out,
					[-half, 0.072, behindIt - 0.018],
					[half, 0.106, behindIt + 0.018],
					0.003,
				);
				// A shelf before the posts, for what one writes with or a small computer.
				const shelf = clamp(foot * 0.62, 0.22, foot - 0.08);
				block(
					out,
					[-half - 0.03, shelf, behindIt - 0.02],
					[half + 0.03, shelf + 0.014, behindIt + 0.26],
					0.003,
				);
			};
			for (let i = 0; i < frames; i++)
				all.moved(frame, turned(broad * ((i + 0.5) / frames - 0.5)));
		}
		if (stands === "column") {
			// Down to the floor: a case for each that is side by side, a little deeper than they are.
			const deep = clamp(0.03 * (foot + tall) + 0.05, 0.08, 0.16);
			for (let i = 0; i < across; i++) {
				all.moved(
					() => {
						block(
							out,
							[-w / 2, 0.03, -deep],
							[w / 2, foot + tall, 0.001],
							0.004,
						);
						block(
							out,
							[-w / 2, 0.03, 0],
							[w / 2, foot + 0.001, back + lip],
							0.003,
							["-z"],
						);
						boxed(
							all.of("graphite"),
							cornered(w + 0.1, deep + 0.26, 0.02, 3),
							rounds([
								[0, 0],
								[0, 0.022, 0.004],
								[-0.012, 0.031],
							]),
						);
						if (foot > 0.36)
							vents(
								all,
								[0, foot * 0.4],
								[w * 0.5, foot * 0.24],
								back + lip + 0.0006,
								{ each: 0.018 },
							);
						vents(
							all,
							[0, foot + tall * 0.3],
							[w * 0.5, tall * 0.16],
							-deep - 0.0006,
							{ each: 0.02, look: -1 },
						);
					},
					turned(w * (i - (across - 1) / 2)),
				);
			}
		}
		if (stands === "rods") {
			const many = Math.max(2, across);
			const ceiling = tall + asked.up;
			for (let i = 0; i < many; i++) {
				const at = x * 0.62 * ((2 * i) / (many - 1) - 1);
				const [a, , d] = behind(at, 0, 0.022);
				post(out, [a, tall * 0.4, d], [a, ceiling - 0.004, d], [0.034, 0.034], {
					sides: 14,
				});
				block(
					out,
					[a - 0.07, ceiling - 0.012, d - 0.07],
					[a + 0.07, ceiling, d + 0.07],
					0.002,
				);
				for (const y of [tall * 0.46, tall * 0.84])
					block(
						out,
						[a - 0.03, y - 0.05, d - 0.02],
						[a + 0.03, y + 0.05, d + 0.024],
						0.002,
					);
			}
		}
		if (stands === "wall")
			for (const s of across > 1 ? [-1, 0, 1] : [-1, 1]) {
				const [a, , d] = behind(s * x * 0.44, 0);
				block(
					out,
					[a - 0.03, tall * 0.25, d - 0.028],
					[a + 0.03, tall * 0.75, d + 0.002],
					0.002,
				);
			}
		const [from, to] = all.reach(2);
		const centred = moved(0, 0, -(from + to) / 2);
		const done = heap();
		done.take(all, centred);
		return {
			parts: done.parts(),
			grips: {
				both: alike({
					palm: inOrder(placed, centred)([x, tall * -0.18, -THICK * 0.4]),
					into: [-1, 0, 0],
				}),
			},
		};
	},
});
