import { block, meshOf, post, solid } from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";
import { woods } from "./kit/woods";

/** A board is so thick, and so wide; and so far does the back lean over its height. */
const [THICK, BOARD, LEAN] = [0.034, 0.088, 0.24] as const;

export const bench = thing({
	means: "A bench out of doors, of boards on a frame, or of stone",
	values: {
		wide: { means: "how wide it is", usual: 1.7, least: 1, most: 2.6 },
		seat: {
			means: "how high its seat is",
			usual: 0.45,
			least: 0.36,
			most: 0.52,
		},
		back: {
			means: "how high its back is over the seat; 0 is a bench without one",
			usual: 0.42,
			least: 0,
			most: 0.55,
		},
		frame: {
			means: "what carries it: iron, wood, or it is all of stone",
			usual: "iron",
			of: ["iron", "wood", "stone"],
		},
		wood: { means: "what wood its boards are of", usual: "oak", of: woods },
	},
	make({ wide, seat, back, frame, wood }) {
		const half = wide / 2;
		const [boards, legs] = [solid(), solid()];
		const deep = 0.42;
		const own = frame === "stone" || back < 0.12 ? 0 : back;
		const at = half - (frame === "stone" ? 0.2 * wide : 0.14 + 0.05 * wide);
		if (frame === "stone") {
			block(
				boards,
				[-half, seat - 0.11, -deep / 2],
				[half, seat, deep / 2],
				0.012,
			);
			for (const side of [-1, 1])
				block(
					legs,
					[side * at - 0.09, 0, -0.16],
					[side * at + 0.09, seat - 0.108, 0.16],
					0.01,
				);
		} else {
			const many = 4;
			const apart = (deep - BOARD) / (many - 1);
			for (let k = 0; k < many; k++) {
				const z = -deep / 2 + k * apart;
				block(boards, [-half, seat - THICK, z], [half, seat, z + BOARD], 0.006);
			}
			const thick = frame === "iron" ? 0.045 : 0.07;
			for (const side of [-1, 1]) {
				const x = side * at;
				for (const z of [-deep / 2 + 0.05, deep / 2 - 0.06])
					block(
						legs,
						[x - thick / 2, 0, z - thick / 2],
						[x + thick / 2, seat - THICK, z + thick / 2],
						0.004,
					);
				block(
					legs,
					[x - thick / 2, seat - THICK - thick, -deep / 2 + 0.02],
					[x + thick / 2, seat - THICK, deep / 2 - 0.02],
					0.004,
				);
				if (own)
					post(
						legs,
						[x, seat - THICK, -deep / 2 + 0.02],
						[x, seat + own - 0.03, -deep / 2 + 0.02 - LEAN * own - 0.026],
						[thick, thick],
						{ sides: 8 },
					);
			}
			const rows = Math.max(1, Math.floor(own / 0.14));
			if (own)
				for (let k = 0; k < rows; k++) {
					const high = seat + own - k * 0.13;
					const z = -deep / 2 + 0.02 - LEAN * (high - seat - BOARD / 2);
					block(
						boards,
						[-half, high - BOARD, z],
						[half, high, z + THICK * 0.8],
						0.006,
					);
				}
		}
		const parts: Part[] = [
			{
				name: "boards",
				stuff: frame === "stone" ? "granite" : wood,
				shape: meshOf(boards),
			},
			{
				name: "legs",
				stuff: frame === "iron" ? "iron" : frame === "stone" ? "granite" : wood,
				shape: meshOf(legs),
			},
		];
		return { parts };
	},
});
