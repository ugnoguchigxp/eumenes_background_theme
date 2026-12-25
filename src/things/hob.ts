import {
	bent,
	block,
	boxed,
	cornered,
	meshOf,
	post,
	rounds,
	solid,
	spun,
} from "../algorithms/solid";
import { thing } from "./kit/thing";

/** How high the bars are that a pot stands on, and how far out they go from the middle of the ring. */
const BARS = 0.022;
const OUT = 0.115;
/** How many flames there are to a ring, and how far from its middle. */
const FLAMES = 18;
const RING = 0.052;

export const hob = thing({
	means:
		"A gas hob for the top of a counter, to cook on: a ring under bars that a pot or a kettle stands on, and a knob before it",
	values: {
		wide: {
			means: "how wide: from half a metre on there are two rings",
			usual: 0.56,
			least: 0.3,
			most: 0.75,
		},
		deep: {
			means: "how deep from its front to its back",
			usual: 0.42,
			least: 0.34,
			most: 0.52,
		},
		high: {
			means: "how high to the top of its bars",
			usual: 0.07,
			least: 0.05,
			most: 0.12,
		},
		stuff: {
			means: "what its top is of",
			usual: "steel",
			of: ["steel", "enamel", "black-steel"],
		},
	},
	make({ wide, deep, high, stuff }) {
		const top = high - BARS;
		const [plate, iron, caps, knobs, flames] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		boxed(
			plate,
			cornered(wide, deep, 0.02),
			rounds([
				[-0.006, 0],
				[0, 0.004, 0.002],
				[0, top, 0.006],
				[-0.02, top],
			]),
		);
		const back = -deep / 2 + OUT + 0.03;
		const before = deep / 2 - 0.045;
		// The first one is the one that is lit.
		const rings = wide >= 0.5 ? [-wide / 4, wide / 4] : [0];
		for (const x of rings) {
			for (const [a, b] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			] as const) {
				const [px, pz] = [x + a * OUT, back + b * OUT];
				const [qx, qz] = [x + a * 0.032, back + b * 0.032];
				const thin = 0.004;
				block(
					iron,
					[
						Math.min(px, qx) - (a ? 0 : thin),
						high - 0.009,
						Math.min(pz, qz) - (b ? 0 : thin),
					],
					[
						Math.max(px, qx) + (a ? 0 : thin),
						high,
						Math.max(pz, qz) + (b ? 0 : thin),
					],
					0.0015,
				);
				post(
					iron,
					[px - a * 0.005, top - 0.002, pz - b * 0.005],
					[px - a * 0.005, high - 0.002, pz - b * 0.005],
					[0.01, 0.01],
					{ sides: 8 },
				);
			}
			const first = caps.position.length / 3;
			spun(
				caps,
				rounds([
					[0, top - 0.002],
					[0.05, top - 0.002],
					[0.046, top + 0.01, 0.003],
					[0, top + 0.011],
				]),
				24,
			);
			bent(caps, ([a, up, b]) => [a + x, up, b + back], first);
			if (x === rings[0]) continue;
			post(
				knobs,
				[x, top - 0.002, before],
				[x, top + 0.016, before],
				[0.036, 0.036],
				{
					bevel: 0.003,
					sides: 20,
				},
			);
		}
		const x = rings[0]!;
		const knob = solid();
		post(
			knob,
			[x, top - 0.002, before],
			[x, top + 0.016, before],
			[0.036, 0.036],
			{
				bevel: 0.003,
				sides: 20,
			},
		);
		// Its ridge says how far it is turned.
		block(
			knob,
			[x - 0.004, top + 0.015, before - 0.016],
			[x + 0.004, high, before + 0.016],
			0.002,
		);
		for (let i = 0; i < FLAMES; i++) {
			const turn = (i / FLAMES) * Math.PI * 2;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const long = i % 2 ? 0.013 : 0.016;
			post(
				flames,
				[x + c * RING, top + 0.005, back + s * RING],
				[x + c * (RING + long), top + 0.004 + long, back + s * (RING + long)],
				[0.011, 0.003],
				{ sides: 6 },
			);
		}
		const black = "black-steel";
		return {
			parts: [
				{ name: "top", stuff, shape: meshOf(plate) },
				{ name: "bars", stuff: "iron", shape: meshOf(iron) },
				{ name: "caps", stuff: black, shape: meshOf(caps) },
				{ name: "knob", stuff: black, shape: meshOf(knob), on: "knob" },
				...(knobs.index.length
					? [
							{
								name: "other-knob",
								stuff: black,
								shape: meshOf(knobs),
							} as const,
						]
					: []),
			],
			joints: [
				{
					name: "knob",
					at: [x, top, before],
					turns: { about: [0, 1, 0], most: 1.4 },
				},
			],
			works: {
				palm: [x, high, before],
				into: [0, -0.96, 0.28],
				along: [0, -0.28, -0.96],
				tips: true,
			},
			seconds: [
				{
					name: "flames",
					stuff: "flame",
					shape: meshOf(flames),
					from: [x, top, back],
				},
			],
		};
	},
});
