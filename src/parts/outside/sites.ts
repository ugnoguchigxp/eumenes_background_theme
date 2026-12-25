/** Small silhouettes for the middle distance. Each plot has its own coordinates, with +z facing inwards. */
import type { Site } from "../../algorithms/outside";
import { randomOf } from "../../algorithms/random";
import type { V } from "../../algorithms/vector";

export const looks = {
	paint: 0,
	stone: 1,
	roof: 2,
	house: 3,
	block: 4,
	tower: 5,
	shop: 6,
	awning: 7,
	lamp: 8,
	leaf: 9,
	cherry: 10,
	pine: 11,
	clipped: 12,
	flower: 13,
} as const;
type Shape = "box" | "round" | "trunk" | "cone" | "gable";
type Look = keyof typeof looks;
type Piece = {
	at: V;
	size: V;
	/** Rotation about x, then z, then y. */
	tilt: V;
	look: Look;
	colour: number;
	own: number;
};

const bark = 0x604d3f;
const granite = 0x92918a;
const slate = 0x4e5964;
const plaster = [0xcfc3b1, 0xb3ada0, 0xb7b5a8, 0xb39780, 0xc2b8ac];
const shades = [0xa25a48, 0x51736b, 0x485f79, 0xb98b50, 0x82575a];

/** Give every solid of one shape to a single draw. */
export function piecesOf(sites: readonly Site[]) {
	const batches: Record<Shape, Piece[]> = {
		box: [],
		round: [],
		trunk: [],
		cone: [],
		gable: [],
	};
	for (const { kind, seed, x, z, yaw, wide: w, high: h, deep: d } of sites) {
		const chance = randomOf(seed, 47);
		const pick = (colours: number[]) =>
			colours[Math.floor(chance() * colours.length)]!;
		const own = chance();
		const c = Math.cos(yaw);
		const s = Math.sin(yaw);
		function put(
			shape: Shape,
			look: Look,
			colour: number,
			[a, b, f]: V,
			size: V,
			roll = 0,
			pitch = 0,
		) {
			batches[shape].push({
				at: [x + a * c + f * s, b, z - a * s + f * c],
				size,
				tilt: [pitch, yaw, roll],
				look,
				colour,
				own,
			});
		}
		function box(
			colour: number,
			at: V,
			size: V,
			look: Look = "paint",
			roll = 0,
			pitch = 0,
		) {
			put("box", look, colour, at, size, roll, pitch);
		}
		function leaves(look: Look, at: V, size: V) {
			put("round", look, 0xffffff, at, size);
		}
		switch (kind) {
			case "tree": {
				const bloom = own < 0.35 ? "cherry" : "leaf";
				put(
					"trunk",
					"paint",
					bark,
					[0, h * 0.35, 0],
					[h * 0.064, h * 0.7, h * 0.064],
				);
				// The crown breaks up into smaller masses at the tips. The forks stay in winter.
				for (let j = 0; j < 8; j++) {
					const side = j % 2 === 0 ? 1 : -1;
					const high = 0.45 + j * 0.062 + chance() * 0.055;
					const a = side * (0.12 + 0.29 * chance()) * (1 - 0.08 * j);
					const f = chance() * 0.48 - 0.24;
					const span = Math.hypot(a * w, h * 0.28);
					put(
						"trunk",
						"paint",
						bark,
						[a * w * 0.5, h * (high - 0.14), 0],
						[h * 0.026, span, h * 0.026],
						-Math.atan2(a * w, h * 0.28),
					);
					for (const sign of [-1, 1]) {
						put(
							"trunk",
							"paint",
							bark,
							[a * w + sign * h * 0.034, h * (high + 0.04), 0],
							[h * 0.01, h * 0.15, h * 0.01],
							-sign * 0.55,
						);
						leaves(
							bloom,
							[w * (a + sign * 0.074), h * (high + chance() * 0.06), d * f],
							[
								w * (0.28 + 0.17 * chance()),
								h * (0.19 + 0.14 * chance()),
								d * 0.55,
							],
						);
					}
				}
				break;
			}
			case "pine":
				put(
					"trunk",
					"paint",
					bark,
					[0, h * 0.41, 0],
					[h * 0.055, h * 0.82, h * 0.055],
				);
				for (let j = 0; j < 7; j++) {
					const part = 1 - j * 0.117;
					put(
						"cone",
						"pine",
						0xffffff,
						[(chance() - 0.5) * 0.07 * w, h * (0.32 + 0.097 * j), 0],
						[w * part, h * (0.24 + 0.054 * part), d * part],
					);
				}
				break;
			case "shrub":
				leaves("clipped", [0, h * 0.32, 0], [w, h * 1.25, d]);
				for (const side of [-1, 1])
					leaves(
						"clipped",
						[side * w * 0.32, h * 0.25, 0.14 * d],
						[w * 0.54, h * (0.6 + chance() * 0.52), d * 0.7],
					);
				break;
			case "stone":
			case "bank":
				put(
					"round",
					"stone",
					granite,
					[0, h * 0.15, 0],
					[w, h * 1.5, d],
					(chance() - 0.5) * 0.22,
				);
				break;
			case "lantern":
				box(granite, [0, 0.09, 0], [0.58, 0.18, 0.58], "stone");
				put(
					"trunk",
					"stone",
					granite,
					[0, 0.36 * h, 0],
					[0.28, 0.65 * h, 0.28],
				);
				box(granite, [0, h * 0.65, 0], [0.61, 0.14, 0.61], "stone");
				box(0xf8d6a3, [0, h * 0.78, 0], [0.35, 0.36, 0.35], "lamp");
				for (const a of [-0.2, 0.2])
					for (const f of [-0.2, 0.2])
						box(granite, [a, h * 0.78, f], [0.09, 0.38, 0.09], "stone");
				box(granite, [0, h * 0.9, 0], [0.82, 0.09, 0.82], "stone");
				put("cone", "stone", granite, [0, h * 0.99, 0], [1.08, 0.32, 1.08]);
				put("round", "stone", granite, [0, h * 1.1, 0], [0.19, 0.25, 0.19]);
				break;
			case "bed":
				leaves("clipped", [0, h * 0.36, 0], [w, h, d]);
				for (let j = 0; j < 42; j++) {
					const angle = chance() * Math.PI * 2;
					const r = Math.sqrt(chance()) * 0.93;
					const a = 0.5 * r * Math.cos(angle);
					const f = 0.5 * r * Math.sin(angle);
					const top = h * (0.37 + 0.5 * Math.sqrt(1 - r * r));
					put(
						"round",
						"flower",
						pick([0xe28375, 0xeee0b4, 0xc08ba1, 0xe9b46e]),
						[a * w, top, f * d],
						[0.16, 0.14, 0.17],
					);
				}
				break;
			case "fence": {
				const solid = d > 0.15;
				box(0x817568, [0, h * 0.5, 0], [0.14, h + 0.06, d * 1.26]);
				if (solid) box(0xbfb7a4, [0, h * 0.45, 0], [w, h * 0.9, d], "stone");
				else
					for (const y of [0.32, 0.84])
						box(0xaf9173, [0, h * y, 0], [w, 0.14, d]);
				break;
			}
			case "house": {
				const roof = pick([slate, 0x915d48, 0x626360, 0x4d635e]);
				box(pick(plaster), [0, h / 2, 0], [w, h, d], "house");
				const angle = 0.26 + chance() * 0.23;
				const slope = (w * 0.5 + 0.44) / Math.cos(angle);
				const rise = 0.5 * w * Math.tan(angle);
				// Two sloping eaves, a filled gable and a ridge tile.
				put("gable", "paint", 0xb5a794, [0, h + rise * 0.5, 0], [w, rise, d]);
				for (const side of [-1, 1])
					box(
						roof,
						[
							(side * (w - 0.88)) / 4,
							h + ((w - 0.88) * Math.tan(angle)) / 4,
							0,
						],
						[slope, 0.18, d + 0.8],
						"roof",
						-side * angle,
					);
				box(roof, [0, h + rise + 0.085, 0], [0.22, 0.19, d + 0.94], "roof");
				if (own > 0.54)
					box(0xb4a48e, [-w * 0.33, h + 0.65, -d * 0.22], [0.54, 1.55, 0.68]);
				box(
					roof,
					[0, h * 0.5, d / 2 + 0.33],
					[w + 0.25, 0.12, 0.84],
					"roof",
					0,
					0.24,
				);
				box(bark, [0, 1.08, d / 2 + 0.04], [1.06, 2.16, 0.16]);
				box(0xab997f, [0, h - 0.08, d / 2], [w, 0.2, 0.12]);
				break;
			}
			case "shop": {
				const shade = pick(shades);
				box(pick(plaster), [0, h / 2, 0], [w, h, d], "house");
				box(0x695b52, [0, h + 0.03, 0], [w + 0.2, 0.18, d + 0.15]);
				box(0x53443d, [0, 1.38, d / 2], [w * 0.94, 2.75, 0.27], "shop");
				box(0xa79e91, [0, 0.08, d / 2 + 1.08], [w * 1.04, 0.16, 2.18], "stone");
				box(0x453f3b, [w * 0.23, 1.28, d / 2 + 0.17], [1.16, 2.46, 0.14]);
				box(0x76746a, [w * 0.23, 1.56, d / 2 + 0.25], [0.94, 1.45, 0.035]);
				for (const side of [-1, 1]) {
					box(
						0x9f6753,
						[side * w * 0.44, 0.36, d / 2 + 0.53],
						[0.48, 0.4, 0.46],
					);
					leaves(
						"clipped",
						[side * w * 0.44, 0.81, d / 2 + 0.53],
						[0.72, 0.85, 0.72],
					);
				}
				box(
					shade,
					[0, 2.74, d / 2 + 0.62],
					[w * 0.98, 0.12, 1.48],
					"awning",
					0,
					0.34,
				);
				box(shade, [0, 2.41, d / 2 + 1.27], [w * 0.98, 0.26, 0.13], "awning");
				box(0x504743, [0, 3.53, d / 2 + 0.06], [w * 0.84, 0.79, 0.22]);
				for (let j = -2; j <= 2; j++)
					box(
						0xf0d6aa,
						[j * w * 0.115, 3.53, d / 2 + 0.2],
						[0.39, 0.17 + chance() * 0.22, 0.08],
						"lamp",
						chance() - 0.5,
					);
				break;
			}
			case "block":
			case "tower": {
				const tower = kind === "tower";
				const colour = tower
					? pick([0x688292, 0x737f8b, 0x89959e, 0x626c7a])
					: pick(plaster);
				box(colour, [0, h / 2, 0], [w, h, d], kind);
				if (tower)
					for (const side of [-1, 1])
						box(slate, [side * w * 0.485, h * 0.5, 0], [0.39, h, d + 0.2]);
				box(0x9b9992, [0, h, 0], [w + 0.18, 0.34, d + 0.18]);
				const top = tower ? 2.8 : 1.3;
				box(0x7c7e7e, [0, h + top * 0.5, 0], [w * 0.57, top, d * 0.68]);
				if (own < 0.45)
					box(slate, [w * 0.18, h + top * 1.7, 0], [0.13, top * 1.6, 0.13]);
				break;
			}
		}
	}
	return batches;
}
