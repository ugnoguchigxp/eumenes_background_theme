import {
	bent,
	curve,
	meshOf,
	rounds,
	solid,
	spun,
	walled,
	type Flat,
} from "../algorithms/solid";
import { clamp, gently, mix, type V } from "../algorithms/vector";
import { type Grip, thing } from "./kit/thing";

const SIDES = 48;
const TAU = Math.PI * 2;

export const plate = thing({
	means: "A plate to eat from; higher, it is a bowl",
	values: {
		wide: { means: "how wide", usual: 0.24, least: 0.08, most: 0.32 },
		high: {
			means:
				"how high its edge is: a quarter of its width is a soup plate, half a bowl",
			usual: 0.024,
			least: 0.014,
			most: 0.11,
		},
		rim: {
			means:
				"how broad the flat rim round it is, as a share of its half width; 0 is none",
			usual: 0.25,
			least: 0,
			most: 0.4,
		},
		uneven: {
			means: "how far a hand has left its edge out of true, 0 to 1",
			usual: 0,
			least: 0,
			most: 1,
		},
		stuff: {
			means: "what it is made of",
			usual: "porcelain",
			of: ["porcelain", "stoneware", "enamel", "lacquer"],
		},
	},
	make({ wide, high, rim, uneven, stuff }, chance) {
		const r = wide / 2;
		const wall = clamp(r * 0.03, 0.0026, 0.0045);
		/** 0 for a flat plate, 1 for a bowl. */
		const hollow = gently((high / r - 0.25) / 0.6);
		// What follows is up the middle of its wall: a floor, a side, and a rim that goes on up a little.
		const [out, top] = [r - wall / 2, high - wall / 2];
		const inner = out * (1 - rim);
		const edge = top - Math.min(high, out - inner) * 0.3;
		const foot = Math.min(out * mix(0.64, 0.44, hollow), inner * 0.8);
		const low = clamp(r * 0.02, 0.001, 0.0022) + wall / 2;
		const side = (t: number): Flat => {
			const turn = (t * Math.PI) / 2;
			return [
				mix(foot, inner, mix(t, Math.sin(turn), hollow)),
				mix(low, edge, mix(t ** 1.25, 1 - Math.cos(turn), hollow)),
			];
		};
		const dish = solid();
		const middle = curve(
			[
				[0, low],
				[foot * 0.9, low],
				...[0.25, 0.5, 0.75].map(side),
				...(rim > 0.08 ? [side(1)] : []),
				[out, top],
			],
			11,
			0.12,
		);
		spun(dish, walled(middle, wall, 3), SIDES);
		// The ring that it stands on.
		const broad = clamp(r * 0.05, 0.003, 0.006);
		spun(
			dish,
			rounds([
				[foot * 0.9 - broad, low],
				[foot * 0.9 - broad * 0.8, 0],
				[foot * 0.9, 0],
				[foot * 0.9 + broad * 0.3, low],
			]),
			SIDES,
		);
		const floor = low + wall / 2;
		if (uneven) {
			const waves = [2, 3, 5].map((many) => ({
				many,
				turn: chance() * TAU,
				much: (0.5 + 0.5 * chance()) / many,
			}));
			const wave = (turn: number) =>
				waves.reduce(
					(sum, own) => sum + own.much * Math.cos(own.many * turn + own.turn),
					0,
				);
			// (Its highest place stays as high as was asked.)
			const most = Math.max(
				...Array.from({ length: SIDES }, (_, i) => wave((i / SIDES) * TAU)),
			);
			const much = Math.min(0.09 * high, 0.05 * r);
			bent(dish, ([x, y, z]) => {
				const up = gently((y - floor) / (high - floor));
				const off = uneven * (wave(Math.atan2(z, x)) - most) * up;
				return [x * (1 + 0.03 * off), y + off * much, z * (1 + 0.03 * off)];
			});
		}
		const shape = meshOf(dish);
		// (By its edge: under it there would be no room for fingers.)
		const held = (g: 1 | -1): Grip => {
			let palm: V = [0, 0, 0];
			for (let i = 0; i < shape.position.length; i += 3) {
				const [x, y, z] = shape.position.subarray(i, i + 3) as never as V;
				if (Math.abs(z) < 0.02 * r && g * x > g * palm[0]) palm = [x, y, z];
			}
			return { palm, into: [-g, 0, 0] };
		};
		return {
			parts: [{ name: "dish", stuff, shape }],
			grips: { both: { left: held(1), right: held(-1) } },
			uses: { wash: { at: [0, high / 2, 0] } },
			spots: {
				inside: {
					at: [0, floor, 0],
					wide: foot * 1.2,
					deep: foot * 1.2,
					high: high - floor,
				},
			},
		};
	},
});
