import {
	block,
	meshOf,
	rounds,
	solid,
	spun,
	walled,
} from "../algorithms/solid";
import { thing } from "./kit/thing";
import { grains } from "./kit/woods";

export const bin = thing({
	means: "A bin for rubbish, as it stands in a street or a park",
	values: {
		high: { means: "how high it is", usual: 0.86, least: 0.55, most: 1.1 },
		wide: { means: "how wide it is", usual: 0.46, least: 0.32, most: 0.62 },
		kind: {
			means:
				"what kind it is: laths of wood round it, painted iron, or a plain drum",
			usual: "laths",
			of: ["laths", "iron", "drum"],
		},
	},
	make({ high, wide, kind }) {
		const half = wide / 2;
		const [body, outer] = [solid(), solid()];
		const out = kind === "laths" ? half - 0.035 : half;
		const foot = kind === "drum" ? -0.002 : 0.06;
		const top = kind === "drum" ? high : high - 0.05;
		spun(
			body,
			walled(
				rounds([
					[0, foot + 0.012],
					[out - 0.012, foot + 0.012, 0.02],
					[out - 0.012, top - 0.01],
				]),
				0.02,
			),
			28,
		);
		if (kind === "drum")
			for (const up of [0.33, 0.66])
				spun(
					outer,
					rounds([
						[out - 0.004, up * high - 0.018],
						[out + 0.0, up * high, 0.008],
						[out - 0.004, up * high + 0.018],
					]),
					28,
				);
		else {
			spun(
				outer,
				rounds([
					[out - 0.05, foot + 0.01],
					[out - 0.04, 0, 0.004],
					[out - 0.02, 0, 0.004],
					[out - 0.01, foot + 0.01],
				]),
				28,
			);
			// A ring round its mouth.
			spun(
				outer,
				rounds([
					[out - 0.05, top - 0.004],
					[out - 0.05, high, 0.01],
					[half, high, 0.012],
					[half, top - 0.03, 0.01],
					[out - 0.004, top - 0.03],
				]),
				28,
			);
		}
		const laths = solid();
		if (kind === "laths") {
			const many = Math.round((2 * Math.PI * half) / 0.075);
			for (let k = 0; k < many; k++) {
				const first = laths.position.length;
				block(
					laths,
					[-0.028, foot + 0.02, half - 0.03],
					[0.028, top - 0.05, half - 0.008],
					0.004,
				);
				const [c, s] = [
					Math.cos((k / many) * 2 * Math.PI),
					Math.sin((k / many) * 2 * Math.PI),
				];
				for (const list of [laths.position, laths.normal])
					for (let i = first; i < list.length; i += 3) {
						const [x, z] = [list[i]!, list[i + 2]!];
						list[i] = c * x + s * z;
						list[i + 2] = c * z - s * x;
					}
			}
		}
		return {
			parts: [
				{
					name: "body",
					stuff: kind === "drum" ? "zinc" : "iron",
					shape: meshOf(body),
				},
				{
					name: "rings",
					stuff: kind === "drum" ? "zinc" : "iron",
					shape: meshOf(outer),
				},
				...(kind === "laths"
					? [
							{
								name: "laths",
								stuff: grains.oak.up,
								shape: meshOf(laths),
							} as const,
						]
					: []),
			],
		};
	},
});
