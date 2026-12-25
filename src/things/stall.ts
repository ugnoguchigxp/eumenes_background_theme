import { block, meshOf, plate, post, solid } from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";
import { grains } from "./kit/woods";

export const stall = thing({
	means:
		"A market stall: a counter under a cloth on four posts, with crates on it",
	values: {
		wide: { means: "how wide it is", usual: 2.2, least: 1.4, most: 3.2 },
		high: { means: "how high its cloth is", usual: 2.4, least: 2, most: 2.9 },
		crates: {
			means: "whether crates stand on its counter",
			usual: "with",
			of: ["with", "without"],
		},
	},
	make({ wide, high, crates }, chance) {
		const half = wide / 2;
		const deep = 0.62;
		const counter = 0.84;
		const [posts, boards, cloth, boxes, goods] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		for (const x of [-half + 0.05, half - 0.05])
			for (const z of [-deep, deep * 0.72])
				post(
					posts,
					[x, 0, z],
					[x, high - (z > 0 ? 0.42 : 0.08), z],
					[0.055, 0.055],
					{ sides: 8 },
				);
		block(
			boards,
			[-half, counter - 0.035, -deep * 0.5],
			[half, counter, deep * 0.62],
			0.005,
		);
		block(
			boards,
			[-half + 0.03, 0.12, deep * 0.55],
			[half - 0.03, counter - 0.034, deep * 0.575],
			0.003,
		);
		// The cloth falls towards the front, and hangs down there by a hand.
		const [front, back] = [deep + 0.24, -deep - 0.12];
		plate(
			cloth,
			[
				[back, high],
				[front, high - 0.4],
				[front, high - 0.62],
				[front - 0.012, high - 0.62],
				[front - 0.012, high - 0.415],
				[back, high - 0.014],
			],
			"x",
			[-half - 0.12, half + 0.12],
		);
		const parts: Part[] = [
			{ name: "posts", stuff: grains.oak.up, shape: meshOf(posts) },
			{ name: "boards", stuff: "oak", shape: meshOf(boards) },
			{ name: "cloth", stuff: "canvas", shape: meshOf(cloth) },
		];
		if (crates === "with") {
			const many = Math.max(2, Math.floor((wide - 0.1) / 0.52));
			const apart = (wide - 0.1) / many;
			for (let k = 0; k < many; k++) {
				const x = -half + 0.05 + apart * (k + 0.5);
				const [w, d, h] = [0.22, 0.19, 0.13 + 0.05 * chance()];
				for (const side of [-1, 1]) {
					block(
						boxes,
						[x + side * w - 0.009, counter, -d + 0.05],
						[x + side * w + 0.009, counter + h, d + 0.05],
						0.002,
					);
					block(
						boxes,
						[x - w, counter, side * d + 0.05 - 0.009],
						[x + w, counter + h, side * d + 0.05 + 0.009],
						0.002,
					);
				}
				for (let i = 0; i < 12; i++) {
					const [gx, gz] = [
						x + ((i % 4) - 1.5) * 0.098 + 0.01 * chance(),
						0.05 + (Math.floor(i / 4) - 1) * 0.11,
					];
					const r = 0.045 + 0.008 * chance();
					post(
						goods,
						[gx, counter + h - 0.07, gz],
						[gx, counter + h - 0.07 + 2 * r, gz],
						[2 * r, 1.5 * r],
						{ sides: 7, bevel: 0.6 * r },
					);
				}
			}
			parts.push(
				{ name: "crates", stuff: "beech", shape: meshOf(boxes) },
				{ name: "goods", stuff: "onion", shape: meshOf(goods) },
			);
		}
		return { parts };
	},
});
