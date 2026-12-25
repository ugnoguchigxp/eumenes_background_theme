import {
	block,
	meshOf,
	plate,
	post,
	rounds,
	solid,
	spun,
} from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";
import { grains } from "./kit/woods";

export const well = thing({
	means:
		"A well: a ring of stone, and over it a beam or a small roof with a bucket on a rope",
	values: {
		wide: { means: "how wide the ring is", usual: 1.3, least: 0.9, most: 2 },
		high: {
			means: "how high all of it is, up to the top of its roof",
			usual: 2.3,
			least: 1.9,
			most: 2.9,
		},
		over: {
			means: "what is over it",
			usual: "roof",
			of: ["roof", "beam"],
		},
	},
	make({ wide, high, over }) {
		const half = wide / 2;
		const [ring, water, wood, roof, rope, bucket] = [
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
			solid(),
		];
		const [rim, wall] = [0.72, 0.17];
		spun(
			ring,
			rounds([
				[half - wall, 0.05],
				[half - 0.02, 0],
				[half - 0.03, rim - 0.12],
				[half + 0.02, rim - 0.1, 0.012],
				[half + 0.02, rim, 0.02],
				[half - wall, rim, 0.02],
				[half - wall, 0.05],
			]),
			26,
		);
		spun(
			water,
			[
				[0, 0.12, 0, 1],
				[half - wall + 0.01, 0.12, 0, 1],
			],
			20,
		);
		const beam = over === "roof" ? high - 0.52 : high - 0.06;
		const x = half - wall / 2;
		for (const side of [-1, 1])
			block(
				wood,
				[side * x - 0.055, rim - 0.01, -0.055],
				[side * x + 0.055, over === "roof" ? beam + 0.02 : high, 0.055],
				0.005,
			);
		post(
			wood,
			[-x - 0.22, beam - 0.2, 0],
			[x + 0.22, beam - 0.2, 0],
			[0.09, 0.09],
		);
		if (over === "roof") {
			for (const side of [-1, 1])
				plate(
					roof,
					[
						[0, high],
						[side * (half * 0.95), beam - 0.02],
						[side * (half * 0.95), beam - 0.055],
						[0, high - 0.04],
					],
					"x",
					[-x - 0.24, x + 0.24],
				);
			for (const side of [-1, 1])
				plate(
					wood,
					[
						[0, high - 0.05],
						[half * 0.82, beam - 0.01],
						[-half * 0.82, beam - 0.01],
					],
					"x",
					side < 0 ? [-x - 0.04, -x + 0.03] : [x - 0.03, x + 0.04],
				);
		} else
			block(
				wood,
				[-x - 0.2, high - 0.11, -0.06],
				[x + 0.2, high - 0.005, 0.06],
				0.006,
			);
		const hangs = rim + 0.34;
		post(rope, [0, hangs, 0], [0, beam - 0.2, 0], [0.018, 0.018], { sides: 6 });
		spun(
			bucket,
			rounds([
				[0, rim + 0.04],
				[0.1, rim + 0.04, 0.006],
				[0.125, rim + 0.26],
				[0.11, rim + 0.26],
				[0.09, rim + 0.07],
				[0, rim + 0.07],
			]),
			16,
		);
		for (const side of [-1, 1])
			post(rope, [side * 0.115, rim + 0.24, 0], [0, hangs, 0], [0.01, 0.01], {
				sides: 5,
			});
		const parts: Part[] = [
			{ name: "ring", stuff: "granite", shape: meshOf(ring) },
			{ name: "water", stuff: "water", shape: meshOf(water) },
			{ name: "posts", stuff: grains.oak.up, shape: meshOf(wood) },
			{ name: "rope", stuff: "coir", shape: meshOf(rope) },
			{ name: "bucket", stuff: grains.oak.up, shape: meshOf(bucket) },
		];
		if (over === "roof")
			parts.push({ name: "roof", stuff: "walnut", shape: meshOf(roof) });
		return { parts };
	},
});
