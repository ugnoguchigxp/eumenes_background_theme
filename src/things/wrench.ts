import { block, type Flat, meshOf, plate, solid } from "../algorithms/solid";
import { thing } from "./kit/thing";

const TURN = 2 * Math.PI;

export const wrench = thing({
	means:
		"A tool to loosen and to tighten nuts with: a spanner whose jaw is open, or one with a ring",
	values: {
		long: {
			means: "how long it is",
			usual: 0.27,
			least: 0.2,
			most: 0.42,
		},
		jaw: {
			means: "what its end is like",
			usual: "open",
			of: ["open", "ring"],
		},
		stuff: {
			means: "what it is of",
			usual: "steel",
			of: ["steel", "iron", "brass"],
		},
	},
	make({ long, jaw, stuff }) {
		const [r, half] = [0.045 + 0.07 * (long - 0.2), long / 2];
		const head = r * (jaw === "open" ? 0.6 : 0.46);
		const thick = 0.011;
		/** The middle of its jaw, and half as wide as its handle is there and at the end. */
		const at = -half + head;
		const [slim, end] = [0.0085, 0.0115];
		const round = (from: number, to: number, far: number, many: number) =>
			Array.from({ length: many }, (_, i): Flat => {
				const turn = ((from + ((to - from) * i) / (many - 1)) / 360) * TURN;
				return [at + far * Math.cos(turn), far * Math.sin(turn)];
			});
		const own = solid();
		if (jaw === "open") {
			// (Its mouth looks a little aside, as it does on real ones.)
			const [wide, deep] = [head * 0.46, head * 0.18];
			const aside = 0.26;
			const mouth = (x: number, z: number): Flat => [
				at + x * Math.cos(aside) - z * Math.sin(aside),
				x * Math.sin(aside) + z * Math.cos(aside),
			];
			const far = Math.sqrt(head ** 2 - wide ** 2);
			const gone = (Math.asin(wide / head) / TURN) * 360;
			const lean = (aside / TURN) * 360;
			const joins = (Math.asin(slim / head) / TURN) * 360;
			plate(
				own,
				[
					[half - end, end],
					...round(joins, 180 - gone + lean, head, 18),
					mouth(-far * 0.98, wide),
					mouth(-deep, wide),
					mouth(deep * 0.6, wide * 0.5),
					mouth(deep * 0.6, -wide * 0.5),
					mouth(-deep, -wide),
					mouth(-far * 0.98, -wide),
					...round(180 + gone + lean, 360 - joins, head, 18),
					[half - end, -end],
					...[-60, -30, 0, 30, 60].map((degrees): Flat => {
						const turn = (degrees / 360) * TURN;
						return [
							half - end + end * Math.cos(turn),
							end * Math.sin(turn),
						];
					}),
				],
				"y",
				[0, thick],
			);
		} else {
			const sides = 24;
			const ring = (k: number, far: number): Flat => {
				const turn = (k / sides) * TURN;
				return [at + far * Math.cos(turn), far * Math.sin(turn)];
			};
			for (let k = 0; k < sides; k++)
				plate(
					own,
					[
						ring(k, head),
						ring(k + 1, head),
						ring(k + 1, head * 0.62),
						ring(k, head * 0.62),
					],
					"y",
					[0, thick],
				);
			block(
				own,
				[at + head * 0.9, 0.001, -slim],
				[half, thick - 0.001, slim],
				0.0015,
			);
		}
		const palm = Math.min(half - 0.05, at + 0.19);
		return {
			parts: [{ name: "wrench", stuff, shape: meshOf(own) }],
			grips: {
				one: {
					palm: [palm, thick, 0],
					into: [0, -1, 0],
					about: 0.02,
					hangs: true,
				},
			},
			uses: { mend: { at: [at, 0, 0] } },
		};
	},
});
