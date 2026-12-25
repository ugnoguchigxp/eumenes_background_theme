import {
	bent,
	block,
	boxed,
	cornered,
	plate,
	post,
	rounds,
	solid,
	type Flat,
	type Solid,
} from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import {
	cloths,
	combed,
	cushion,
	moved,
	partsOf,
	pillow,
	put,
	stoodUp,
	inOrder,
	type To,
} from "./kit/soft";
import { alike, seatsOf, thing } from "./kit/thing";
import { finishes, grains } from "./kit/woods";

/** How thick its boards are, and the posts at its corners. */
const BOARD = 0.026;
const POST = 0.056;
/** How high the posts go that a canopy hangs on, and how far that hangs down. */
const TALL = 1.98;
const HANGS = 0.24;
/** How thick what lies on its mattress is; and how far a quilt hangs down beside that. */
const LIES = { quilt: 0.045, tucked: 0.014, folded: 0, sheet: 0 };
const DOWN = 0.24;
/** Turned so that what was along x is along z: its front looks at +x. */
const aside: To = ([x, y, z]) => [z, y, -x];

export const bed = thing({
	means:
		"A bed for one or two, made up. One gets in at its long side, and that is its front: whoever sits on it sits on that edge",
	values: {
		wide: {
			means: "how wide its mattress is: 0.97 for one, 1.4 or more for two",
			usual: 0.97,
			least: 0.7,
			most: 2,
		},
		long: {
			means:
				"how long its mattress is: a little longer than whoever lies in it",
			usual: 1.95,
			least: 1.2,
			most: 2.2,
		},
		seat: {
			means: "how high one sits and lies on it",
			usual: 0.46,
			least: 0.24,
			most: 0.7,
		},
		headboard: {
			means:
				"what stands at its head: one board, one with an arched top, upright bars, a pad, or nothing",
			usual: "board",
			of: ["board", "arched", "bars", "padded", "none"],
		},
		headrise: {
			means: "how far that goes up over where one lies",
			usual: 0.48,
			least: 0.2,
			most: 0.9,
		},
		footboard: {
			means: "what stands at its feet: a low board, or nothing",
			usual: "low",
			of: ["low", "none"],
		},
		posts: {
			means:
				"what goes up at its corners: nothing, four tall posts, or a canopy on them as for a king or a princess",
			usual: "none",
			of: ["none", "tall", "canopy"],
		},
		stands: {
			means:
				"what it stands on: legs, a box down to the floor, or that with drawers in its front",
			usual: "legs",
			of: ["legs", "box", "drawers"],
		},
		bedding: {
			means:
				"how it is made up: with a quilt that hangs over its sides, with a blanket tucked in all round, with the quilt folded at its feet, or with a sheet alone",
			usual: "quilt",
			of: ["quilt", "tucked", "folded", "sheet"],
		},
		headside: {
			means: "at which end its head is, for whoever stands before it",
			usual: "right",
			of: ["right", "left"],
		},
		fabric: {
			means: "what its quilt, its pad and its canopy are of",
			usual: "nap-blue",
			of: cloths,
		},
		wood: {
			means: "what wood it is of, or what that is painted with",
			usual: "oak",
			of: finishes,
		},
	},
	make(
		{
			wide,
			long,
			seat,
			headboard,
			headrise,
			footboard,
			posts,
			stands,
			bedding,
			headside,
			fabric,
			wood,
		},
		chance,
	) {
		const [x, z] = [long / 2, wide / 2];
		/** How high its mattress is, how thick, and where the rails round it end above and below. */
		const top = seat - LIES[bedding];
		const thick = Math.min(0.2, top * 0.55);
		const rail = top - thick * 0.45;
		const under = stands === "legs" ? Math.max(0, rail - 0.15) : 0;
		const low = under < 0.03 ? 0 : under;
		const [level, upright, inward] = [solid(), solid(), solid()];
		const [sheet, linen, quilt, metal] = [solid(), solid(), solid(), solid()];
		/** How far out its boards are all round. */
		const [ox, oz] = [x + 0.012 + BOARD, z + 0.012 + BOARD];
		/** Its front: all of it is turned half round at the end, if its head is to be at the other side. */
		const f = headside === "right" ? 1 : -1;

		// Its frame.
		for (const g of [-1, 1])
			block(level, [-ox, low, g * oz], [ox, rail, g * (oz - BOARD)], 0.004);
		for (const g of [-1, 1])
			block(
				inward,
				[g * ox, low, 0.002 - oz],
				[g * (ox - BOARD), rail - 0.001, oz - 0.002],
				0.004,
			);
		block(
			inward,
			[-x - 0.014, top - thick - 0.02, -z - 0.014],
			[x + 0.014, top - thick, z + 0.014],
		);
		if (stands === "drawers") {
			const [from, to] = [0.05, rail - 0.05];
			const each = (2 * ox - 0.1) / 2;
			if (to - from > 0.06)
				for (const g of [-1, 1]) {
					const middle = (g * each) / 2;
					block(
						level,
						[middle - each / 2 + 0.012, from, f * (oz - 0.004)],
						[middle + each / 2 - 0.012, to, f * (oz + 0.014)],
						0.004,
					);
					for (const s of [-1, 1])
						post(
							metal,
							[middle + s * each * 0.26, mix(from, to, 0.62), f * (oz + 0.01)],
							[middle + s * each * 0.26, mix(from, to, 0.62), f * (oz + 0.036)],
							[0.012, 0.022],
						);
				}
		}

		// What stands at its corners and its ends.
		const topped = headboard === "none" ? 0 : seat + headrise;
		const foot = footboard === "none" ? 0 : Math.max(rail, seat + 0.07);
		const tall = posts === "none" ? 0 : TALL;
		const own = POST / 2;
		// (They stand out a little: no two boards end in one plane.)
		const [px, pz] = [ox - own + 0.006, oz - own + 0.006];
		for (const [g, end] of [
			[1, topped],
			[-1, foot],
		] as const) {
			const high = Math.max(tall, end && end - 0.02, low ? rail + 0.012 : 0);
			if (!high) continue;
			for (const s of [-1, 1])
				block(
					upright,
					[g * px - own, 0, s * pz - own],
					[g * px + own, high, s * pz + own],
					0.006,
				);
		}
		/** A board across it at one end, from one height to another. */
		const boards = (g: number, from: number, to: number, slim = 0) =>
			block(
				inward,
				[g * (px - BOARD / 2 + slim), from, -pz],
				[g * (px + BOARD / 2 - slim), to, pz],
				0.003,
			);
		/** What closes it above lies over its posts. */
		const cap = (g: number, high: number) =>
			block(
				inward,
				[g * (px - 0.034), high - 0.028, -oz - 0.006],
				[g * (px + 0.034), high, oz + 0.006],
				0.006,
			);
		if (foot) {
			boards(-1, rail - 0.02, foot - 0.02);
			if (!tall) cap(-1, foot);
			else boards(-1, foot - 0.045, foot, -0.006);
		}
		const free = topped - 0.02;
		if (topped && headboard !== "arched" && headboard !== "padded") {
			if (tall) boards(1, topped - 0.05, topped, -0.006);
			else cap(1, topped);
		}
		if (headboard === "board") boards(1, rail - 0.02, free);
		if (headboard === "bars") {
			boards(1, rail - 0.02, seat + 0.05);
			const many = Math.max(4, Math.round((2 * pz) / 0.11));
			for (let i = 1; i < many; i++) {
				const at = -pz + (2 * pz * i) / many;
				post(upright, [px, seat + 0.04, at], [px, free, at], [0.02, 0.02], {
					sides: 8,
					bevel: 0,
				});
			}
		}
		if (headboard === "arched") {
			const steps = 18;
			const bow = Math.min(0.55 * headrise, 0.4 * wide);
			const side = topped - 0.02 - bow;
			const outline: Flat[] = [
				[-pz, rail - 0.02],
				[pz, rail - 0.02],
				...Array.from({ length: steps + 1 }, (_, i): Flat => {
					const turn = (i / steps) * Math.PI;
					return [pz * Math.cos(turn), side + (bow + 0.02) * Math.sin(turn)];
				}),
			];
			plate(inward, outline, "x", [px - BOARD / 2, px + BOARD / 2]);
		}
		if (headboard === "padded") {
			boards(1, rail - 0.02, topped - 0.012, 0.004);
			const [from, high] = [seat - 0.06, topped - seat + 0.06];
			const many = wide > 1.25 ? 2 : 1;
			const each = (2 * pz) / many;
			for (let i = 0; i < many; i++)
				cushion(
					quilt,
					[each - 0.004, 0.07, high],
					inOrder(
						stoodUp(high),
						moved(((i + 0.5) / many - 0.5) * 2 * pz, 0, 0),
						// (Its face looks towards the foot of the bed.)
						([a, b, c]) => [px - c, b + from, a],
					),
					{ round: 0.024, crown: 0.012 },
				);
		}

		// Its mattress, and what lies on that.
		cushion(sheet, [2 * x, thick, 2 * z], moved(0, top - thick, 0), {
			round: 0.045,
			crown: 0.001,
		});
		/** Where its pillows end, and what covers it begins. */
		const deep = Math.min(0.42, 0.24 * long);
		const from = x - deep - 0.1;
		const near = headboard === "padded" ? 0.075 : 0.03;
		const heads = wide > 1.25 ? 2 : 1;
		const room = (wide - 0.06) / heads;
		for (let i = 0; i < heads; i++) {
			const tilt = 0.1;
			pillow(
				linen,
				[Math.min(0.68, room - 0.04), 0.13, deep],
				inOrder(
					([a, b, c]) => [a, b + tilt * (c / deep + 0.5) * 0.4, c],
					aside,
					moved(
						x - near - deep / 2,
						top - 0.019,
						((i + 0.5) / heads - 0.5) * (wide - 0.06),
					),
				),
			);
		}
		const phase = chance() * 6;
		/** Cloth over it from its foot to `to`, so thick, that goes so far out over its sides and its end, and so far down. */
		const cloth = (
			out: Solid,
			to: number,
			high: number,
			over: number,
			end: number,
			down: number,
			wave: number,
		) => {
			const [a, b] = [-x - end, to];
			const [w, d] = [b - a, 2 * (z + over)];
			const r = 0.035;
			const half = Math.min(w, d) / 2;
			put(
				out,
				() =>
					boxed(
						out,
						combed(cornered(w, d, 0.05, 3), 0.09),
						rounds([
							[-0.02, high - down + 0.012],
							[-0.006, high - down, 0.006],
							[0, high - 0.6 * down],
							[0, high - 0.3 * down],
							[0, high - 0.006, r],
							[-Math.min(0.14, half * 0.4), high],
							[-half * 0.5, high],
						]),
					),
				([px, y, pz]) => {
					// (It waves more, the further it hangs down.)
					const free = gently((high - y) / down - 0.1);
					const way = px * 17 + phase + Math.sin(px * 5 + pz) * 1.4;
					const swing = wave * free * Math.sin(way + (pz > 0 ? 0 : 2));
					const beyond = Math.abs(pz) > d / 2 - 0.03;
					return [
						px + (a + b) / 2,
						y,
						beyond ? pz + Math.sign(pz) * swing : pz,
					];
				},
			);
		};
		const [side, end] = [0.012 + BOARD + 0.022, foot || tall ? -0.012 : 0.07];
		if (bedding === "quilt") {
			// (None of it lies on the floor, nor before the drawers.)
			const down =
				stands === "drawers"
					? seat - rail + 0.035
					: Math.min(DOWN, seat - 0.05);
			cloth(quilt, from, seat, side, end, down, 0.013);
			cloth(
				linen,
				from + 0.012,
				seat + 0.006,
				// (It is bent at other places than the quilt under it.)
				side + 0.012,
				-(from + x) + 0.2,
				down * 0.9,
				0.013,
			);
		}
		if (bedding === "tucked") {
			cloth(quilt, from, seat, 0.006, -0.008, thick * 0.5, 0);
			cloth(
				linen,
				from + 0.012,
				seat + 0.005,
				0.009,
				-(from + x) + 0.2,
				thick * 0.5,
				0,
			);
		}
		if (bedding === "folded") {
			const far = 0.3 * long;
			for (const [i, less] of [0, 0.012, 0.004].entries())
				cushion(
					quilt,
					[far - less * 2, 0.055, wide + 0.03 - less * 2],
					moved(-x + far / 2 + 0.02 + less, top - 0.004 + i * 0.048, 0),
					{ round: 0.026, crown: 0.006 },
				);
		}

		// A roof of cloth over all of it.
		if (tall) {
			const high = tall + 0.03;
			for (const g of [-1, 1]) {
				block(
					level,
					[-ox, tall - 0.01, g * oz],
					[ox, high, g * (oz - POST)],
					0.004,
				);
				block(
					inward,
					[g * ox, tall - 0.009, 0.004 - oz],
					[g * (ox - POST), high - 0.001, oz - 0.004],
					0.004,
				);
			}
			if (posts === "canopy") {
				const [w, d] = [2 * ox + 0.05, 2 * oz + 0.05];
				put(
					quilt,
					() =>
						boxed(
							quilt,
							combed(cornered(w, d, 0.03, 3), 0.06),
							rounds([
								[-0.2, high + 0.002],
								[-0.014, high + 0.002],
								[-0.012, high - HANGS],
								[0, high - HANGS],
								[0, high - HANGS / 2],
								[0, high + 0.02, 0.02],
								[-0.16, high + 0.05],
								[-0.4 * d, high + 0.06],
							]),
						),
					([px, y, pz]) => {
						const free = gently((high - y) / HANGS);
						const round = px * 26 + pz * 26;
						const swing = 0.012 * free * Math.sin(round + phase);
						const [fx, fz] = [
							Math.abs(px) > w / 2 - 0.02 ? Math.sign(px) : 0,
							Math.abs(pz) > d / 2 - 0.02 ? Math.sign(pz) : 0,
						];
						return [px + fx * swing, y, pz + fz * swing];
					},
				);
			}
		}

		if (f < 0)
			for (const own of [level, upright, inward, sheet, linen, quilt, metal])
				bent(own, ([a, b, c]) => [-a, b, -c]);
		/** From where to where along it nothing else lies. */
		const [free0, free1] = [
			(bedding === "folded" ? 0.32 * long : 0.06) - x,
			from - 0.02,
		];
		return {
			parts: partsOf([
				["rails", wood, level],
				["posts", grains[wood].up, upright],
				["boards", grains[wood].in, inward],
				["mattress", "quilt", sheet],
				["pillows", "sheet", linen],
				["quilt", fabric, quilt],
				["knobs", "black-steel", metal],
			]),
			grips: {
				both: alike({ palm: [ox, mix(low, rail, 0.5), 0], into: [-1, 0, 0] }),
			},
			spots: { seat: { at: [0, seat, 0], wide: 0.3, deep: 0.3 } },
			seats: seatsOf(free1 - free0, seat, oz).map(([a, b, c]) => [
				f * (a + (free0 + free1) / 2),
				b,
				c,
			]),
		};
	},
});
