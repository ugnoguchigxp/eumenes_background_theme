import {
	bent,
	boxed,
	cornered,
	meshOf,
	oval,
	plate,
	post,
	rounds,
	solid,
	spun,
	type Flat,
	type V,
} from "../algorithms/solid";
import { gently, mix } from "../algorithms/vector";
import { alike, thing } from "./kit/thing";

/** How deep its bowl is, with its seat; how deep the tank behind it is, and how far the seat stands off that. */
const BOWL = 0.46;
const TANK = 0.17;
const OFF = 0.03;
/** How wide the ring is that one sits on, and how thick. */
const RING = 0.062;
const THICK = 0.02;

export const toilet = thing({
	means:
		"A toilet to sit on, with its lid up and a tank behind it; it stands where it is built in",
	values: {
		high: {
			means: "how high all of it is, to the top of its tank",
			usual: 0.9,
			least: 0.82,
			most: 1.05,
		},
		seat: {
			means: "how high its seat is",
			usual: 0.42,
			least: 0.32,
			most: 0.48,
		},
		wide: {
			means: "how wide its bowl is",
			usual: 0.37,
			least: 0.33,
			most: 0.42,
		},
		stuff: {
			means: "what it is made of",
			usual: "porcelain",
			of: ["porcelain", "stoneware", "steel"],
		},
	},
	make({ high, seat, wide, stuff }) {
		const deep = OFF + BOWL + TANK;
		/** The middle of the bowl, and the front of the tank: all of it over the middle of the floor that it takes. */
		const middle = deep / 2 - BOWL / 2;
		const tank = -deep / 2 + TANK;
		const brim = seat - THICK;
		const moved = (out: ReturnType<typeof solid>, z: number, first = 0) =>
			bent(out, ([x, y, pz]): V => [x, y, pz + z], first);
		const bowl = solid();
		// Its foot is narrow, and it swells to its brim; then down inside.
		boxed(
			bowl,
			oval(wide, BOWL, 44),
			rounds([
				[-0.29 * wide, 0],
				[-0.27 * wide, 0, 0.004],
				[-0.29 * wide, 0.12 * brim, 0.03],
				[-0.27 * wide, 0.42 * brim, 0.06],
				[-0.07 * wide, 0.74 * brim, 0.08],
				[0, brim - 0.02, 0.03],
				[0, brim, 0.006],
				[-0.12 * wide, brim, 0.01],
				[-0.2 * wide, 0.72 * brim, 0.05],
				[-0.34 * wide, 0.52 * brim, 0.02],
				[-0.4 * wide, 0.52 * brim],
			]),
		);
		moved(bowl, middle);
		// What it stands on goes back under the tank.
		const first = bowl.position.length / 3;
		boxed(
			bowl,
			cornered(0.52 * wide, OFF + TANK + 0.42 * BOWL, 0.05, 4),
			rounds([
				[-0.004, 0],
				[0, 0.004],
				[0, 0.5 * brim],
				[0.05, brim - 0.05, 0.05],
				[0.05, brim - 0.016],
				[0.046, brim - 0.012],
			]),
		);
		moved(bowl, -deep / 2 + 0.02 + (OFF + TANK + 0.42 * BOWL) / 2, first);
		const behind = solid();
		boxed(
			behind,
			cornered(wide * 1.08, TANK, 0.035, 5),
			rounds([
				[-0.02, brim - 0.02],
				[-0.012, brim, 0.01],
				[0, high - 0.05],
				[0, high - 0.032, 0.002],
				[0.006, high - 0.03, 0.003],
				[0.006, high - 0.008, 0.007],
				[-0.03, high],
			]),
		);
		moved(behind, tank - TANK / 2 + 0.006);
		const ring = solid();
		const [across, along] = [wide / 2 + 0.004, BOWL / 2 + 0.004];
		const [low, inner] = [brim + 0.001, across - RING];
		spun(
			ring,
			rounds([
				[mix(inner, across, 0.5), low],
				[across, low, 0.004],
				[across, seat, 0.006],
				[inner, seat, 0.008],
				[inner, low, 0.004],
				[mix(inner, across, 0.5), low],
			]),
			44,
		);
		// (As long as the bowl, and nowhere wider for it.)
		bent(ring, ([x, y, z]): V => {
			const far = Math.hypot(x, z);
			const less = across - far;
			return [x, y, (z / far) * (along - less)];
		});
		moved(ring, middle);
		const lid = solid();
		plate(
			lid,
			Array.from({ length: 44 }, (_, k): Flat => {
				const turn = (k / 44) * Math.PI * 2;
				return [across * Math.cos(turn), along * Math.sin(turn)];
			}),
			"y",
			[0, 0.014],
			40,
		);
		// (Up, it leans on the tank a little; it is no higher than that.)
		const tall = Math.min(0.985, (high - 0.012 - seat - 0.006) / (2 * along));
		bent(lid, ([x, y, z]): V => {
			const up = z + along;
			return [
				x,
				seat + 0.006 + tall * up,
				tank + 0.014 + 0.035 - y - 0.03 * gently(up / BOWL),
			];
		});
		const lever = solid();
		const [lx, ly] = [-0.36 * wide, high - 0.075];
		post(lever, [lx, ly, tank], [lx, ly, tank + 0.03], [0.016, 0.014]);
		post(
			lever,
			[lx, ly, tank + 0.024],
			[lx + 0.06, ly - 0.012, tank + 0.028],
			[0.011, 0.014],
		);
		const front = middle + BOWL / 2 - RING / 2;
		return {
			parts: [
				{ name: "bowl", stuff, shape: meshOf(bowl) },
				{ name: "tank", stuff, shape: meshOf(behind) },
				{ name: "ring", stuff: "white-plastic", shape: meshOf(ring) },
				{ name: "lid", stuff: "white-plastic", shape: meshOf(lid) },
				{ name: "lever", stuff: "steel", shape: meshOf(lever) },
			],
			grips: {
				both: alike({
					palm: [wide / 2, brim - 0.012, middle],
					into: [-1, 0, 0],
				}),
			},
			// (The middle of the seat is open: something may lie on its front.)
			spots: { seat: { at: [0, seat, front], wide: 0.05, deep: 0.02 } },
		};
	},
});
