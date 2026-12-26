import {
	block,
	boxed,
	cornered,
	plate,
	post,
	raised,
	rounds,
	spun,
} from "../algorithms/solid";
import { clamp } from "../algorithms/vector";
import type { StuffName } from "../parts/household/kinds";
import { vents } from "./kit/fans";
import { heap, patch, ringOf, roundOf, sheet, toUp } from "./kit/heap";
import { pictured, shows } from "./kit/pictures";
import { bend, cutsOf, screenOf, slab } from "./kit/screens";
import { shineOf, shines, shone } from "./kit/shine";
import { inOrder, leant, moved, type To } from "./kit/soft";
import { alike, thing } from "./kit/thing";

const ratios = {
	"4:3": [4, 3],
	"5:4": [5, 4],
	"16:10": [16, 10],
	"16:9": [16, 9],
	"21:9": [21, 9],
	"32:9": [32, 9],
} as const;
type Ratio = keyof typeof ratios;
/** What is usual for each kind, and how large a tube is made at the most, in inches. */
const kinds = {
	tube: { ratio: "4:3", stuff: "beige-plastic", stands: "foot" },
	early: { ratio: "5:4", stuff: "grey-body", stands: "foot" },
	slim: { ratio: "16:9", stuff: "dark-plastic", stands: "foot" },
} as const;
const LARGEST = 24;
/** Metres from one thing in a picture to the next. */
const LIFT = 0.00022;

