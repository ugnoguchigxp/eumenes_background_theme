import {
	block,
	curve,
	line,
	plate,
	post,
	type Flat,
	solid,
	spun,
	swept,
} from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import {
	cushion,
	flatOf,
	inOrder,
	leant,
	moved,
	partsOf,
	put,
	stoodUp,
} from "./kit/soft";
import { thing } from "./kit/thing";

/** How thick its walls are, and how round their corners. */
const WALL = 0.035;
const ROUND = 0.16;
/** How high one sits and lies. */
const SEAT = 0.45;
const THICK = 0.13;
/** Its lengths as shares of the room there is from wall to wall: the back, the seat, the flap for the legs and the stool. */
const SHARES = { back: 0.37, seat: 0.26, legs: 0.19, stool: 0.18 } as const;
/** Radians that its back leans upright. */
const UPRIGHT = 0.24;

export const podseat = thing({
	means:
		"A seat with walls round it, as at the front of a large aeroplane: it can be let down to a bed, with a shelf beside it, and a screen and a stool for the feet ahead",
	values: {
		wide: {
			means: "how wide all of it is",
			usual: 1.05,
			least: 0.9,
			most: 1.7,
		},
		long: {
			means: "how long all of it is",
			usual: 2.05,
			least: 1.85,
			most: 2.4,
		},
		seat: {
			means: "how wide the seat in it is",
			usual: 0.56,
			least: 0.5,
			most: 0.85,
		},
		wall: {
			means: "how high its walls are: 1.1 hides who sits, 1.5 is a room",
			usual: 1.12,
			least: 0.9,
			most: 1.6,
		},
		lies: {
			means: "how far it is let down, from 0, a seat, to 1, a bed",
			usual: 0,
			least: 0,
			most: 1,
		},
		side: {
			means:
				"on which side of whoever sits in it the shelf is; one gets in from the other",
			usual: "right",
			of: ["left", "right"],
		},
		door: {
			means: "whether a door slides before the way in, and how far it is shut",
			usual: "none",
			of: ["none", "open", "half", "shut"],
		},
		screen: {
			means: "how wide its screen is",
			usual: 0.4,
			least: 0.25,
			most: 0.8,
		},
		table: {
			means: "whether its table is out before whoever sits there",
			usual: "in",
			of: ["in", "out"],
		},
		bedding: {
			means: "what lies on it: nothing, a pillow, or a pillow and a quilt",
			usual: "pillow",
			of: ["none", "pillow", "quilt"],
		},
		cover: {
			means: "what it is covered with",
			usual: "felt",
			of: [
				"felt",
				"nap-blue",
				"cushion-red",
				"upholstery",
				"brown-leather",
				"tan",
				"leather",
				"mesh-dark",
				"wool-plum",
			],
		},
		shell: {
			means: "what its walls are of",
			usual: "white-body",
			of: [
				"white-body",
				"grey-body",
				"beige-plastic",
				"dark-plastic",
				"walnut",
			],
		},
		trim: {
			means: "what its shelf and the edge of its walls are of",
			usual: "walnut",
			of: ["walnut", "oak", "alu", "brass", "black-marble"],
		},
	},
	make(asked) {
		const { wide, long, wall, lies, side, door, screen, table } = asked;
		const { bedding, cover, shell, trim } = asked;
		const [walls, edges, soft, white, quilt, shelf] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const [dark, glow, metal, lamp, leaf] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const [x1, z1] = [wide / 2, long / 2];
		/** The shelf is on this side: +x is the left of whoever sits and looks ahead, to +z. */
		const s = side === "left" ? 1 : -1;
		const inner = wide - 2 * WALL;
		const seat = Math.min(asked.seat, inner - 0.16);
		const beside = inner - seat - 0.02;
		const x = s * (-inner / 2 + seat / 2 + 0.005);

		// Its walls go round it from the way in, behind whoever sits, along the shelf and past the screen.
		const way = 0.42 * long;
		/** The outline of the walls, drawn in so far: [x, z], as if the shelf were at +x. */
		const round = (inward: number): Flat[] => {
			const r = ROUND - inward;
			const [a, b] = [x1 - inward, z1 - inward];
			const turn = (cx: number, cz: number, from: number): Flat[] =>
				Array.from({ length: 5 }, (_, i) => {
					const t = from + (i / 4) * (Math.PI / 2);
					return [cx + r * Math.cos(t), cz + r * Math.sin(t)];
				});
			return [
				[-a, z1 - way - 0.24],
				...turn(-x1 + ROUND, -z1 + ROUND, Math.PI),
				...turn(x1 - ROUND, -z1 + ROUND, Math.PI * 1.5),
				...turn(x1 - ROUND, z1 - ROUND, 0),
				[-a, b],
			];
		};
		const band = (outer: number, within: number): Flat[] =>
			[...round(outer), ...round(within).toReversed()].map(
				([a, b]) => [a * s, b] as const,
			);
		plate(walls, band(0, WALL), "y", [0, wall], 40);
		plate(
			edges,
			band(-0.004, WALL + 0.006),
			"y",
			[wall - 0.004, wall + 0.018],
			40,
		);
		if (door !== "none") {
			const share = { open: 0.06, half: 0.5, shut: 1 }[door];
			const from = z1 - way - 0.24;
			const reach = way + 0.24 - WALL;
			const at = s * (-x1 + WALL * 0.5);
			// (It comes out of the wall behind.)
			block(
				leaf,
				[
					at - 0.011,
					0.03,
					Math.max(-z1 + ROUND, from + reach * share - reach * 0.94),
				],
				[at + 0.011, wall - 0.012, from + reach * share],
				0.004,
			);
		}

		// The seat: let down, its back, the flap and the stool are one with it.
		const room = long - 2 * WALL - 0.02;
		const [back, sits, legs, stool] = [
			SHARES.back * room,
			SHARES.seat * room,
			SHARES.legs * room,
			SHARES.stool * room,
		];
		const lean = mix(UPRIGHT, Math.PI / 2, lies);
		/** (Its back leans over what is behind the seat.) */
		const leans = back * Math.sin(lean) + THICK * 0.92 * Math.cos(lean);
		const behind = -z1 + WALL + 0.012 + leans;
		const under = SEAT - THICK;
		const soften = { round: 0.035, crown: 0.012, steps: 3 };
		const middle = behind + sits / 2;
		cushion(soft, [seat, THICK, sits - 0.004], moved(x, under, middle), soften);
		cushion(
			soft,
			[seat, THICK * 0.92, back],
			inOrder(
				stoodUp(back),
				moved(x, SEAT, behind - THICK * 0.92),
				leant(lean, [0, SEAT, behind]),
			),
			{ ...soften, crown: 0.01 },
		);
		// (The flap hangs before the seat, or goes up as the back goes down.)
		const front = behind + sits;
		cushion(
			soft,
			[seat - 0.01, THICK * 0.8, legs - 0.006],
			inOrder(
				moved(0, -THICK * 0.8, legs / 2),
				leant(-mix(1.35, 0, lies), [0, 0, 0]),
				moved(x, SEAT - 0.006, front),
			),
			{ ...soften, steps: 2 },
		);
		const ahead = z1 - WALL - 0.004;
		const own = Math.min(seat, 0.6) - 0.04;
		cushion(
			soft,
			[own, 0.1, stool - 0.01],
			moved(x, SEAT - 0.1, ahead - stool / 2),
			{ ...soften, steps: 1 },
		);
		block(
			walls,
			[x - own / 2 + 0.01, 0, ahead - stool + 0.02],
			[x + own / 2 - 0.01, SEAT - 0.095, ahead],
			0.012,
		);
		block(
			walls,
			[x - seat / 2 + 0.03, 0, behind + 0.03],
			[x + seat / 2 - 0.03, under + 0.01, front - 0.06],
			0.02,
		);

		// What is at the head, and lies over whoever sleeps.
		const at = leant(lean, [0, SEAT, behind]);
		if (bedding !== "none")
			cushion(
				white,
				[Math.min(0.5, seat - 0.05), 0.11, 0.32],
				inOrder(
					stoodUp(0.32),
					moved(x, SEAT + back - 0.36, behind - 0.012),
					at,
				),
				{ round: 0.05, crown: 0.03, steps: 2 },
			);
		if (bedding === "quilt") {
			const far = mix(sits * 0.9, sits + legs + stool * 0.8, lies);
			cushion(
				quilt,
				[seat + 0.03, 0.05, far],
				moved(x, SEAT + 0.004, behind + 0.06 + far / 2),
				{ round: 0.022, crown: 0.018, steps: 2 },
			);
		}

		// The shelf beside it, higher where the elbow is not; with a lamp to read by.
		const near = s * (inner / 2 - beside);
		const [arm, high] = [SEAT + 0.17, Math.min(SEAT + 0.32, wall - 0.12)];
		const bend = -z1 + 0.34 * long;
		/** What is seen from above of the shelf behind the bend, or before it: it goes round the corner with the walls. */
		const outline = (end: 1 | -1, more: number): Flat[] => {
			const r = ROUND - WALL;
			const [cx, cz] = [inner / 2 - r, z1 - WALL - r];
			return [
				[inner / 2 - beside - more, bend] as const,
				[inner / 2, bend] as const,
				...Array.from({ length: 5 }, (_, i): Flat => {
					const t = (i / 4) * (Math.PI / 2);
					return [cx + r * Math.cos(t), end * (cz + r * Math.sin(t))];
				}),
				[inner / 2 - beside - more, end * (z1 - WALL)] as const,
			].map(([a, b]) => [a * s, b] as const);
		};
		for (const [end, top] of [
			[-1, high],
			[1, arm],
		] as const) {
			plate(walls, outline(end, 0), "y", [0, top - 0.02], 40);
			plate(shelf, outline(end, 0.004), "y", [top - 0.021, top], 40);
		}
		const post_ = [
			s * (inner / 2 - Math.min(0.06, beside / 2)),
			-z1 + 0.16,
		] as const;
		const top = Math.min(high + 0.26, wall + 0.02);
		post(
			metal,
			[post_[0], high - 0.002, post_[1]],
			[post_[0], top, post_[1]],
			[0.012, 0.012],
			{
				sides: 6,
			},
		);
		put(
			lamp,
			() =>
				spun(
					lamp,
					curve(
						[
							[0.001, 0],
							[0.036, 0.006],
							[0.03, 0.05],
							[0.001, 0.075],
						],
						5,
					),
					8,
				),
			moved(post_[0], top - 0.07, post_[1]),
		);
		// An arm on the side of the way in, up as high as the shelf.
		if (door !== "shut" || seat < inner - beside)
			block(
				walls,
				[x - s * (seat / 2 - 0.005) - 0.022, under, behind + 0.05],
				[x - s * (seat / 2 - 0.005) + 0.022, arm - 0.05, front - 0.02],
				0.012,
			);

		// The screen is on the wall ahead, as high as whoever sits looks.
		const across = Math.min(screen, wide - 0.2, ((wall - 0.56) * 16) / 9);
		const tall = (across * 9) / 16;
		const up = Math.min(wall - 0.04 - tall / 2, 0.98);
		const mid = across > seat ? 0 : x;
		const [l, r] = [mid - across / 2, mid + across / 2];
		block(
			dark,
			[l - 0.014, up - tall / 2 - 0.014, ahead - 0.024],
			[r + 0.014, up + tall / 2 + 0.014, ahead + 0.008],
			0.005,
		);
		block(
			glow,
			[l, up - tall / 2, ahead - 0.0255],
			[r, up + tall / 2, ahead - 0.02],
			0,
			["+z"],
		);
		if (table === "out") {
			const z = front + 0.04;
			const plane = arm + 0.07;
			block(
				shelf,
				[x - seat / 2 + 0.03, plane - 0.02, z - 0.16],
				[x + seat / 2 - 0.03, plane, z + 0.16],
				0.007,
			);
			swept(
				metal,
				line([
					[near + s * 0.03, arm - 0.004, z + 0.06],
					[near + s * 0.025, plane - 0.04, z + 0.05],
					[near - s * 0.05, plane - 0.028, z + 0.02],
					[x, plane - 0.026, z],
				]),
				[0.022, 0.03],
				{ rows: 12, sides: 8 },
			);
		}

		const flat = flatOf(seat, sits);
		return {
			parts: partsOf([
				["walls", shell, walls],
				["edges", trim, edges],
				["cushions", cover, soft],
				["pillow", "sheet", white],
				["quilt", "quilt", quilt],
				["shelf", trim, shelf],
				["screen", "black-glass", dark],
				["picture", "lit-navy", glow],
				["metal", "alu", metal],
				["lamp", "opal", lamp],
				["door", shell, leaf],
			]),
			...(bedding !== "quilt" && {
				spots: {
					seat: {
						at: [x, SEAT, middle] as const,
						wide: flat.wide,
						deep: flat.deep,
					},
				},
			}),
			// (With a quilt on it one sits on that.)
			seats: [[x, SEAT + (bedding === "quilt" ? 0.06 : 0), middle] as const],
		};
	},
});
