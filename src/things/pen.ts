import { block, line, meshOf, post, solid, swept } from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { thing } from "./kit/thing";

/** Metres from the point to the middle of the palm of whoever writes: their fingers are between. */
const HELD = 0.115;

export const pen = thing({
	means:
		"Something to write with: a pen, a pencil, a brush for ink, a goose's quill, or a stick to draw in the sand with",
	values: {
		like: {
			means: "what it is",
			usual: "pen",
			of: ["pen", "pencil", "brush", "quill", "stick"],
		},
		long: {
			means: "how long it is",
			usual: 0.17,
			least: 0.15,
			most: 0.6,
		},
	},
	make({ like, long }, chance) {
		const own = solid();
		const [body, point] = [solid(), solid()];
		const thick = {
			pen: 0.0115,
			pencil: 0.0085,
			brush: 0.0105,
			quill: 0.0055,
			stick: 0.0135,
		}[like];
		// (A stick is not even all along, and lies on where it is thickest.)
		const r = (thick / 2) * (like === "stick" ? 1.04 : 1);
		const [tip, end] = [-long / 2, long / 2];
		/** Where the point ends and what is held begins. */
		const neck =
			tip +
			{ pen: 0.02, pencil: 0.018, brush: 0.032, quill: 0.012, stick: 0 }[like];
		const shaft = (from: number, wide: (t: number) => number, sides = 12) =>
			swept(
				body,
				line([
					[from, r, 0],
					[mix(from, end, 0.5), r, 0],
					[end, r, 0],
				]),
				[wide, wide],
				{ rows: 14, sides, even: 0.7 },
			);
		const ended = (t: number) => Math.min(1, 0.55 + 14 * (1 - t));
		if (like === "stick") {
			const at = chance() * 6;
			const wide = (t: number) =>
				thick * mix(0.62, 1, t) * (1 + 0.08 * Math.sin(17 * t + at));
			shaft(tip, wide, 8);
		} else shaft(neck, (t) => thick * ended(t), like === "pencil" ? 6 : 12);
		if (like !== "stick")
			post(
				point,
				[neck, r, 0],
				[tip, r, 0],
				[
					thick * (like === "brush" ? 1.05 : 0.98),
					like === "brush" ? 0.0016 : 0.0022,
				],
				{ sides: 12, bevel: 0.0002 },
			);
		const more = solid();
		if (like === "pen") {
			// (A clip, and a ring where it is taken apart.)
			block(
				more,
				[end - 0.045, thick - 0.0006, -0.0016],
				[end - 0.006, thick + 0.0014, 0.0016],
				0.0006,
			);
			post(
				more,
				[neck + 0.052, r, 0],
				[neck + 0.056, r, 0],
				[thick + 0.0008, thick + 0.0008],
				{ sides: 14 },
			);
		}
		if (like === "quill") {
			// The vane of the feather, broader before its end.
			const from = mix(neck, end, 0.34);
			swept(
				own,
				line([
					[from, r, 0],
					[mix(from, end, 0.5), r, 0],
					[end + 0.004, r, 0],
				]),
				[
					() => 0.0016,
					(t) =>
						0.03 * gently(t / 0.3) * (1 - 0.9 * gently((t - 0.72) / 0.28)) +
						0.002,
				],
				{ rows: 18, sides: 8, even: 1 },
			);
		}
		const held = Math.min(end - 0.02, tip + HELD);
		const stuff = {
			pen: "dark-plastic",
			pencil: "oak",
			brush: "beech",
			quill: "eggshell",
			stick: "walnut",
		} as const;
		return {
			parts: [
				{ name: "shaft", stuff: stuff[like], shape: meshOf(body) },
				...(like === "stick"
					? []
					: [
							{
								name: "point",
								stuff: like === "pen" ? ("steel" as const) : ("ink" as const),
								shape: meshOf(point),
							},
						]),
				...(like === "pen"
					? [{ name: "clip", stuff: "steel" as const, shape: meshOf(more) }]
					: []),
				...(like === "quill"
					? [{ name: "vane", stuff: "eggshell" as const, shape: meshOf(own) }]
					: []),
			],
			grips: {
				one: {
					palm: [held, thick, 0],
					into: [0, -1, 0],
					along: [-1, 0, 0],
					about: 0.018,
				},
			},
			uses: { write: { at: [tip, r, 0] } },
		};
	},
});
