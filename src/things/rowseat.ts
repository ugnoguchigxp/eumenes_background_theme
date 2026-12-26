import {
	block,
	boxed,
	cornered,
	post,
	rounds,
	solid,
	type V,
} from "../algorithms/solid";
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

/** How wide the arms between two places are. */
const ARMS = { slim: 0.046, padded: 0.07, broad: 0.17 } as const;
/** How thick its cushions are, and how deep one sits on it. */
const THICK = { slim: 0.075, full: 0.12 } as const;
const DEEP = 0.45;
/** Radians that its back leans as it stands upright, and when it is let down as far as it goes. */
const [UPRIGHT, DOWN] = [0.16, 0.62] as const;
/** How high over the seat its arms are. */
const ARM = 0.21;

export const rowseat = thing({
	means:
		"A row of seats that lean back, as in an aeroplane, an express train or a coach: with arms between them, and for whoever sits behind a table and a screen in their backs",
	values: {
		across: {
			means: "how many sit side by side on it",
			usual: 3,
			least: 1,
			most: 4,
			whole: true,
		},
		each: {
			means: "how wide a place is between its arms",
			usual: 0.44,
			least: 0.41,
			most: 0.62,
		},
		seat: {
			means: "how high one sits on it",
			usual: 0.45,
			least: 0.38,
			most: 0.5,
		},
		back: {
			means: "how far its back goes up over that, with the place for the head",
			usual: 0.72,
			least: 0.55,
			most: 0.85,
		},
		recline: {
			means: "how far its backs are let down, 0 to 1",
			usual: 0,
			least: 0,
			most: 1,
		},
		padding: {
			means: "how thick its cushions are: slim ones leave room for more rows",
			usual: "slim",
			of: ["slim", "full"],
		},
		arms: {
			means: "how wide its arms are; broad ones have a top to put a glass on",
			usual: "slim",
			of: ["slim", "padded", "broad"],
		},
		table: {
			means: "the tables in its backs, for those behind",
			usual: "shut",
			of: ["none", "shut", "open"],
		},
		screen: {
			means: "how wide the screens in its backs are; 0: it has none",
			usual: 0.24,
			least: 0,
			most: 0.36,
		},
		rest: {
			means:
				"what there is for the feet: a bar behind it for those there, a flap for one's own calves, or nothing",
			usual: "none",
			of: ["none", "bar", "calves"],
		},
		foot: {
			means:
				"what it stands on: legs in rails on the floor, or one foot in the middle on which it turns round, as in a train",
			usual: "legs",
			of: ["legs", "turning"],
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
				"leather",
				"mesh-dark",
				"wool-green",
				"wool-gold",
				"wool-ink",
			],
		},
		linen: {
			means: "what lies over the place for the head",
			usual: "none",
			of: ["none", "cotton", "nap-blue", "brown-leather", "mesh-dark"],
		},
		shell: {
			means: "what its backs are of behind, and its sides",
			usual: "grey-body",
			of: ["grey-body", "white-body", "beige-plastic", "dark-plastic"],
		},
	},
	make(asked) {
		const { across, each, seat, back, recline, padding, arms } = asked;
		const { table, screen, rest, foot, cover, linen, shell } = asked;
		const [soft, heads, cloth, hard, metal, pad, board, dark, glow] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const [arm, thick] = [ARMS[arms], THICK[padding]];
		const step = each + arm;
		const half = (across * step + arm) / 2;
		const front = DEEP / 2;
		/** The line that its backs turn about. */
		const hinge: V = [0, seat - 0.02, -front + 0.05];
		const lean = leant(UPRIGHT + (DOWN - UPRIGHT) * recline, hinge);
		const places = Array.from(
			{ length: across },
			(_, i) => (i - (across - 1) / 2) * step,
		);
		const under = seat - thick;
		/** A board of a back, by how high over the hinge and how far behind the line there it goes. */
		const behind = thick * 0.55;
		for (const x of places) {
			cushion(soft, [each - 0.006, thick, DEEP], moved(x, under, 0), {
				round: 0.028,
				crown: 0.012,
				steps: 2,
			});
			// Its back: a pad before a shell, and over it the place for the head.
			const tall = back - 0.19;
			const to = (up: number, ahead: number) =>
				inOrder(moved(x, hinge[1] + up, hinge[2] + ahead), lean);
			cushion(
				soft,
				[each - 0.012, thick * 0.8, tall],
				inOrder(stoodUp(tall), to(0, -thick * 0.45)),
				{ round: 0.026, crown: 0.014, steps: 2 },
			);
			cushion(
				heads,
				[each * 0.78, thick * 0.85, 0.17],
				inOrder(stoodUp(0.17), to(tall + 0.012, -thick * 0.4)),
				{ round: 0.024, crown: 0.012, steps: 2 },
			);
			if (linen !== "none")
				put(
					cloth,
					() =>
						block(
							cloth,
							[-each * 0.3, tall + 0.05, -thick * 0.46],
							[each * 0.3, tall + 0.189, thick * 0.47],
							0.012,
						),
					to(0, 0),
				);
			put(
				hard,
				() =>
					boxed(
						hard,
						cornered(each + arm * 0.3, back + 0.05, 0.05, 3),
						rounds(
							[
								[-0.012, 0],
								[0, 0.012, 0.008],
								[0, 0.026],
							],
							2,
						),
					),
				inOrder(
					([a, b, c]) => [a, -c + back / 2 - 0.035, b - behind - 0.022],
					to(0, 0),
				),
			);
			/** So far behind the line of the back its shell ends. */
			const skin = -behind - 0.022;
			const wide = each - 0.07;
			if (screen) {
				const across_ = Math.min(screen, each - 0.05);
				const high = (across_ * 9) / 16;
				const top = back - 0.09;
				put(
					dark,
					() =>
						block(
							dark,
							[-across_ / 2 - 0.012, top - high - 0.024, skin - 0.008],
							[across_ / 2 + 0.012, top, skin + 0.004],
							0.003,
							["+z"],
						),
					to(0, 0),
				);
				put(
					glow,
					() =>
						block(
							glow,
							[-across_ / 2, top - high - 0.012, skin - 0.0095],
							[across_ / 2, top - 0.012, skin - 0.004],
							0,
							["+z"],
						),
					to(0, 0),
				);
			}
			// The table lies in the back, or stands out level from two arms.
			const at = 0.26;
			if (table === "shut")
				put(
					board,
					() =>
						block(
							board,
							[-wide / 2, at - 0.02, skin - 0.017],
							[wide / 2, at + 0.215, skin + 0.004],
							0.006,
							["+z"],
						),
					to(0, 0),
				);
			if (table === "open") {
				const [, up, far] = to(0, 0)([0, at, skin]);
				block(
					board,
					[x - wide / 2, up - 0.018, far - 0.33],
					[x + wide / 2, up, far - 0.07],
					0.006,
				);
				for (const s of [-1, 1])
					block(
						metal,
						[x + s * (wide / 2 - 0.02) - 0.006, up - 0.034, far - 0.24],
						[x + s * (wide / 2 - 0.02) + 0.006, up - 0.017, far + 0.014],
						0.002,
					);
			}
			// A pocket for what there is to read.
			put(
				soft,
				() =>
					block(
						soft,
						[-wide / 2, 0.02, skin - 0.022],
						[wide / 2, 0.2, skin + 0.004],
						0.007,
						["+z"],
					),
				to(0, 0),
			);
			if (rest === "calves")
				cushion(
					soft,
					[each - 0.03, 0.055, 0.3],
					inOrder(
						stoodUp(0.3),
						moved(0, -0.3, 0),
						leant(-0.22 - 0.7 * recline, [0, 0, 0]),
						moved(x, under + 0.05, front - 0.03),
					),
					{ round: 0.02, crown: 0.01, steps: 2 },
				);
		}

		// Its arms, from the backs on; those at the ends go down to what bears it.
		const high = seat + ARM;
		const tail = hinge[2] - 0.02;
		for (let i = 0; i <= across; i++) {
			const x = -half + arm / 2 + i * step;
			const own = arm - 0.008;
			const end = i === 0 || i === across;
			const [a, b] = [x - own / 2, x + own / 2];
			const deep = arms === "slim" ? 0.036 : 0.05;
			block(pad, [a, high - deep, tail], [b, high, front - 0.05], 0.01);
			if (end || arms === "broad")
				block(
					hard,
					[a + 0.004, under - 0.06, tail + 0.01],
					[b - 0.004, high - deep + 0.002, front - 0.075],
					0.008,
				);
			else
				block(
					hard,
					[a + 0.008, under, tail + 0.01],
					[b - 0.008, high - deep + 0.002, tail + 0.075],
					0.005,
				);
		}

		// What bears it all: two tubes from side to side, on legs or on one foot.
		const beam = under - 0.028;
		for (const z of [-0.13, 0.12])
			post(
				metal,
				[-half + 0.01, beam, z],
				[half - 0.01, beam, z],
				[0.045, 0.045],
				{ sides: 8, bevel: 0 },
			);
		if (foot === "legs") {
			const far = across > 1 ? half - step * 0.55 : half * 0.4;
			for (const x of [-far, far]) {
				post(metal, [x, 0.02, 0.17], [x, beam, 0.12], [0.034, 0.034], {
					sides: 8,
					bevel: 0,
				});
				post(metal, [x, 0.02, -0.2], [x, beam, 0.1], [0.03, 0.03], {
					sides: 8,
					bevel: 0,
				});
				block(metal, [x - 0.022, 0, -0.24], [x + 0.022, 0.024, 0.21], 0.004);
			}
		} else {
			block(hard, [-half * 0.55, 0.05, -0.15], [half * 0.55, beam, 0.13], 0.02);
			boxed(
				metal,
				cornered(half * 1.3, 0.36, 0.05, 3),
				rounds([
					[-0.02, 0],
					[0, 0.004, 0.004],
					[0, 0.04, 0.01],
					[-0.04, 0.055],
				]),
			);
		}
		if (rest === "bar") {
			const z = -front - 0.06;
			post(
				metal,
				[-half + 0.06, 0.17, z],
				[half - 0.06, 0.17, z],
				[0.03, 0.03],
				{
					sides: 8,
					bevel: 0,
				},
			);
			for (const x of [-half + 0.08, half - 0.08])
				post(metal, [x, beam, -0.13], [x, 0.17, z], [0.018, 0.018], {
					sides: 6,
					bevel: 0,
				});
		}

		const flat = flatOf(each, DEEP);
		return {
			parts: partsOf([
				["cushions", cover, soft],
				["heads", cover, heads],
				["linen", linen === "none" ? cover : linen, cloth],
				["shells", shell, hard],
				["arms", arms === "slim" ? "dark-plastic" : "shell", pad],
				["frame", "alu", metal],
				["tables", shell === "dark-plastic" ? "grey-body" : shell, board],
				["screens", "black-glass", dark],
				["pictures", "lit-navy", glow],
			]),
			spots: {
				seat: {
					at: [places[0]!, seat, 0] as const,
					wide: flat.wide,
					deep: flat.deep,
				},
			},
			seats: places.map((x) => [x, seat, 0] as const),
		};
	},
});
