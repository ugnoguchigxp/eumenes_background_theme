import {
	bent,
	boxed,
	cornered,
	meshOf,
	post,
	rounds,
	solid,
	type V,
} from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import { alike, thing } from "./kit/thing";
import { grains, woods } from "./kit/woods";

/** How far its back leans, as a share of how far that goes up; and metres that there is of it above a seat at the least. */
const LEANS = 0.16;
const BACK = 0.26;

export const chair = thing({
	means: "A wooden chair with a back, to sit on",
	values: {
		high: {
			means: "how high all of it is, to the top of its back",
			usual: 0.84,
			least: 0.62,
			most: 1.1,
		},
		seat: {
			means:
				"how high its seat is: a quarter of the height of whoever sits on it",
			usual: 0.42,
			least: 0.26,
			most: 0.52,
		},
		wide: {
			means: "how wide its seat is",
			usual: 0.4,
			least: 0.32,
			most: 0.5,
		},
		back: {
			means:
				"what its back is of: bars that go up, bars that go across, or one board",
			usual: "upright",
			of: ["upright", "across", "board"],
		},
		wood: { means: "what wood it is of", usual: "oak", of: woods },
	},
	make({ high, seat, wide, back, wood }) {
		// (A low chair has a low seat, whatever is asked for.)
		const top = Math.min(seat, high - BACK);
		const thick = 0.026;
		const under = top - thick;
		const deep = wide * 0.98;
		const [x, z] = [wide / 2 - 0.026, deep / 2 - 0.026];
		const board = solid();
		boxed(
			board,
			cornered(wide, deep, wide * 0.09, 5),
			rounds([
				[-0.008, under],
				[0, under, 0.006],
				[0, top, 0.008],
				[-0.04, top],
			]),
		);
		/** Where its back is at a height: it leans from the seat on. */
		const at = (side: number, up: number): V => [
			side,
			up,
			-z - LEANS * Math.max(0, up - top) ** 1.15,
		];
		const [standing, across] = [solid(), solid()];
		for (const g of [-1, 1]) {
			post(standing, [g * x, 0, z], [g * x, under + 0.004, z], [0.026, 0.036]);
			const first = standing.position.length / 3;
			// (In pieces, for it bends where the back begins.)
			for (const [a, b, thin] of [
				[0, top, 0.034],
				[top, mix(top, high, 0.5), 0.034],
				[mix(top, high, 0.5), high, 0.03],
			] as const)
				post(standing, [0, a, 0], [0, b, 0], [thin, thin], { bevel: 0 });
			bent(
				standing,
				([px, py, pz]): V => {
					const [ox, oy, oz] = at(g * x, py);
					return [px + ox, oy, pz + oz];
				},
				first,
			);
			for (const [from, to, up] of [
				[[g * x, 0, -z], [g * x, 0, z], 0.36],
			] as const)
				post(
					across,
					[from[0], up * top, from[2]],
					[to[0], up * top, to[2]],
					[0.018, 0.018],
					{ sides: 8, bevel: 0 },
				);
		}
		post(across, [-x, 0.5 * top, z], [x, 0.5 * top, z], [0.018, 0.018], {
			sides: 8,
			bevel: 0,
		});
		/** A board between the posts of its back, from one height to another. */
		const rail = (from: number, to: number) => {
			const first = across.position.length / 3;
			boxed(
				across,
				cornered(2 * x, 0.018, 0.004, 2),
				rounds([
					[-0.002, from],
					[0, from + 0.002],
					[0, mix(from, to, 0.5)],
					[0, to - 0.002],
					[-0.002, to],
				]),
			);
			bent(across, ([px, py, pz]): V => [px, py, pz + at(0, py)[2]], first);
		};
		const room = high - top;
		rail(high - 0.2 * room - 0.012, high - 0.012);
		if (back === "across")
			for (const share of [0.28, 0.54])
				rail(top + share * room, top + (share + 0.13) * room);
		if (back === "board") rail(top + 0.2 * room, high - 0.2 * room - 0.012);
		if (back === "upright") {
			rail(top + 0.12 * room, top + 0.2 * room);
			for (const share of [-0.6, -0.2, 0.2, 0.6]) {
				const [low, up] = [top + 0.18 * room, high - 0.18 * room - 0.012];
				post(standing, at(share * x, low), at(share * x, up), [0.016, 0.016], {
					sides: 8,
					bevel: 0,
				});
			}
		}
		return {
			parts: [
				{ name: "seat", stuff: wood, shape: meshOf(board) },
				{ name: "posts", stuff: grains[wood].up, shape: meshOf(standing) },
				{ name: "rails", stuff: wood, shape: meshOf(across) },
			],
			grips: {
				both: alike({ palm: [wide / 2, top - thick / 2, 0], into: [-1, 0, 0] }),
			},
			spots: {
				seat: { at: [0, top, 0], wide: wide * 0.6, deep: deep * 0.6 },
			},
		};
	},
});
