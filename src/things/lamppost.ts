import {
	block,
	boxed,
	cornered,
	meshOf,
	post,
	rounds,
	type Solid,
	solid,
	spun,
	type V,
} from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";

/** How far a lamp of iron reaches down from its top: its roof, its panes and what they stand on. */
const HEAD = 0.66;

/** An iron foot and the shaft over it, up to `top`. */
function shaft(out: Solid, top: number, thick: number) {
	const t = thick / 2;
	spun(
		out,
		rounds([
			[0, 0],
			[t * 3.6, 0],
			[t * 3.6, 0.08, 0.01],
			[t * 2.5, 0.13],
			[t * 2.1, 0.42, 0.02],
			[t * 1.5, 0.5],
			[t * 1.2, 0.56, 0.02],
			[t * 0.8, top - 0.12],
			[t * 1.5, top - 0.09, 0.01],
			[t * 1.5, top - 0.05, 0.01],
			[t * 0.7, top],
			[0, top],
		]),
		14,
	);
}
/** Six panes of glass under a roof of iron, narrower at the foot. */
function lantern(iron: Solid, glow: Solid, low: number, high: number) {
	spun(
		glow,
		rounds([
			[0, low + 0.03],
			[0.095, low + 0.03],
			[0.145, low + 0.4],
			[0, low + 0.4],
		]),
		6,
	);
	spun(
		iron,
		rounds([
			[0, low - 0.02],
			[0.12, low],
			[0.12, low + 0.03],
			[0, low + 0.031],
		]),
		12,
	);
	spun(
		iron,
		rounds([
			[0, low + 0.39],
			[0.185, low + 0.39],
			[0.175, low + 0.43],
			[0.07, low + 0.57],
			[0.028, low + 0.59],
			[0.028, high - 0.02],
			[0, high],
		]),
		6,
	);
	for (let k = 0; k < 6; k++) {
		const turn = (k / 6) * 2 * Math.PI;
		const at = (far: number, up: number): V => [
			far * Math.cos(turn),
			up,
			far * Math.sin(turn),
		];
		post(iron, at(0.098, low + 0.02), at(0.148, low + 0.4), [0.017, 0.017], {
			sides: 4,
			bevel: 0,
		});
	}
}

export const lamppost = thing({
	means:
		"A lamp that lights a street or a square: on a post of iron, on a pole, as a lantern of stone, or a torch",
	values: {
		high: { means: "how high all of it is", usual: 3.5, least: 1.2, most: 5 },
		kind: {
			means:
				"what kind it is: a gas lamp or globes on iron, a plain modern one, a stone lantern as in a garden, or a torch on a stake",
			usual: "gas",
			of: ["gas", "globe", "modern", "stone", "torch"],
		},
	},
	make({ high, kind }) {
		const [body, glow] = [solid(), solid()];
		const thick = 0.06 + 0.012 * high;
		const parts: Part[] = [];
		if (kind === "gas") {
			const low = high - HEAD;
			shaft(body, low, thick);
			lantern(body, glow, low, high);
			if (high > 2)
				post(
					body,
					[-0.26, low - 0.28, 0],
					[0.26, low - 0.28, 0],
					[0.026, 0.026],
					{ sides: 8 },
				);
		} else if (kind === "globe") {
			const low = high - 0.42;
			shaft(body, low, thick);
			const round = 0.19;
			const middle = high - round;
			spun(
				glow,
				Array.from({ length: 11 }, (_, k) => {
					const turn = (k / 10 - 0.5) * Math.PI;
					return [
						Math.max(0, round * Math.cos(turn)),
						middle + round * Math.sin(turn),
						Math.cos(turn),
						Math.sin(turn),
					] as const;
				}),
				18,
			);
		} else if (kind === "modern") {
			post(body, [0, 0, 0], [0, high - 0.05, 0], [0.13, 0.08], { sides: 16 });
			spun(
				body,
				rounds([
					[0, high - 0.07],
					[0.27, high - 0.05],
					[0.28, high - 0.02, 0.01],
					[0.24, high],
					[0, high],
				]),
				24,
			);
			spun(
				glow,
				rounds([
					[0.04, high - 0.09],
					[0.22, high - 0.09, 0.01],
					[0.235, high - 0.052],
				]),
				24,
			);
		} else if (kind === "stone") {
			// Foot, shaft, the house of the light with its four windows, and the roof over it.
			const u = high / 1.8;
			boxed(
				body,
				cornered(0.56 * u, 0.56 * u, 0.02),
				rounds([
					[0, 0],
					[0, 0.12 * u, 0.02],
					[-0.13 * u, 0.2 * u],
				]),
			);
			spun(
				body,
				rounds([
					[0, 0.18 * u],
					[0.13 * u, 0.18 * u],
					[0.115 * u, 0.5 * u],
					[0.115 * u, 0.84 * u],
					[0, 0.84 * u],
				]),
				18,
			);
			boxed(
				body,
				cornered(0.5 * u, 0.5 * u, 0.02),
				rounds([
					[-0.12 * u, 0.82 * u],
					[0, 0.93 * u],
					[0, 1 * u, 0.01],
					[-0.05 * u, 1.02 * u],
				]),
			);
			for (const x of [-1, 1])
				for (const z of [-1, 1])
					block(
						body,
						[x * 0.17 * u, 1.01 * u, z * 0.17 * u],
						[x * 0.1 * u, 1.35 * u, z * 0.1 * u],
						0.004,
					);
			block(
				glow,
				[-0.13 * u, 1.05 * u, -0.13 * u],
				[0.13 * u, 1.31 * u, 0.13 * u],
				0.002,
			);
			boxed(
				body,
				cornered(0.72 * u, 0.72 * u, 0.03),
				rounds([
					[-0.18 * u, 1.33 * u],
					[0, 1.36 * u],
					[0, 1.42 * u, 0.02],
					[-0.27 * u, 1.62 * u],
					[-0.3 * u, 1.63 * u],
				]),
			);
			spun(
				body,
				rounds([
					[0, 1.62 * u],
					[0.05 * u, 1.63 * u],
					[0.085 * u, 1.7 * u, 0.03],
					[0.03 * u, 1.77 * u],
					[0, high],
				]),
				14,
			);
		} else {
			const cup = high - 0.42;
			post(body, [0, 0, 0], [0, cup, 0], [0.075, 0.055], { sides: 8 });
			spun(
				body,
				rounds([
					[0, cup - 0.02],
					[0.05, cup],
					[0.13, cup + 0.16],
					[0.115, cup + 0.16],
					[0, cup + 0.08],
				]),
				12,
			);
			spun(
				glow,
				rounds([
					[0, cup + 0.1],
					[0.1, cup + 0.15],
					[0.095, cup + 0.22, 0.03],
					[0.045, cup + 0.32, 0.03],
					[0, high],
				]),
				10,
			);
		}
		parts.push(
			{
				name: "post",
				stuff:
					kind === "stone" ? "granite" : kind === "torch" ? "bark" : "iron",
				shape: meshOf(body),
			},
			{ name: "light", stuff: "glow", shape: meshOf(glow) },
		);
		return { parts };
	},
});
