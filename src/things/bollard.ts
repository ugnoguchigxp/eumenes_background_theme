import { meshOf, rounds, solid, spun } from "../algorithms/solid";
import { thing } from "./kit/thing";
import { grains } from "./kit/woods";

export const bollard = thing({
	means: "A post that keeps carts out, or that a boat is made fast to",
	values: {
		high: { means: "how high it is", usual: 0.8, least: 0.4, most: 1.1 },
		wide: { means: "how thick it is", usual: 0.18, least: 0.1, most: 0.4 },
		kind: {
			means: "of iron with a ring round its head, of stone, or of wood",
			usual: "iron",
			of: ["iron", "stone", "wood"],
		},
	},
	make({ high, wide, kind }) {
		const half = wide / 2;
		const body = solid();
		spun(
			body,
			rounds(
				kind === "iron"
					? [
							[0, 0],
							[half, 0],
							[half, high * 0.06, 0.006],
							[half * 0.72, high * 0.1],
							[half * 0.62, high * 0.72],
							[half, high * 0.76, 0.008],
							[half, high * 0.82, 0.008],
							[half * 0.62, high * 0.85],
							[half * 0.78, high * 0.94, half * 0.3],
							[half * 0.3, high],
							[0, high],
						]
					: [
							[0, 0],
							[half, 0],
							[
								half * (kind === "stone" ? 0.86 : 0.96),
								high * 0.92,
								half * 0.5,
							],
							[half * 0.4, high],
							[0, high],
						],
			),
			18,
		);
		return {
			parts: [
				{
					name: "post",
					stuff:
						kind === "stone"
							? "granite"
							: kind === "wood"
								? grains.oak.up
								: "iron",
					shape: meshOf(body),
				},
			],
		};
	},
});
