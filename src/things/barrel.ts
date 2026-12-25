import { boxed, meshOf, rounds, solid, type Row } from "../algorithms/solid";
import { hoops, hoopStuff, hooped, staved } from "./kit/staves";
import { alike, thing } from "./kit/thing";
import { grains, woods } from "./kit/woods";

/** How thick its boards are, and how far its lid lies below its brim. */
const WALL = 0.016;
const SUNK = 0.014;

export const barrel = thing({
	means:
		"A closed barrel of wooden boards with hoops round it, for sake, wine or water",
	values: {
		high: { means: "how high it is", usual: 0.42, least: 0.25, most: 0.9 },
		wide: {
			means: "how wide it is at its widest",
			usual: 0.36,
			least: 0.2,
			most: 0.65,
		},
		belly: {
			means:
				"how far its middle bulges, as a share of its width: 0 is a straight one for sake, 0.2 a cask for wine",
			usual: 0.06,
			least: 0,
			most: 0.2,
		},
		hoops: {
			means: "what the hoops round it are of",
			usual: "bamboo",
			of: hoops,
		},
		wood: { means: "what wood it is of", usual: "beech", of: woods },
	},
	make({ high, wide, belly, hoops: hoop, wood }) {
		const most = wide / 2;
		/** How far out it is; its widest place is its middle. */
		const far = (up: number) => most * (1 - belly * (2 * (up / high) - 1) ** 2);
		const steps = belly ? 6 : 1;
		const own = solid();
		const [end, inner] = [far(0) - most, far(0) - most - WALL];
		boxed(own, staved(most), [
			...rounds([
				[-most * 0.98, SUNK],
				[inner, SUNK],
				[inner, 0],
				[end - 0.002, 0],
			]),
			...Array.from({ length: steps + 1 }, (_, i): Row => {
				const t = i / steps;
				// (Its boards look out, and up or down by how it bulges; at both ends their edge is taken off.)
				const slope = (4 * belly * most * (2 * t - 1)) / high;
				const up = high * t + (i ? (i < steps ? 0 : -0.002) : 0.002);
				return [far(high * t) - most, up, 1, slope];
			}),
			...rounds([
				[end - 0.002, high],
				[inner, high],
				[inner, high - SUNK],
				[-most * 0.98, high - SUNK],
			]),
		]);
		const round = solid();
		for (const at of [0.07, 0.24, 0.76, 0.93])
			hooped(round, far, high * at, hoop);
		return {
			parts: [
				{ name: "staves", stuff: grains[wood].up, shape: meshOf(own) },
				{ name: "hoops", stuff: hoopStuff[hoop], shape: meshOf(round) },
			],
			grips: {
				both: alike({ palm: [far(high / 2), high / 2, 0], into: [-1, 0, 0] }),
			},
			spots: {
				top: {
					at: [0, high - SUNK, 0],
					wide: (far(high) - WALL) * 1.3,
					deep: (far(high) - WALL) * 1.3,
				},
			},
		};
	},
});