export const monitor = thing({
	means:
		"A computer's monitor, to stand on a desk: an old one with a tube, one of the first flat ones with a broad frame, or a slim one, flat or bent about whoever sits before it, up to twice as broad as others",
	values: {
		kind: {
			means:
				"how it is built: with a deep tube of glass, flat but thick with a broad frame as around the year 2000, or slim",
			usual: "slim",
			of: ["tube", "early", "slim"],
		},
		inches: {
			means:
				"how large its screen is from corner to corner, in inches; a tube has 24 at the most",
			usual: 27,
			least: 9,
			most: 57,
		},
		ratio: {
			means:
				"how wide its screen is to how high; a tube is never broader than 16:9",
			usual: "natural",
			of: ["natural", ...(Object.keys(ratios) as Ratio[])],
		},
		turned: {
			means: "whether it stands on its short side, if it is no tube",
			usual: "level",
			of: ["level", "upright"],
		},
		curve: {
			means:
				"how much a slim one is bent, as 1 over the metres to the middle of that bend: 0 is flat, 0.55 is called 1800R and 1 is 1000R",
			usual: 0,
			least: 0,
			most: 1.25,
		},
		stands: {
			means:
				"what it stands on: a foot with a neck, a fork of two long legs, an arm on a pole, or nothing, to be put up somewhere; a tube has a round foot of its own, or nothing",
			usual: "foot",
			of: ["foot", "fork", "arm", "none"],
		},
		up: {
			means: "how high its lower edge is over the desk, if there is a neck",
			usual: 0.12,
			least: 0.05,
			most: 0.3,
		},
		tilt: {
			means:
				"how many degrees it leans back, if it stands on something; a tube 8 at the most",
			usual: 4,
			least: -5,
			most: 20,
		},
		shows: {
			means:
				"what is on its screen: nothing, lines of text, a desk with windows, a program being written, charts, a landscape, a game or a table of times",
			usual: "desk",
			of: shows,
		},
		lights: {
			means:
				"the light behind it and under it, as those who play have it; a tube has none",
			usual: "none",
			of: shines,
		},
		stuff: {
			means: "what it is of outside: as is usual for its kind, if natural",
			usual: "natural",
			of: [
				"natural",
				"beige-plastic",
				"white-plastic",
				"grey-body",
				"dark-plastic",
				"black-steel",
				"alu",
			],
		},
	},
	make(asked, chance) {
		const { kind, shows, lights } = asked;
		const isTube = kind === "tube";
		const own = kinds[kind];
		const stuff: StuffName =
			asked.stuff === "natural" ? own.stuff : asked.stuff;
		const wanted: Ratio = asked.ratio === "natural" ? own.ratio : asked.ratio;
		const ratio: Ratio =
			isTube && ratios[wanted][0] / ratios[wanted][1] > 1.8 ? "16:9" : wanted;
		const [wide, high] = screenOf(
			isTube ? Math.min(asked.inches, LARGEST) : asked.inches,
			ratios[ratio],
			!isTube && asked.turned === "upright",
		);
		const curve = kind === "slim" ? asked.curve : 0;
		const dark = stuff === "dark-plastic" || stuff === "black-steel";
		/** What is pressed on it, and what it is plugged into. */
		const other: StuffName =
			stuff === "beige-plastic" ? "beige-deep" : dark ? "graphite" : "foot";
		const lit = shineOf(lights);

		// Its head, about the middle of its glass.
		const head = heap();
		let [edge, chin, back] = [0, 0, 0];
		const led = (x: number, y: number, far: number) =>
			patch(
				head.of(shows === "nothing" ? "lit-amber" : "lit-green", "led"),
				[x - 0.003, y - 0.0015],
				[x + 0.003, y + 0.0015],
				far,
			);
		if (isTube) {
			[edge, chin] = [0.028 + 0.05 * high, 0.045 + 0.08 * high];
			tube();
		} else {
			const early = kind === "early";
			edge = early ? 0.018 : 0.007;
			chin = early ? 0.032 : 0.016;
			const held = slab(head, [wide, high], {
				stuff,
				edge,
				chin,
				thick: early ? 0.03 : 0.009,
				bulge: early ? 0.034 : 0.026,
				lip: early ? 0.003 : 0.0012,
			});
			back = held.back;
			const { end } = held;
			const y = -high / 2 - chin / 2;
			const far = early ? 0.003 : 0.0012;
			if (early)
				for (let i = 0; i < 4; i++) {
					const x = wide / 2 - 0.014 - 0.017 * i;
					block(
						head.of(other),
						[x - 0.006, y - 0.003, far - 0.001],
						[x + 0.006, y + 0.003, far + 0.0014],
						0.0006,
						["-z"],
					);
				}
			led(wide / 2 - (early ? 0.09 : 0.012), y, far + 0.0004);
			// A mark in the middle under the screen, and what is plugged in behind.
			patch(
				head.of(dark ? "steel" : "graphite"),
				[-0.014, y - 0.002],
				[0.014, y + 0.002],
				far + 0.0003,
			);
			const small = Math.min(1, end.wide / 0.068);
			const low = end.middle - end.high * 0.8;
			for (let i = 0; i < 5; i++)
				patch(
					head.of("well"),
					[(-0.061 + i * 0.026) * small, low],
					[(-0.043 + i * 0.026) * small, low + Math.min(0.008, end.high * 0.3)],
					-back - 0.0004,
					-1,
				);
			if (lights !== "none") {
				const far = 0.96 * Math.min(0.088, end.high, end.wide);
				const at = end.middle;
				sheet(
					head.of(lit, "ring"),
					[ringOf([0, at], far, 28), ringOf([0, at], far * 0.86, 28)],
					-back - 0.0006,
					-1,
				);
				const low = -high / 2 - chin;
				block(
					head.of(lit, "glow"),
					[-wide * 0.22, low - 0.0022, -0.0075],
					[wide * 0.22, low + 0.0005, -0.0015],
					0,
				);
			}
		}

		function tube() {
			const [x, top, foot] = [
				wide / 2 + edge,
				high / 2 + edge,
				-high / 2 - chin,
			];
			const middle = (top + foot) / 2;
			const [w, h] = [2 * x, top - foot];
			const round = 0.05 * high;
			const face = 0.016;
			const front = 0.05 + 0.1 * high;
			const long = 0.92 * Math.hypot(wide, high) + 0.03;
			const out = head.of(stuff);
			raised(
				out,
				[
					roundOf([0, middle], [w, h], 0.014, 3),
					roundOf([0, 0], [wide + 0.02, high + 0.02], round + 0.01, 3),
				],
				[0, face],
				{ bevel: 0.004, flush: true },
			);
			// From the frame down to the glass.
			const inner = cornered(wide + 0.02, high + 0.02, round + 0.01, 3);
			head.moved(
				() =>
					boxed(
						head.of(other),
						inner,
						[
							[0, face - 0.0045, -0.8, 0.6],
							[-0.012, -0.004, -0.8, 0.6],
						],
						{ open: "both" },
					),
				([a, b, c]) => [a, -c, b],
			);
			// The front half of its case is a box, and from there on it is ever slimmer.
			const slim = Math.min(w, h) * 0.17;
			head.moved(
				() =>
					boxed(
						out,
						cornered(w - 0.0006, h - 0.0006, 0.014, 3),
						rounds(
							[
								[0, -0.0005],
								[0, front, 0.02],
								[-slim * 0.6, front + (long - front) * 0.55, 0.03],
								[-slim, long, 0.012],
								[-slim * 1.3, long],
							],
							2,
						),
						{ open: "below" },
					),
				toUp([0, middle, 0]),
			);
			back = long;
			// Holes for its warm air: on its upper side, where that slopes, and behind.
			const slope = Math.atan2(slim * 0.6, (long - front) * 0.55);
			const start = front + 0.02;
			head.moved(
				() =>
					vents(head, [0, 0], [w * 0.5, (long - front) * 0.36], 0.0006, {
						each: 0.012,
					}),
				([a, b, c]) => {
					const along = b + (long - front) * 0.18;
					return [
						a,
						top - 0.003 + 0.0012 + c - Math.sin(slope) * (along + 0.02),
						-start - Math.cos(slope) * along,
					];
				},
			);
			vents(head, [0, middle + h * 0.1], [w * 0.4, h * 0.16], -long - 0.0004, {
				look: -1,
			});
			for (const x of [-0.05, 0.03])
				patch(
					head.of("well"),
					[x, middle - h * 0.14],
					[x + 0.028, middle - h * 0.14 + 0.02],
					-long - 0.0005,
					-1,
				);
			// What it is switched on and set with.
			const y = -high / 2 - 0.012 - (chin - 0.012) / 2;
			const button = Math.min(0.011, chin * 0.2);
			post(
				head.of(other),
				[wide / 2 - 0.012, y, face - 0.001],
				[wide / 2 - 0.012, y, face + 0.004],
				[button * 2, button * 1.8],
				{ sides: 16, bevel: 0.0008 },
			);
			for (let i = 0; i < 4; i++)
				block(
					head.of(other),
					[wide / 2 - 0.05 - 0.016 * i, y - 0.004, face - 0.001],
					[wide / 2 - 0.038 - 0.016 * i, y + 0.004, face + 0.002],
					0.0008,
					["-z"],
				);
			led(wide / 2 - 0.03, y + 0.001, face + 0.0004);
			patch(
				head.of("steel"),
				[-wide / 2, y - 0.004],
				[-wide / 2 + 0.034, y + 0.004],
				face + 0.0004,
			);
		}

		const picture = heap();
		if (isTube)
			// (It goes on behind the frame.)
			sheet(
				picture.of(shows === "nothing" ? "tube-glass" : "black-glass"),
				[roundOf([0, 0], [wide + 0.009, high + 0.009], 0.05 * high, 3)],
				0,
			);
		pictured(picture, shows, [wide, high], chance, {
			lift: LIFT * (isTube ? 1.6 : Math.max(1, wide / 0.6)),
			old: kind !== "slim",
			...(isTube && { round: 0.05 * high }),
		});
		if (isTube) {
			// (A tube's glass stands out in the middle.)
			const half = Math.hypot(wide, high) / 2;
			const much = clamp(0.09 * half, 0.01, 0.018);
			picture.cut([1, 0, 0], cutsOf(wide, 5));
			picture.cut([0, 1, 0], cutsOf(high, 4));
			head.take(picture, ([x, y, z]) => [
				x,
				y,
				z - 0.003 + much * (1 - (x * x + y * y) / (half * half)),
			]);
		} else head.take(picture, (at) => at);
		const bends = bend(head, wide + 2 * edge, curve, 0.002);

		// Leant back, and as high over the desk as is asked.
		const stands =
			asked.stands === "none" ? "none" : isTube ? "swivel" : asked.stands;
		const most = isTube ? 8 : 20;
		const tilt =
			stands === "none" ? 0 : Math.min(asked.tilt, most) * (Math.PI / 180);
		const leans = leant(tilt, [0, 0, 0]);
		const all = heap();
		const lean = heap();
		lean.take(head, leans);
		const up = stands === "none" ? 0 : isTube ? 0.045 : asked.up;
		const lifted = up - lean.reach(1)[0];
		/** From a place on the head as it was made to where that is over the desk. */
		const placed = inOrder(bends, leans, moved(0, lifted, 0));
		all.take(lean, moved(0, lifted, 0));
		const middle = (edge - chin) / 2;
		const [, held, behind] = placed([0, middle, -back]);
		const foot = all.of(stuff, "stand");
		const size = clamp(0.36 * wide, 0.16, 0.44);
		if (stands === "swivel") {
			const r = clamp(0.36 * wide, 0.07, 0.15);
			const at = placed([0, 0, 0])[2] - 0.05 - 0.1 * high;
			const top = up + 0.012 + Math.sin(Math.max(0, tilt)) * 0.12;
			all.moved(
				() =>
					spun(
						foot,
						rounds(
							[
								[0, 0],
								[r * 1.1, 0],
								[r * 1.1, 0.01, 0.004],
								[r * 0.62, 0.024],
								[r * 0.62, top],
							],
							2,
						),
						24,
					),
				moved(0, 0, at),
			);
		}
		if (stands === "foot" || stands === "fork") {
			const neck = behind - 0.024;
			const broad = clamp(0.09 * wide, 0.04, 0.07);
			const top = held + Math.min(0.035, high * 0.12);
			block(
				foot,
				[-broad / 2, 0.006, neck - 0.011],
				[broad / 2, top, neck + 0.011],
				0.003,
			);
			// What holds it, and where it turns.
			block(
				all.of("graphite"),
				[-broad * 0.4, held - 0.022, neck + 0.01],
				[broad * 0.4, held + 0.022, behind + 0.01],
				0.002,
			);
			if (stands === "foot") {
				const deep = clamp(0.62 * size, 0.13, 0.28);
				all.moved(
					() =>
						boxed(
							foot,
							cornered(size, deep, 0.02, 3),
							rounds([
								[-0.002, 0],
								[0, 0.002],
								[0, 0.008, 0.003],
								[-0.006, 0.011],
							]),
						),
					moved(0, 0, neck + deep * 0.32),
				);
			} else
				for (const s of [-1, 1]) {
					const [far, ahead] = [size * 0.72, clamp(0.55 * size, 0.1, 0.2)];
					plate(
						foot,
						[
							[0, neck - 0.022],
							[s * 0.034, neck - 0.016],
							[s * far, neck + ahead],
							[s * (far - 0.022), neck + ahead + 0.012],
							[0, neck + 0.03],
						],
						"y",
						[0, 0.012],
					);
					plate(
						foot,
						[
							[0, neck + 0.01],
							[s * 0.03, neck],
							[s * far * 0.42, neck - ahead * 0.55],
							[s * (far * 0.42 - 0.02), neck - ahead * 0.62],
							[0, neck - 0.026],
						],
						"y",
						[0, 0.011],
					);
				}
		}
		if (stands === "arm") {
			const pole = behind - clamp(0.3 * wide, 0.16, 0.26);
			const aside = clamp(0.22 * wide, 0.1, 0.2);
			const elbow = [aside, (pole + behind) / 2] as const;
			block(foot, [-0.045, 0, pole - 0.05], [0.045, 0.014, pole + 0.05], 0.003);
			post(foot, [0, 0.01, pole], [0, held + 0.03, pole], [0.034, 0.034], {
				sides: 18,
			});
			post(
				foot,
				[0, held - 0.024, pole],
				[elbow[0], held - 0.024, elbow[1]],
				[0.034, 0.028],
				{ sides: 14 },
			);
			post(
				foot,
				[elbow[0], held - 0.045, elbow[1]],
				[elbow[0], held + 0.03, elbow[1]],
				[0.036, 0.036],
				{ sides: 18 },
			);
			post(
				foot,
				[elbow[0], held + 0.008, elbow[1]],
				[0, held + 0.008, behind - 0.03],
				[0.028, 0.026],
				{ sides: 14 },
			);
			block(
				foot,
				[-0.045, held - 0.045, behind - 0.032],
				[0.045, held + 0.045, behind + 0.012],
				0.003,
			);
		}
		if (lights !== "none" && !isTube) {
			shone(all, "glow", lights, [-wide * 0.25, 0], [wide * 0.25, 0]);
			shone(all, "ring", lights, [-0.09, held], [0.09, held]);
		}
		// Its middle is that of all it takes up.
		const [from, to] = all.reach(2);
		const off = -(from + to) / 2;
		const done = heap();
		done.take(all, moved(0, 0, off));
		const grip: To = inOrder(placed, moved(0, 0, off));
		const side = grip([wide / 2 + edge, -high * 0.2, isTube ? 0 : -0.004]);
		return {
			parts: done.parts(),
			grips: { both: alike({ palm: side, into: [-1, 0, 0] }) },
		};
	},
});
