import {
	block,
	boxed,
	cornered,
	line,
	post,
	rounds,
	solid,
	swept,
	type V,
} from "../algorithms/solid";
import { mix } from "../algorithms/vector";
import {
	covers,
	cushion,
	flatOf,
	leant,
	moved,
	partsOf,
	put,
	stoodUp,
	inOrder,
} from "./kit/soft";
import { alike, seatsOf, thing } from "./kit/thing";
import { finishes, grains } from "./kit/woods";

/** How thick each kind of seat is. */
const THICK = { board: 0.026, slats: 0.024, woven: 0.036, padded: 0.062 };
/** Of a padded one, how much of that is the board under it. */
const BASE = 0.022;
/** Metres from one leg to the next along it at the most, and from which width on it has rails under it like a bench. */
const SPAN = 1.45;
const BROAD = 0.7;
/** How thick a rung is at its ends, what goes along a bench instead, and a hoop. */
const RUNG = [0.018, 0.018] as const;
const BEAM = [0.024, 0.024] as const;
const HOOP = 0.022;
export const chair = thing({
	means:
		"Anything of wood to sit on with a frame: a dining chair, an armchair, a high chair for a counter, or, as wide as for two or more, a bench with a back or without",
	values: {
		seat: {
			means:
				"how high its seat is: a quarter of the height of whoever sits on it, and 0.65 to 0.8 at a counter",
			usual: 0.42,
			least: 0.26,
			most: 0.8,
		},
		wide: {
			means: "how wide its seat is: 0.4 for one, and about 0.5 more for each",
			usual: 0.4,
			least: 0.32,
			most: 2,
		},
		deep: {
			means: "how deep its seat is",
			usual: 0.39,
			least: 0.3,
			most: 0.6,
		},
		back: {
			means:
				"what its back is of: bars that go up, bars that go across, one board, a hoop with bars in it, a pad, or none at all",
			usual: "upright",
			of: ["upright", "across", "board", "hoop", "padded", "none"],
		},
		rise: {
			means: "how far its back goes up over its seat, if it has one",
			usual: 0.42,
			least: 0.2,
			most: 0.8,
		},
		lean: {
			means:
				"how far its back leans, as a share of how far it goes up; 0 is upright",
			usual: 0.16,
			least: 0,
			most: 0.35,
		},
		arms: {
			means: "what its arms are of, if it has any",
			usual: "none",
			of: ["none", "wood", "padded"],
		},
		top: {
			means:
				"what one sits on: one board, slats with gaps between them, woven cord, or a pad",
			usual: "board",
			of: ["board", "slats", "woven", "padded"],
		},
		stands: {
			means:
				"what it stands on: straight legs with rungs, legs that stand out, a board at each end, or a frame of metal at each end",
			usual: "rungs",
			of: ["rungs", "splayed", "panels", "runners"],
		},
		base: {
			means: "what the frames that it stands on are of, if it has any",
			usual: "black-steel",
			of: ["black-steel", "steel", "brass", "white-paint"],
		},
		wood: {
			means: "what wood it is of, or what that is painted with",
			usual: "oak",
			of: finishes,
		},
		cover: {
			means: "what its pads are covered with, if it has any",
			usual: "upholstery",
			of: covers,
		},
	},
	make(asked) {
		const { seat, wide, deep, back, rise, lean, arms } = asked;
		const { top, stands, base, wood, cover } = asked;
		const under = seat - THICK[top];
		const high = back === "none" ? seat : seat + rise;
		const [x, z] = [wide / 2 - 0.026, deep / 2 - 0.026];
		const broad = wide > BROAD;
		/** Where along it there are legs. */
		const legs = wide > SPAN ? [-x, 0, x] : [-x, x];
		/** Where its back is at a height: it leans from the seat on. */
		const at = (side: number, up: number): V => [
			side,
			up,
			-z - lean * Math.max(0, up - seat) ** 1.15,
		];
		const [standing, across, along] = [solid(), solid(), solid()];
		const [plane, cord, soft, steel] = [solid(), solid(), solid(), solid()];
		const slim = { sides: 8, bevel: 0 };

		// What one sits on.
		const slab = (from: number, to: number) =>
			boxed(
				plane,
				cornered(wide, deep, Math.min(wide, deep) * 0.09, 5),
				rounds([
					[-0.008, from],
					[0, from, 0.006],
					[0, to, 0.008],
					[-0.04, to],
				]),
			);
		/** How high it is at its middle, and how large the place there is. */
		let middle = { up: seat, wide: wide * 0.6, deep: deep * 0.6 };
		if (top === "board") slab(under, seat);
		if (top === "slats") {
			const many = 2 * Math.round(deep / 0.13) + 1;
			const gap = 0.011;
			const each = (deep + gap) / many;
			for (let i = 0; i < many; i++) {
				const from = -deep / 2 + i * each;
				block(
					plane,
					[-wide / 2, under, from],
					[wide / 2, seat, from + each - gap],
					0.003,
				);
			}
			middle = { ...middle, deep: (each - gap) * 0.8 };
		}
		if (top === "woven") {
			const dish = 0.008;
			const half = Math.min(wide, deep) / 2;
			boxed(
				cord,
				cornered(wide, deep, 0.03, 4),
				rounds([
					[-0.03, under],
					[0, under, 0.017],
					[0, seat, 0.017],
					[-0.035, seat, 0.03],
					[-0.6 * half, seat - dish],
					[-0.7 * half, seat - dish],
				]),
			);
			middle = {
				up: seat - dish,
				wide: wide - 1.24 * half,
				deep: 0.7 * half,
			};
		}
		if (top === "padded") {
			slab(under, under + BASE);
			const size = [wide - 0.006, THICK.padded - BASE, deep - 0.006] as const;
			cushion(soft, size, moved(0, under + BASE, 0));
			middle = { up: seat, ...flatOf(size[0], size[2]) };
		}

		// What it stands on.
		const upTo = under + 0.004;
		if (stands === "rungs") {
			for (const g of legs)
				post(standing, [g, 0, z], [g, upTo, z], [0.026, 0.036]);
			for (const g of legs)
				post(along, [g, 0.36 * seat, -z], [g, 0.36 * seat, z], RUNG, slim);
			if (broad)
				post(across, [-x, 0.36 * seat, 0], [x, 0.36 * seat, 0], BEAM, slim);
			else post(across, [-x, 0.5 * seat, z], [x, 0.5 * seat, z], RUNG, slim);
		}
		if (stands === "splayed") {
			const foot = 0.03;
			for (const g of legs)
				for (const s of [-1, 1]) {
					const [a, b] = [Math.sign(g), s * z * 0.84];
					put(
						standing,
						() => post(standing, [0, 0, 0], [0, upTo, 0], [0.02, 0.036]),
						// (Leant over without being tilted: so its foot lies flat on the floor.)
						([px, y, pz]) => {
							const out = 1 - y / upTo;
							return [
								px + g - a * 0.035 + a * (0.035 + foot) * out,
								y,
								pz + b + s * (0.16 * z + foot) * out,
							];
						},
					);
				}
		}
		if (stands === "panels") {
			for (const g of legs)
				block(
					standing,
					[g - 0.016, 0, -z * 0.94],
					[g + 0.016, upTo, z * 0.94],
					0.003,
				);
			block(
				across,
				[-x, 0.42 * under, -0.012],
				[x, 0.42 * under + 0.07, 0.012],
				0.002,
			);
		}
		if (stands === "runners")
			for (const g of legs) {
				const [a, b, bar] = [g - 0.016, g + 0.016, 0.014];
				block(steel, [a, 0, -z], [b, bar, z], 0.002);
				block(steel, [a, under - bar, -z], [b, under + 0.001, z], 0.002);
				for (const s of [-1, 1])
					block(
						steel,
						[a, bar / 2, s * z],
						[b, under - bar / 2, s * (z - bar)],
						0.002,
					);
			}
		// A foot rests on a bar, if it does not get to the floor.
		if (seat > 0.55 && stands !== "rungs") {
			const [own, far] =
				stands === "runners"
					? [steel, z - 0.007]
					: [across, stands === "panels" ? z * 0.9 : z];
			const reach = stands === "splayed" ? x + 0.004 : x;
			post(
				own,
				[-reach, 0.4 * seat, far],
				[reach, 0.4 * seat, far],
				RUNG,
				slim,
			);
		}
		// What is wide or has gaps lies on rails.
		if (broad || (top === "slats" && stands !== "runners")) {
			const low = under - 0.045;
			// (To the slats at the ends, and to the legs.)
			const far = stands === "panels" ? z * 0.9 : z - 0.004;
			for (const s of [-1, 1])
				block(
					across,
					[-x, low, s * z * 0.84 - 0.009],
					[x, under + 0.001, s * z * 0.84 + 0.009],
					0.002,
				);
			for (const g of legs)
				block(
					along,
					[g - 0.009, low + 0.002, -far],
					[g + 0.009, under + 0.001, far],
					0.002,
				);
		}

		// Its back.
		/** How far a hoop goes out at a height, and how high it is so far out. */
		const POWER = 3.4;
		const peak = rise - HOOP / 2;
		const outAt = (up: number) =>
			x * (1 - Math.min(1, (up - seat) / peak) ** POWER) ** (1 / POWER);
		const upAt = (side: number) =>
			seat + peak * (1 - Math.abs(side / x) ** POWER) ** (1 / POWER);
		const bars = (up: (side: number) => number, low: number) => {
			const many = Math.max(3, Math.round((2 * x) / 0.07) - 1);
			for (let i = 1; i <= many; i++) {
				const side = -x + (2 * x * i) / (many + 1);
				post(standing, at(side, low), at(side, up(side)), [0.016, 0.016], slim);
			}
		};
		/** A board between its posts, from one height to another. */
		const rail = (from: number, to: number) =>
			put(
				across,
				() =>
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
					),
				([px, py, pz]) => [px, py, pz + at(0, py)[2]],
			);
		if (back === "none" || back === "hoop") {
			if (stands === "rungs")
				for (const g of legs)
					post(standing, [g, 0, -z], [g, upTo, -z], [0.026, 0.034]);
		} else {
			for (const g of legs) {
				const foot = stands === "rungs" ? 0 : under + 0.002;
				// (In pieces, for it bends where the back begins.)
				for (const [a, b, thin] of [
					[foot, seat, 0.034],
					[seat, mix(seat, high, 0.5), 0.034],
					[mix(seat, high, 0.5), high, 0.03],
				] as const)
					put(
						standing,
						() =>
							post(standing, [0, a, 0], [0, b, 0], [thin, thin], { bevel: 0 }),
						([px, py, pz]) => {
							const [ox, oy, oz] = at(g, py);
							return [px + ox, oy, pz + oz];
						},
					);
			}
			rail(high - 0.2 * rise - 0.012, high - 0.012);
		}
		if (back === "hoop") {
			const steps = 16;
			const way = line(
				Array.from({ length: steps + 1 }, (_, i): V => {
					const turn = Math.PI * (i / steps);
					const [c, s] = [Math.cos(turn), Math.sin(turn)];
					const side = -Math.sign(c) * x * Math.abs(c) ** (2 / POWER);
					const up = Math.max(0, s) ** (2 / POWER);
					return at(side, i % steps ? seat + peak * up : under + 0.004);
				}),
			);
			swept(standing, way, [HOOP, HOOP], { rows: 30, sides: 8, up: [0, 0, 1] });
			bars(upAt, under + 0.006);
		}
		if (back === "across") {
			const shares = rise > 0.55 ? [0.2, 0.4, 0.6] : [0.28, 0.54];
			for (const share of shares)
				rail(seat + share * rise, seat + (share + 0.13) * rise);
		}
		if (back === "board") rail(seat + 0.2 * rise, high - 0.2 * rise - 0.012);
		if (back === "upright") {
			rail(seat + 0.12 * rise, seat + 0.2 * rise);
			bars(() => high - 0.18 * rise - 0.012, seat + 0.18 * rise);
		}
		if (back === "padded") {
			const [low, tall] = [seat + 0.14 * rise, 0.76 * rise];
			// (A flat pad on what bends a little: it leans as the middle of that does.)
			const [, y0, z0] = at(0, low);
			const [, y1, z1] = at(0, low + tall);
			rail(low, low + 0.12 * rise);
			cushion(
				soft,
				[2 * x - 0.03, 0.05, tall],
				inOrder(
					stoodUp(tall),
					moved(0, y0, z0 - 0.012),
					leant(Math.atan2(z0 - z1, y1 - y0), [0, y0, z0 - 0.012]),
				),
				{ round: 0.018, crown: 0.01 },
			);
		}

		// Its arms.
		if (arms !== "none") {
			const up = seat + Math.min(0.21, back === "none" ? 0.21 : 0.62 * rise);
			for (const g of [-1, 1]) {
				const far = back === "hoop" ? outAt(up) : x;
				const [, , behind] = back === "none" ? [0, 0, -z] : at(0, up);
				const out = wide / 2 + 0.014;
				const way = line([
					[g * far, up - 0.004, behind],
					[g * mix(far, out, 0.75), up, mix(behind, z, 0.35)],
					[g * out, up, z + 0.012],
				]);
				swept(
					along,
					way,
					[
						0.022,
						(t) =>
							0.046 * Math.sqrt(1 - 0.7 * Math.max(0, (t - 0.9) / 0.1) ** 2),
					],
					{ rows: 12, sides: 10, even: 0.8 },
				);
				const [px, , pz] = way(0.88);
				post(standing, [g * x, under, z], [px, up - 0.004, pz], [0.03, 0.022]);
				if (back === "none")
					post(
						standing,
						[g * x, under, -z],
						[g * far, up - 0.002, -z],
						[0.03, 0.024],
					);
				if (arms === "padded") {
					const long = 0.62 * (z - behind);
					const [ax, , az] = way(0.52);
					const [bx, , bz] = way(0.6);
					const turn = Math.atan2(bx - ax, bz - az);
					const [c, s] = [Math.cos(turn), Math.sin(turn)];
					cushion(
						soft,
						[0.05, 0.03, long],
						([a, b, d]) => [
							ax + c * a + s * d,
							up + 0.004 + b,
							az - s * a + c * d,
						],
						{ round: 0.012, crown: 0.004 },
					);
				}
			}
		}

		const palm =
			top === "padded"
				? under + BASE / 2
				: top === "woven"
					? under + THICK.woven / 2
					: seat - THICK[top] / 2;
		return {
			parts: partsOf([
				["seat", wood, plane],
				["cord", "straw", cord],
				["posts", grains[wood].up, standing],
				["rails", wood, across],
				["sides", grains[wood].in, along],
				["pads", cover, soft],
				["steel", base, steel],
			]),
			grips: { both: alike({ palm: [wide / 2, palm, 0], into: [-1, 0, 0] }) },
			spots: {
				seat: { at: [0, middle.up, 0], wide: middle.wide, deep: middle.deep },
			},
			seats: seatsOf(wide, middle.up, deep / 2),
		};
	},
});
