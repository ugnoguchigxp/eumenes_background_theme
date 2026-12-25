import {
	bent,
	boxed,
	cornered,
	meshOf,
	oval,
	post,
	rounds,
	solid,
	type V,
} from "../algorithms/solid";
import { alike, thing } from "./kit/thing";
import { grains, woods } from "./kit/woods";

/** How far its seat is hollowed out. */
const DISH = 0.006;

export const stool = thing({
	means:
		"A wooden stool to sit on, without a back; a high one is for a counter",
	values: {
		high: {
			means:
				"how high: a quarter of the height of whoever sits on it, and 0.65 or more at a counter",
			usual: 0.43,
			least: 0.2,
			most: 0.8,
		},
		wide: {
			means: "how wide its seat is",
			usual: 0.34,
			least: 0.24,
			most: 0.45,
		},
		seat: {
			means: "what its seat is like from above",
			usual: "round",
			of: ["round", "square"],
		},
		legs: {
			means: "how many legs it has",
			usual: "four",
			of: ["three", "four"],
		},
		splay: {
			means:
				"how far its legs stand out at the floor, as a share of its height; 0 is upright",
			usual: 0.1,
			least: 0,
			most: 0.2,
		},
		wood: { means: "what wood it is of", usual: "beech", of: woods },
	},
	make({ high, wide, seat, legs, splay, wood }) {
		const thick = 0.02 + 0.03 * wide;
		const under = high - thick;
		const half = wide / 2;
		const board = solid();
		boxed(
			board,
			seat === "round"
				? oval(wide, wide)
				: cornered(wide, wide, wide * 0.12, 5),
			rounds([
				[-0.012, under],
				[0, under, 0.008],
				[0, high, 0.009],
				[-0.05, high, 0.04],
				[-half * 0.55, high - DISH, 0.05],
				[-half * 0.75, high - DISH],
			]),
		);
		const count = legs === "three" ? 3 : 4;
		const across = 0.026 + 0.02 * wide;
		// (A square seat has room for them farther out.)
		const far = half * (seat === "square" && count === 4 ? 0.98 : 0.7);
		/** One of three is at the back; four are at the corners. */
		const turns = Array.from(
			{ length: count },
			(_, k) => (count === 3 ? k / 3 - 0.25 : (k + 0.5) / 4) * Math.PI * 2,
		);
		/** Where the middle of a leg is at a height. */
		const at = (turn: number, up: number): V => {
			const out = far + splay * (under - up);
			return [Math.cos(turn) * out, up, Math.sin(turn) * out];
		};
		const standing = solid();
		for (const turn of turns) {
			const first = standing.position.length / 3;
			post(standing, [0, 0, 0], [0, under + 0.004, 0], [across * 0.72, across]);
			// (It is leant over without being tilted: so its foot lies flat on the floor.)
			bent(
				standing,
				([x, y, z]) => {
					const [ox, , oz] = at(turn, y);
					return [x + ox, y, z + oz];
				},
				first,
			);
		}
		const rungs = solid();
		for (const [k, turn] of turns.entries()) {
			// Those that meet in a leg go into it one over the other.
			const up = high * (0.3 + 0.07 * (count === 3 ? k : k % 2));
			post(
				rungs,
				at(turn, up),
				at(turns[(k + 1) % count]!, up),
				[across * 0.52, across * 0.52],
				{ sides: 8, bevel: 0 },
			);
		}
		return {
			parts: [
				{ name: "seat", stuff: wood, shape: meshOf(board) },
				{ name: "legs", stuff: grains[wood].up, shape: meshOf(standing) },
				{ name: "rungs", stuff: wood, shape: meshOf(rungs) },
			],
			grips: {
				both: alike({ palm: [half, high - thick / 2, 0], into: [-1, 0, 0] }),
			},
			spots: {
				seat: { at: [0, high - DISH, 0], wide: wide * 0.6, deep: wide * 0.6 },
			},
		};
	},
});
