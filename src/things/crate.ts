import { block, solid, type V } from "../algorithms/solid";
import { partsOf } from "./kit/soft";
import { alike, thing } from "./kit/thing";
import { grains } from "./kit/woods";

/** How thick the boards of a wooden one are, and the battens over them. */
const BOARD = 0.018;
const BATTEN = 0.022;

export const crate = thing({
	means:
		"A box that goods are carried in: of boards, of boards with gaps between them, of cardboard, or a box of plastic that is used again",
	values: {
		wide: { means: "how wide it is", usual: 0.6, least: 0.25, most: 1.4 },
		deep: { means: "how deep it is", usual: 0.45, least: 0.2, most: 1.2 },
		high: { means: "how high it is", usual: 0.45, least: 0.15, most: 1.4 },
		kind: {
			means: "what it is like",
			usual: "boards",
			of: ["boards", "slats", "carton", "plastic"],
		},
		stuff: {
			means:
				"what one of boards or of plastic is of; cardboard stays cardboard",
			usual: "usual",
			of: ["usual", "oak", "cedar", "beech", "blue-plastic", "green-plastic"],
		},
	},
	make({ wide, deep, high, kind, stuff }) {
		const [body, over, dark] = [solid(), solid(), solid()];
		/** The same of boards that lie from front to back, and battens that stand upright. */
		const [sides, ends, posts] = [solid(), solid(), solid()];
		const [x, z] = [wide / 2, deep / 2];
		const batten = Math.min(0.075, wide / 5, high / 4);
		const wooden = kind === "boards" || kind === "slats";
		if (wooden) {
			const inset = BATTEN;
			const [a, c] = [x - inset, z - inset];
			const gap = kind === "slats" ? 0.035 : 0.003;
			const rows = Math.max(2, Math.round((high - 0.04) / 0.14));
			const each = (high - 0.02 + gap) / rows;
			for (let i = 0; i < rows; i++) {
				const [low, top] = [0.01 + i * each, 0.01 + (i + 1) * each - gap];
				for (const s of [-1, 1]) {
					block(body, [-a, low, s * c], [a, top, s * (c - BOARD)], 0.002);
					block(
						sides,
						[s * a, low, -c + BOARD],
						[s * (a - BOARD), top, c - BOARD],
						0.002,
					);
				}
			}
			const lids = Math.max(2, Math.round((2 * c) / 0.15));
			const own = (2 * c) / lids;
			for (const [low, top] of [
				[0.01, 0.01 + BOARD],
				[high - 0.01 - BOARD, high - 0.01],
			] as const)
				for (let i = 0; i < lids; i++)
					block(
						body,
						[-a + 0.001, low, -c + i * own],
						[a - 0.001, top, -c + (i + 1) * own],
						0.0015,
					);
			if (kind === "slats")
				block(
					dark,
					[-a + BOARD * 2, 0.05, -c + BOARD * 2],
					[a - BOARD * 2, high - 0.07, c - BOARD * 2],
					0.01,
				);
			// Battens at each corner and round its top and its foot.
			for (const sx of [-1, 1])
				for (const sz of [-1, 1]) {
					block(
						posts,
						[sx * x, 0, sz * z],
						[sx * (x - batten), high, sz * c],
						0.003,
					);
					block(
						posts,
						[sx * x, 0, sz * c],
						[sx * a, high, sz * Math.max(0.01, c - batten)],
						0.003,
					);
				}
			for (const s of [-1, 1])
				for (const [low, top] of [
					[0, batten],
					[high - batten, high],
				] as const) {
					block(
						over,
						[-x + batten, low, s * z * 0.999],
						[x - batten, top, s * c],
						0.003,
					);
					block(
						ends,
						[s * x * 0.999, low, -c + batten],
						[s * a, top, c - batten],
						0.003,
					);
				}
		} else if (kind === "carton") {
			block(body, [-x, 0, -z], [x, high - 0.001, z], 0.004);
			// (The tape over its lid goes down a little on both sides.)
			const t = 0.024;
			block(over, [-x, high - 0.09, -t], [x, high, t], 0.0005);
		} else {
			const lip = 0.045;
			const taper = 0.014;
			block(
				body,
				[-x + taper, 0, -z + taper],
				[x - taper, high - lip + 0.01, z - taper],
				0.012,
			);
			block(body, [-x, high - lip, -z], [x, high, z], 0.008);
			const ribs = Math.max(2, Math.round(wide / 0.12));
			for (const s of [-1, 1]) {
				for (let i = 0; i <= ribs; i++) {
					const at = (i / ribs - 0.5) * (wide - 2 * taper - 0.04);
					block(
						body,
						[at - 0.006, 0.03, s * (z - taper - 0.002)],
						[at + 0.006, high - lip + 0.004, s * (z - 0.002)],
						0.002,
					);
				}
				// Where the hands go in.
				block(
					dark,
					[s * (x - taper - 0.004), high - lip - 0.055, -0.055],
					[s * (x - taper + 0.0015), high - lip - 0.02, 0.055],
					0,
				);
			}
		}
		const usual = {
			boards: "beech",
			slats: "cedar",
			carton: "kraft",
			plastic: "blue-plastic",
		} as const;
		const isWood = stuff === "oak" || stuff === "cedar" || stuff === "beech";
		const own =
			kind !== "carton" && stuff !== "usual" && isWood === wooden
				? stuff
				: usual[kind];
		/** Both hands are on the uppermost batten, on the cardboard or under the rim. */
		const palm: V = {
			boards: [x * 0.999, high - batten / 2, 0] as const,
			slats: [x * 0.999, high - batten / 2, 0] as const,
			carton: [x, high / 2, 0] as const,
			plastic: [x, high - 0.022, 0] as const,
		}[kind];
		const grain =
			own === "beech" || own === "oak" || own === "cedar"
				? grains[own]
				: { up: own, in: own };
		return {
			parts: partsOf([
				["box", own, body],
				["battens", kind === "carton" ? "card" : own, over],
				["sides", grain.in, sides],
				["ends", grain.in, ends],
				["posts", grain.up, posts],
				["inside", kind === "slats" ? "sack" : "well", dark],
			]),
			...(wide <= 0.7 && {
				grips: { both: alike({ palm, into: [-1, 0, 0] }) },
			}),
			spots: {
				top: {
					at: [0, wooden ? high - 0.01 : high, 0] as const,
					wide: wide * 0.6,
					deep: deep * 0.6,
				},
			},
		};
	},
});
