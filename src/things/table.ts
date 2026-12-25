import {
	block,
	boxed,
	cornered,
	meshOf,
	oval,
	post,
	rounds,
	solid,
} from "../algorithms/solid";
import { thing } from "./kit/thing";
import { grains, woods } from "./kit/woods";

export const table = thing({
	means:
		"A wooden table on four legs: high to sit at on chairs, or low to sit at on the floor",
	values: {
		wide: {
			means: "how long it is from side to side",
			usual: 1.4,
			least: 0.4,
			most: 2.4,
		},
		deep: {
			means: "how long it is from front to back",
			usual: 0.8,
			least: 0.35,
			most: 1.2,
		},
		high: {
			means: "how high: 0.72 for chairs, 0.33 for the floor",
			usual: 0.72,
			least: 0.25,
			most: 1.1,
		},
		leg: {
			means: "how thick its legs are at the top",
			usual: 0.062,
			least: 0.03,
			most: 0.1,
		},
		top: {
			means:
				"what its top is like from above; a round one may be longer one way",
			usual: "square",
			of: ["square", "round"],
		},
		wood: { means: "what wood it is of", usual: "oak", of: woods },
	},
	make({ wide, deep, high, leg, top, wood }) {
		const thick = 0.016 + 0.01 * wide;
		const under = high - thick;
		const round = top === "round";
		const board = solid();
		boxed(
			board,
			round
				? oval(wide, deep, 56)
				: cornered(wide, deep, Math.min(0.024, deep * 0.05)),
			rounds([
				[-0.005, under],
				[0, under, 0.004],
				[0, high, 0.005],
				[-0.02, high],
			]),
		);
		// (Under a round top they stand farther in, by how thick they are.)
		const within = (long: number) =>
			Math.min(long * 0.31, (long / 2 - leg / 2 - 0.01) * 0.66);
		const x = round ? within(wide) : wide / 2 - leg * 1.29;
		const z = round ? within(deep) : deep / 2 - leg * 1.13;
		const low = under - Math.min(0.08, high * 0.17);
		const frame = solid();
		const crossing = solid();
		for (const s of [-1, 1]) {
			block(
				frame,
				[-x, low, s * z - 0.012],
				[x, under, s * z + 0.012],
				0.0015,
				["-x", "+x", "+y"],
			);
			block(
				crossing,
				[s * x - 0.012, low, -z],
				[s * x + 0.012, under, z],
				0.0015,
				["-z", "+z", "+y"],
			);
		}
		const legs = solid();
		for (const sx of [-1, 1])
			for (const sz of [-1, 1])
				post(
					legs,
					[sx * x, 0, sz * z],
					[sx * x, under, sz * z],
					[leg * 0.61, leg],
					{ sides: 16 },
				);
		const share = round ? 0.7 : 1;
		return {
			parts: [
				{ name: "top", stuff: wood, shape: meshOf(board) },
				{ name: "rails", stuff: wood, shape: meshOf(frame) },
				{
					name: "end-rails",
					stuff: grains[wood].in,
					shape: meshOf(crossing),
				},
				{ name: "legs", stuff: grains[wood].up, shape: meshOf(legs) },
			],
			spots: {
				top: { at: [0, high, 0], wide: wide * share, deep: deep * share },
			},
		};
	},
});
