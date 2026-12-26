import {
	block,
	boxed,
	cornered,
	line,
	plate,
	rounds,
	solid,
	swept,
	type V,
} from "../algorithms/solid";
import {
	cushion,
	flatOf,
	inOrder,
	leant,
	moved,
	partsOf,
	stoodUp,
} from "./kit/soft";
import { seatsOf, thing } from "./kit/thing";
import { finishes, grains } from "./kit/woods";

/** Metres that each has who sits on it. */
const EACH = 0.46;
const THICK = 0.11;
const PIPE = 0.032;
/** How far its back leans, in radians. */
const LEANS = 0.14;
/** How high what stands at its ends is: a pane or a board is as high as a shoulder of those who stand. */
const SCREEN = 1.32;
const POLE = 1.02;
const ARM = 0.2;

export const carbench = thing({
	means:
		"A cushioned bench of a train: a long one along the wall for a row of people, or a short one with a high back, of which two face each other",
	values: {
		wide: {
			means: "how long it is: 0.46 for each who sits on it",
			usual: 1.38,
			least: 0.5,
			most: 4.6,
		},
		deep: {
			means: "how deep one sits on it",
			usual: 0.48,
			least: 0.4,
			most: 0.56,
		},
		seat: {
			means: "how high one sits on it",
			usual: 0.43,
			least: 0.36,
			most: 0.48,
		},
		back: {
			means:
				"how far its back goes up over that: 0.45 under a window, 0.7 and more for one that stands free",
			usual: 0.45,
			least: 0.35,
			most: 0.85,
		},
		places: {
			means:
				"whether it is one long cushion, or each has a place of their own in it",
			usual: "each",
			of: ["one", "each"],
		},
		ends: {
			means:
				"what is at its ends: nothing, a bent pipe, a high board, a high pane of glass, or low arms",
			usual: "none",
			of: ["none", "pipe", "board", "glass", "arms"],
		},
		foot: {
			means:
				"what it stands on: a box with a heater behind its slots, or arms from the wall, which leave the floor under it free",
			usual: "box",
			of: ["box", "wall"],
		},
		cover: {
			means: "what it is covered with",
			usual: "nap-blue",
			of: [
				"nap-blue",
				"cushion-red",
				"felt",
				"upholstery",
				"brown-leather",
				"mesh-dark",
				"wool-green",
				"wool-gold",
				"wool-wine",
			],
		},
		frame: {
			means: "what its ends and what is behind its back are of",
			usual: "white-body",
			of: ["white-body", "grey-body", "beige-plastic", ...finishes],
		},
	},
	make({ wide, deep, seat, back, places, ends, foot, cover, frame }) {
		const [soft, upright, body, box, pipe, pane, slots] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const [front, wall] = [deep / 2, -deep / 2 - 0.1];
		const under = seat - THICK;
		const edge = ends === "none" || ends === "pipe" ? 0 : 0.03;
		const long = wide - 2 * edge;
		const many = places === "one" ? 1 : Math.max(1, Math.round(long / EACH));
		const own = long / many;
		const hinge: V = [0, seat - 0.02, -deep / 2 + 0.03];
		for (let i = 0; i < many; i++) {
			const x = (i + 0.5) * own - long / 2;
			cushion(soft, [own - 0.004, THICK, deep], moved(x, under, 0), {
				round: 0.03,
				crown: 0.012,
				steps: 2,
			});
			cushion(
				upright,
				[own - 0.004, 0.085, back],
				inOrder(
					stoodUp(back),
					moved(x, hinge[1], hinge[2] - 0.05),
					leant(LEANS, hinge),
				),
				{ round: 0.028, crown: 0.012, steps: 2 },
			);
		}
		// What is behind its back: a board that goes up to its top.
		const top = seat + back * Math.cos(LEANS) + 0.012;
		block(
			body,
			[-long / 2, under - 0.02, wall],
			[long / 2, top, wall + 0.022],
			0.006,
		);
		block(
			body,
			[-long / 2, top - 0.03, wall + 0.01],
			[long / 2, top, hinge[2] - back * Math.sin(LEANS) + 0.012],
			0.006,
		);
		block(
			body,
			[-long / 2, under - 0.026, wall + 0.01],
			[long / 2, under + 0.004, front - 0.01],
			0.006,
		);
		if (foot === "box") {
			block(
				box,
				[-long / 2 + 0.004, 0, wall + 0.01],
				[long / 2 - 0.004, under - 0.02, front - 0.07],
				0.004,
				["+y"],
			);
			const rows = Math.max(2, Math.round(under / 0.09));
			for (let i = 1; i <= rows; i++) {
				const y = (i / (rows + 1)) * (under - 0.02);
				block(
					slots,
					[-long / 2 + 0.06, y - 0.007, front - 0.074],
					[long / 2 - 0.06, y + 0.007, front - 0.069],
					0,
					["-z"],
				);
			}
		} else {
			block(box, [-long / 2, 0, wall], [long / 2, 0.11, wall + 0.05], 0.006);
			const arms = Math.max(2, Math.round(long / 1.2) + 1);
			for (let i = 0; i < arms; i++) {
				const x = (i / (arms - 1) - 0.5) * (long - 0.24);
				plate(
					box,
					[
						[wall + 0.005, 0.08],
						[wall + 0.06, 0.08],
						[front - 0.08, under - 0.07],
						[front - 0.08, under - 0.02],
						[wall + 0.005, under - 0.02],
					],
					"x",
					[x - 0.016, x + 0.016],
				);
			}
		}

		const slim = { rows: 14, sides: 8 };
		for (const s of [-1, 1]) {
			if (ends === "pipe") {
				const x = s * (wide / 2 - PIPE / 2 - 0.002);
				swept(
					pipe,
					line([
						[x, under - 0.02, front - 0.05],
						[x, seat + 0.06, front - 0.01],
						[x, POLE - 0.14, front - 0.02],
						[x, POLE, front - 0.13],
						[x, POLE, wall + 0.02],
					]),
					[PIPE, PIPE],
					{ ...slim, rows: 18 },
				);
			}
			const [a, b] = [
				Math.min(s * (wide / 2), s * (long / 2)),
				Math.max(s * (wide / 2), s * (long / 2)),
			];
			if (ends === "board" || ends === "glass") {
				/** Its front edge goes back in a bend towards the top. */
				const outline = (to: number) =>
					[
						[wall, 0.06],
						[front - 0.02, 0.06],
						[front + 0.03, seat - 0.06],
						[front + 0.03, Math.min(to, seat + 0.32)],
						[front - 0.03, to - 0.05],
						[front - 0.1, to],
						[wall, to],
					] as const;
				if (ends === "board") plate(body, outline(SCREEN), "x", [a, b], 40);
				else {
					const low = seat + 0.16;
					plate(body, outline(low), "x", [a, b], 40);
					block(
						pane,
						[(a + b) / 2 - 0.005, low - 0.01, wall + 0.01],
						[(a + b) / 2 + 0.005, SCREEN, front - 0.03],
						0.002,
					);
				}
				const x = (a + b) / 2;
				if (ends === "glass")
					swept(
						pipe,
						line([
							[x, seat, front + 0.012],
							[x, SCREEN - 0.08, front + 0.012],
							[x, SCREEN + 0.012, front - 0.08],
							[x, SCREEN + 0.012, wall + 0.02],
						]),
						[0.028, 0.028],
						slim,
					);
			}
			if (ends === "arms") {
				const up = seat + ARM;
				plate(
					body,
					[
						[wall, 0.1],
						[front - 0.08, 0.1],
						[front - 0.02, under],
						[front - 0.03, up - 0.03],
						[-deep * 0.12, up - 0.03],
						[hinge[2], top - 0.05],
						[wall, top],
					],
					"x",
					[a, b],
					30,
				);
				/** (Its pad is wider than that, towards whoever sits there.) */
				const pad = (a + b) / 2 - Math.sign(a) * 0.013;
				boxed(
					box,
					(inward) =>
						cornered(
							0.056,
							deep * 0.72,
							0.02,
							3,
						)(inward).map(({ at: [x, z], look }) => ({
							at: [x + pad, z + deep * 0.16] as const,
							look,
						})),
					rounds(
						[
							[-0.006, up - 0.03],
							[0, up - 0.024, 0.006],
							[0, up, 0.01],
							[-0.012, up],
						],
						2,
					),
				);
			}
		}

		const flat = flatOf(own, deep);
		const middle = many % 2 ? 0 : own / 2;
		const wood = Object.hasOwn(grains, frame);
		return {
			parts: partsOf([
				["cushions", cover, soft],
				["backs", cover, upright],
				["body", frame, body],
				["box", wood ? "iron" : "grey-body", box],
				["slots", "foot", slots],
				["pipes", "steel", pipe],
				["panes", "glass", pane],
			]),
			spots: {
				seat: {
					at: [middle, seat, 0] as const,
					wide: flat.wide,
					deep: flat.deep,
				},
			},
			seats:
				many > 1 && own >= 0.45
					? Array.from(
							{ length: many },
							(_, i) => [(i + 0.5) * own - long / 2, seat, 0] as const,
						)
					: seatsOf(long, seat, front),
		};
	},
});
