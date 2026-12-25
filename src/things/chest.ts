import { block, meshOf, plate, solid, type Flat } from "../algorithms/solid";
import { alike, thing, type Part } from "./kit/thing";
import { grains, woods, type Wood } from "./kit/woods";
import type { StuffName } from "../parts/household/kinds";

/** How thick its boards are, how far it stands over the floor, and how far its lid stands over the case. */
const BOARD = 0.015;
const FOOT = 0.012;
const OVER = 0.008;
/** How thick an iron band is, and half as wide. */
const BAND = [0.002, 0.014] as const;

/** What it may be of besides wood; that is seen in the grain of none. */
const others = {
	lacquer: "lacquer",
	"lacquer-red": "lacquer-red",
	gold: "gold",
	silver: "nickel",
	lead: "lead",
} as const satisfies Record<string, StuffName>;
type Other = keyof typeof others;

export const chest = thing({
	means: "A chest with a lid that opens, to keep things in",
	values: {
		wide: {
			means: "how long it is from side to side, without its handles",
			usual: 0.6,
			least: 0.25,
			most: 1.1,
		},
		deep: {
			means: "how long it is from front to back",
			usual: 0.36,
			least: 0.18,
			most: 0.6,
		},
		high: {
			means: "how high, its lid shut",
			usual: 0.4,
			least: 0.16,
			most: 0.7,
		},
		lid: {
			means: "what its lid is like",
			usual: "flat",
			of: ["flat", "round"],
		},
		bands: {
			means: "whether bands of iron go round it",
			usual: "none",
			of: ["none", "iron"],
		},
		stuff: {
			means: "what wood it is of, or black or red lacquer, or what metal",
			usual: "oak",
			of: [...woods, ...(Object.keys(others) as Other[])],
		},
	},
	make({ wide, deep, high, lid, bands, stuff: of }) {
		const stuff = of in others ? others[of as Other] : (of as Wood);
		const turned = of in others ? stuff : grains[of as Wood].in;
		// The lid stands over the case, and the bands over both.
		const band = bands === "iron" ? BAND[0] : 0;
		const out = deep / 2 - band;
		const [x, z] = [wide / 2 - OVER, out - OVER];
		const rise = lid === "round" ? Math.min(z * 0.7, high * 0.38) : 0;
		const top = high - band - (rise ? rise + 0.012 : 0.019);
		const shut = top + 0.001;
		/** The lid from its back over to its front, as [z, y], `more` metres out from its face. */
		const over = (more: number): Flat[] => [
			[-out - more, shut],
			...(rise
				? Array.from({ length: 17 }, (_, i): Flat => {
						const turn = (i / 16 - 0.5) * Math.PI;
						return [
							Math.sin(turn) * (out + more),
							high - band - rise + Math.cos(turn) * (rise + more),
						];
					})
				: [-1, 1].map((s): Flat => [s * (out + more), high - band + more])),
			[out + more, shut],
		];
		const [box, ends, cover, under] = [solid(), solid(), solid(), solid()];
		const [low, upper] = [solid(), solid()];
		const many = Math.max(1, Math.round((top - FOOT) / 0.12));
		const tall = (top - FOOT) / many;
		for (const s of [-1, 1]) {
			for (let k = 0; k < many; k++) {
				const from = FOOT + k * tall;
				// (A hair's breadth between one board and the next.)
				const to = from + tall - (k < many - 1 ? 0.0008 : 0);
				block(box, [-x, from, s * z], [x, to, s * (z - BOARD)], 0.002);
				// (Those at the ends stand back a little between the others.)
				block(
					ends,
					[s * (x - 0.002), from, 0.013 - z],
					[s * (x - BOARD), to, z - 0.013],
					0.001,
					["-z", "+z"],
				);
			}
			const foot = s * x * 0.82;
			block(
				ends,
				[foot - 0.02, 0, 0.004 - z],
				[foot + 0.02, FOOT + 0.003, z - 0.004],
				0.0015,
				["+y"],
			);
			// What holds the lid together: two ends under a round one, two battens under a flat one.
			if (rise)
				plate(
					under,
					over(-BOARD),
					"x",
					s < 0 ? [-x, BOARD - x] : [x - BOARD, x],
				);
			else
				block(
					under,
					[s * x * 0.62 - 0.016, top - 0.012, 0.04 - z],
					[s * x * 0.62 + 0.016, shut, z - 0.04],
					0.0012,
					["+y"],
				);
			if (!band) continue;
			const at = s * x * 0.6;
			for (const w of [-1, 1])
				block(
					low,
					[at - BAND[1], FOOT, w * z],
					[at + BAND[1], top, w * (z + band)],
					0.0006,
					[w < 0 ? "+z" : "-z"],
				);
			plate(upper, [...over(band), ...over(0).toReversed()], "x", [
				at - BAND[1],
				at + BAND[1],
			]);
		}
		const floor = FOOT + 0.014;
		block(
			box,
			[BOARD - x, FOOT + 0.002, BOARD - z],
			[x - BOARD, floor, z - BOARD],
			0,
			["-x", "+x", "-z", "+z"],
		);
		if (rise)
			plate(cover, [...over(0), ...over(-BOARD).toReversed()], "x", [
				-wide / 2,
				wide / 2,
			]);
		else
			block(
				cover,
				[-wide / 2, shut, -out],
				[wide / 2, high - band, out],
				0.003,
			);
		const [held, long] = [FOOT + (top - FOOT) * 0.66, Math.min(0.06, z * 0.45)];
		for (const s of [-1, 1])
			block(
				ends,
				[s * (x - 0.004), held, -long],
				[s * (x + 0.024), held + 0.024, long],
				0.004,
				[s < 0 ? "+x" : "-x"],
			);
		const iron: Part[] = band
			? [
					{ name: "bands", stuff: "iron", shape: meshOf(low) },
					{ name: "lid-bands", stuff: "iron", shape: meshOf(upper), on: "lid" },
				]
			: [];
		return {
			parts: [
				{ name: "case", stuff, shape: meshOf(box) },
				{ name: "ends", stuff: turned, shape: meshOf(ends) },
				{ name: "lid", stuff, shape: meshOf(cover), on: "lid" },
				{ name: "battens", stuff: turned, shape: meshOf(under), on: "lid" },
				...iron,
			],
			joints: [
				{
					name: "lid",
					// (Behind all of it, so that the lid can go over until it is flat.)
					at: [0, top, -deep / 2],
					turns: { about: [-1, 0, 0], most: 1.85 },
				},
			],
			grips: { both: alike({ palm: [x + 0.012, held, 0], into: [0, 1, 0] }) },
			spots: {
				inside: {
					at: [0, floor, 0],
					wide: (x - BOARD) * 2,
					deep: (z - BOARD) * 2,
					high: top - 0.012 - floor,
				},
			},
		};
	},
});
