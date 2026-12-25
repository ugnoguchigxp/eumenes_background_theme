import { block, meshOf, post, solid } from "../algorithms/solid";
import { thing } from "./kit/thing";
import { grains } from "./kit/woods";

export const fence = thing({
	means:
		"One length of a fence, from the middle of one post to that of the next: more of them go on side by side",
	values: {
		wide: { means: "how long it is", usual: 2, least: 1, most: 3 },
		high: { means: "how high it is", usual: 0.9, least: 0.45, most: 1.5 },
		kind: {
			means:
				"what it is of: rails of wood, laths side by side, bars of iron, or a balustrade of stone",
			usual: "rails",
			of: ["rails", "laths", "iron", "stone"],
		},
	},
	make({ wide, high, kind }) {
		const half = wide / 2;
		const body = solid();
		const t = kind === "iron" ? 0.045 : kind === "stone" ? 0.2 : 0.1;
		block(body, [-half, 0, -t / 2], [-half + t, high, t / 2], 0.006);
		const from = -half + t;
		const rail = (low: number, up: number, thick: number) =>
			block(
				body,
				[from - 0.005, low, -thick / 2],
				[half, up, thick / 2],
				0.004,
			);
		if (kind === "rails")
			for (const up of [0.4, 0.82])
				rail(up * high - 0.045, up * high + 0.045, 0.04);
		else if (kind === "laths") {
			for (const up of [0.25, 0.78])
				rail(up * high - 0.035, up * high + 0.035, 0.03);
			const many = Math.floor((wide - t) / 0.13);
			for (let k = 0; k < many; k++) {
				const x = from + ((k + 0.5) / many) * (wide - t);
				block(
					body,
					[x - 0.04, 0.05, 0.014],
					[x + 0.04, high - 0.03, 0.034],
					0.003,
				);
			}
		} else if (kind === "iron") {
			rail(high * 0.1, high * 0.1 + 0.03, 0.03);
			rail(high - 0.09, high - 0.06, 0.03);
			const many = Math.floor((wide - t) / 0.12);
			for (let k = 0; k < many; k++) {
				const x = from + ((k + 0.5) / many) * (wide - t);
				post(body, [x, 0.05, 0], [x, high - 0.02, 0], [0.018, 0.014], {
					sides: 6,
					bevel: 0.004,
				});
			}
		} else {
			rail(0, high * 0.16, 0.2);
			rail(high * 0.84, high - 0.01, 0.24);
			const many = Math.max(2, Math.floor((wide - t) / 0.28));
			for (let k = 0; k < many; k++) {
				const x = from + ((k + 0.5) / many) * (wide - t);
				const middle = high * 0.44;
				post(body, [x, high * 0.15, 0], [x, middle, 0], [0.085, 0.15], {
					sides: 10,
					bevel: 0,
				});
				post(body, [x, middle, 0], [x, high * 0.85, 0], [0.15, 0.07], {
					sides: 10,
					bevel: 0,
				});
			}
		}
		return {
			parts: [
				{
					name: "fence",
					stuff:
						kind === "iron"
							? "iron"
							: kind === "stone"
								? "granite"
								: grains.oak.up,
					shape: meshOf(body),
				},
			],
		};
	},
});
