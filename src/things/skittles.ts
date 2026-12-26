import { meshOf, solid, spun } from "../algorithms/solid";
import { alike, thing } from "./kit/thing";
import { woods } from "./kit/woods";

export const skittles = thing({
	means:
		"Pins of turned wood that stand in a row, as for a game of skittles, or to count by",
	values: {
		many: {
			means: "how many of them there are",
			usual: 3,
			least: 1,
			most: 9,
			whole: true,
		},
		high: { means: "how high each is", usual: 0.3, least: 0.12, most: 0.45 },
		wood: { means: "what wood they are of", usual: "beech", of: woods },
	},
	make({ many, high, wood }) {
		const [own, bands] = [solid(), solid()];
		const each = high * 0.62;
		/** From its foot up: how far out it goes, and how high that is, both of its height. */
		const outline = [
			[0.115, 0],
			[0.125, 0.02],
			[0.17, 0.24],
			[0.176, 0.34],
			[0.15, 0.5],
			[0.078, 0.68],
			[0.07, 0.74],
			[0.1, 0.82],
			[0.108, 0.88],
			[0.088, 0.95],
			[0.03, 1],
		] as const;
		for (let k = 0; k < many; k++) {
			const at = (k - (many - 1) / 2) * each;
			const put = (box: typeof own, make: () => void) => {
				const from = box.position.length;
				make();
				for (let i = from; i < box.position.length; i += 3)
					box.position[i]! += at;
			};
			put(own, () =>
				spun(
					own,
					outline.map(([far, up], i) => {
						const [a, b] = [
							outline[Math.max(0, i - 1)]!,
							outline[Math.min(outline.length - 1, i + 1)]!,
						];
						const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
						return [
							far * high,
							up * high,
							(b[1] - a[1]) / long,
							-(b[0] - a[0]) / long,
						] as const;
					}),
					14,
				),
			);
			put(bands, () =>
				spun(
					bands,
					[
						[0.079 * high, 0.69 * high, 1, 0],
						[0.074 * high, 0.735 * high, 1, 0],
					],
					14,
				),
			);
		}
		return {
			parts: [
				{ name: "pins", stuff: wood, shape: meshOf(own) },
				{ name: "bands", stuff: "sign-red", shape: meshOf(bands) },
			],
			// (All of them at once, between two palms.)
			grips: {
				both: alike({
					palm: [((many - 1) / 2) * each + 0.17 * high, high * 0.3, 0],
					into: [-1, 0, 0],
				}),
			},
		};
	},
});
