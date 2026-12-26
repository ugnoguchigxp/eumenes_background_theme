import { line, meshOf, solid, swept, type V } from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { partsOf } from "./kit/soft";
import { thing } from "./kit/thing";

/** Where it is held, from its broad end: the rest of it is before the hand. */
const HELD = 0.035;

export const carrot = thing({
	means:
		"A carrot, as it is pulled out of the ground: its root, and its green tops if they are left on it",
	values: {
		long: {
			means: "how long the root is",
			usual: 0.2,
			least: 0.12,
			most: 0.3,
		},
		thick: {
			means: "how thick its broad end is",
			usual: 0.038,
			least: 0.025,
			most: 0.055,
		},
		tops: {
			means: "how long the green is that is left on it; 0 for none",
			usual: 0.13,
			least: 0,
			most: 0.3,
		},
	},
	make({ long, thick, tops }, chance) {
		const [root, stalks, leaves] = [solid(), solid(), solid()];
		const [bend, turn] = [0.02 * long * (chance() - 0.5) * 2, chance() * 6];
		const r = thick / 2;
		/** Its middle line: it lies on the ground, thin end to the left. */
		const wide = (t: number) =>
			thick *
			mix(0.12, 1, gently(t / 0.95) * 0.35 + 0.65 * t ** 0.7) *
			(1 - 0.42 * gently((t - 0.9) / 0.1)) *
			(1 + 0.025 * Math.sin(t * 46 + turn));
		const on = (t: number): V => [
			(t - 0.5) * long,
			mix(wide(t) / 2, r, 0.35),
			bend * Math.sin(t * Math.PI),
		];
		swept(root, on, [wide, wide], { rows: 13, sides: 10, even: 0.7 });
		if (tops > 0.01) {
			const many = 5;
			for (let k = 0; k < many; k++) {
				const aside = ((k + 0.5) / many - 0.5) * 2;
				const l = tops * mix(0.75, 1, chance());
				const [from, end]: V[] = [
					[long / 2 - 0.004, r * 0.95, aside * thick * 0.14],
					[
						long / 2 + l,
						Math.max(0.006, r * (0.9 + 0.5 * Math.sin(k * 2.1 + turn))),
						aside * l * 0.36,
					],
				] as const as [V, V];
				const middle: V = [
					mix(from![0], end![0], 0.5),
					mix(from![1], end![1], 0.5) + l * 0.05,
					mix(from![2], end![2], 0.42),
				];
				swept(stalks, line([from!, middle, end!]), [0.0042, 0.0042], {
					rows: 4,
					sides: 4,
				});
				// (Its leaves are so fine that one sees them as tufts.)
				swept(
					leaves,
					line([middle, end!, [end![0] + l * 0.16, end![1], end![2] * 1.1]]),
					[
						(t) => 0.004 + 0.034 * Math.sin(Math.PI * Math.min(1, 0.1 + t)) ** 0.8,
						(t) => 0.003 + 0.011 * Math.sin(Math.PI * Math.min(1, 0.1 + t)),
					],
					{ rows: 5, sides: 6, even: 1 },
				);
			}
		}
		const held = long / 2 - Math.min(HELD, long * 0.25);
		return {
			parts: partsOf([
				["root", "carrot", root],
				["stalks", "leaf-young", stalks],
				["leaves", "leaf", leaves],
			]),
			grips: {
				one: {
					palm: [held, thick * 0.95, 0],
					into: [0, -1, 0],
					along: [-1, 0, 0],
					about: thick,
				},
			},
			uses: { show: { at: [-long * 0.42, r * 0.6, 0] } },
		};
	},
});
