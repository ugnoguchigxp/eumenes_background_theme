import {
	block,
	boxed,
	cornered,
	meshOf,
	rounds,
	solid,
	swept,
} from "../algorithms/solid";
import { gently } from "../algorithms/vector";
import { thing, type Part } from "./kit/thing";

/** So much thicker is what stands out for the eyes of it, and what is dark on it. */
const OUT = 0.0008;

export const phone = thing({
	means:
		"A telephone without a cord: one that is all screen, or the handset of one at home",
	values: {
		like: {
			means: "what kind it is",
			usual: "screen",
			of: ["screen", "handset"],
		},
		long: {
			means: "how long it is",
			usual: 0.155,
			least: 0.13,
			most: 0.2,
		},
		stuff: {
			means: "what colour it is",
			usual: "dark-plastic",
			of: ["dark-plastic", "white-plastic", "blue-plastic"],
		},
	},
	make({ like, long, stuff }) {
		// It lies on its face, its upper end to the left of whoever stands before it.
		const half = long / 2;
		const [body, face, dark] = [solid(), solid(), solid()];
		const parts: Part[] = [];
		if (like === "screen") {
			const [wide, thick] = [long * 0.48, 0.0095];
			const rim = 0.0022;
			boxed(
				body,
				cornered(long, wide, 0.012, 5),
				rounds([
					[-rim, OUT],
					[0, OUT + rim, 0.001],
					[0, thick - rim, 0.001],
					[-rim, thick],
				]),
			);
			boxed(face, cornered(long - 0.007, wide - 0.007, 0.009, 4), [
				[0, 0, 0, -1],
				[0, OUT * 1.5, 1, 0],
			]);
			// (What it takes pictures with.)
			const at = -half + 0.021;
			block(
				dark,
				[at - 0.012, thick - 0.0005, 0.006 - wide / 2],
				[at + 0.012, thick + 0.0014, 0.03 - wide / 2],
				0.0008,
				["-y"],
			);
			parts.push({ name: "lenses", stuff: "ink", shape: meshOf(dark) });
			return {
				parts: [
					{ name: "body", stuff, shape: meshOf(body) },
					{ name: "screen", stuff: "ink", shape: meshOf(face) },
					...parts,
				],
				grips: {
					one: {
						palm: [half * 0.12, thick, 0],
						into: [0, -1, 0],
						about: 0.062,
					},
				},
				uses: { call: { at: [-half + 0.013, 0, 0] } },
			};
		}
		// Thicker at both ends, where one hears and where one speaks: it lies on these.
		const [slim, more] = [0.018, 0.009];
		const thick = (t: number) =>
			slim + more * gently((Math.abs(t - 0.5) - 0.22) / 0.12);
		/** Its ends are round. */
		const ended = (t: number) =>
			Math.sqrt(1 - 0.8 * gently((Math.abs(t - 0.5) - 0.44) / 0.06));
		const back = OUT + slim + more;
		swept(
			body,
			// (Its back is straight.)
			(t) => [half * (2 * t - 1), back - thick(t) / 2, 0],
			[(t) => thick(t) * ended(t), (t) => 0.046 * ended(t)],
			{ up: [0, 1, 0], rows: 24, sides: 14, even: 0.7 },
		);
		for (const s of [-1, 1]) {
			const at = s * (half - long * 0.13);
			block(dark, [at - 0.009, 0, -0.008], [at + 0.009, 0.004, 0.008], 0.0005, [
				"+y",
			]);
		}
		return {
			parts: [
				{ name: "body", stuff, shape: meshOf(body) },
				{ name: "holes", stuff: "ink", shape: meshOf(dark) },
			],
			grips: {
				one: { palm: [0, back, 0], into: [0, -1, 0], about: 0.05 },
			},
			uses: { call: { at: [-half + long * 0.13, 0, 0] } },
		};
	},
});
