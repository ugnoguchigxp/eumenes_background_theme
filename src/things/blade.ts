import type { V } from "../algorithms/vector";
import { forged, swords } from "./kit/forged";
import { thing } from "./kit/thing";

/** How thick its handle is there where a hand has it, and metres from that along the blade to where it strikes. */
const HANDLE = 0.026;
const STRIKES = 0.36;
/** Degrees that its point is down then. */
const LEANS = 30;

export const blade = thing({
	means:
		"A sword out of its sheath, to strike with and to fight: curved like a samurai's, or straight like those of old tales",
	values: {
		long: swords.long,
		blade: swords.blade,
		edge: {
			means: "what its edge is like: whole, or with a large piece out of it",
			usual: "whole",
			of: ["whole", "chipped"],
		},
		metal: swords.metal,
	},
	make({ long, blade, edge, metal }) {
		const { parts, on, head, at, tip, wide } = forged({
			long,
			curved: blade === "curved",
			metal,
			...(edge === "chipped" && { chip: 0.32 }),
		});
		// (Its blade is to the left of whoever stands before it, and its edge looks away from them.)
		const round = ([x, y, z]: V): V => [-x, y, -z];
		const turned = (list: Float32Array) =>
			list.map((it, i) => (i % 3 === 1 ? it : -it));
		const hand = (head + at) / 2;
		const [x, y, z] = on(hand);
		const strikes = Math.min(hand + STRIKES, tip - 0.1);
		const [, high, aside] = on(strikes);
		const point = { at: round(on(tip)) };
		return {
			parts: parts.map(({ shape, ...part }) => ({
				...part,
				shape: {
					...shape,
					position: turned(shape.position),
					normal: turned(shape.normal),
				},
			})),
			grips: {
				one: {
					palm: round([x, y + HANDLE / 2, z]),
					into: [0, -1, 0],
					about: HANDLE,
					hangs: "low",
				},
			},
			uses: {
				swing: {
					at: round([strikes, high, aside + wide / 2]),
					leans: LEANS,
				},
				ready: point,
				slash: point,
				parry: point,
			},
		};
	},
});
