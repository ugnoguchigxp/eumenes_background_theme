import {
	boxed,
	cornered,
	meshOf,
	oval,
	rounds,
	type Solid,
	solid,
	spun,
} from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";

/** A round tuft with its middle there: so wide, and so high. */
function tuft(
	out: Solid,
	[x, y, z]: readonly [number, number, number],
	wide: number,
	high: number,
	sides = 9,
) {
	const first = out.position.length;
	spun(
		out,
		Array.from({ length: 6 }, (_, k) => {
			const turn = (k / 5 - 0.5) * Math.PI;
			const [c, s] = [Math.max(0, Math.cos(turn)), Math.sin(turn)];
			const look = Math.hypot(c * high, s * wide) || 1;
			return [
				(wide / 2) * c,
				(high / 2) * s,
				(c * high) / look,
				(s * wide) / look,
			] as const;
		}),
		sides,
	);
	for (let i = first; i < out.position.length; i += 3) {
		out.position[i] = out.position[i]! + x;
		out.position[i + 1] = out.position[i + 1]! + y;
		out.position[i + 2] = out.position[i + 2]! + z;
	}
}

export const planter = thing({
	means: "A pot or a trough with something green growing in it",
	values: {
		wide: { means: "how wide it is", usual: 0.6, least: 0.28, most: 1.6 },
		pot: {
			means: "how high the pot is, without what grows in it",
			usual: 0.46,
			least: 0.22,
			most: 0.7,
		},
		kind: {
			means: "a pot of burnt clay, a bowl of stone, or a trough of wood",
			usual: "clay",
			of: ["clay", "stone", "trough"],
		},
		plant: {
			means: "what grows in it: a box tree cut round, flowers, or a bush",
			usual: "box",
			of: ["box", "flowers", "bush"],
		},
	},
	make({ wide, pot, kind, plant }, chance) {
		const [body, green, bloom] = [solid(), solid(), solid()];
		const half = wide / 2;
		const deep = kind === "trough" ? Math.min(wide, 0.46) : wide;
		const wall = Math.min(0.045, wide * 0.09);
		const outline =
			kind === "trough" ? cornered(wide, deep, 0.012) : oval(wide, wide, 28);
		boxed(
			body,
			outline,
			rounds(
				kind === "clay"
					? [
							[-half * 0.34, 0],
							[-half * 0.3, 0.012],
							[-half * 0.09, pot * 0.82],
							[0, pot * 0.83, 0.006],
							[0, pot, 0.01],
							[-wall, pot, 0.006],
							[-wall, pot * 0.86],
						]
					: kind === "stone"
						? [
								[-half * 0.5, 0],
								[-half * 0.5, pot * 0.12, 0.01],
								[-half * 0.62, pot * 0.3, 0.03],
								[-half * 0.12, pot * 0.72, 0.06],
								[0, pot * 0.9, 0.01],
								[0, pot, 0.01],
								[-wall, pot, 0.006],
								[-wall, pot * 0.86],
							]
						: [
								[-0.02, 0],
								[-0.02, 0.03],
								[0, 0.031],
								[0, pot, 0.006],
								[-wall, pot, 0.004],
								[-wall, pot * 0.86],
							],
			),
		);
		const soil = pot * 0.88;
		const room = [half - wall, deep / 2 - wall] as const;
		if (plant === "box") {
			const many = kind === "trough" ? Math.max(1, Math.round(wide / deep)) : 1;
			const size = Math.min((2 * room[0]) / many, deep) * 1.04;
			for (let k = 0; k < many; k++)
				tuft(
					green,
					[((k + 0.5) / many - 0.5) * 2 * room[0], soil + size * 0.42, 0],
					size,
					size,
					14,
				);
		} else {
			const many = Math.round(8 + 14 * wide);
			for (let k = 0; k < many; k++) {
				const turn = k * 2.39996;
				const far = Math.sqrt((k + 0.5) / many) * 0.86;
				const [x, z] = [
					room[0] * far * Math.cos(turn),
					room[1] * far * Math.sin(turn),
				];
				const up =
					plant === "bush" ? 0.34 + 0.2 * chance() : 0.1 + 0.06 * chance();
				const size = (plant === "bush" ? 0.2 : 0.13) * (0.8 + 0.5 * chance());
				const high =
					soil + up * (1 - 0.5 * far * far) * Math.min(1.4, wide / 0.6);
				tuft(
					green,
					[x, high * 0.5 + soil * 0.5, z],
					size,
					high - soil + size,
					7,
				);
				if (plant === "flowers")
					tuft(bloom, [x, high + size * 0.45, z], 0.06, 0.035, 6);
			}
		}
		return {
			parts: [
				{
					name: "pot",
					stuff:
						kind === "clay"
							? "terracotta"
							: kind === "stone"
								? "granite"
								: "oak",
					shape: meshOf(body),
				},
				{ name: "green", stuff: "leaf", shape: meshOf(green) },
				...(plant === "flowers"
					? [{ name: "flowers", stuff: "petal", shape: meshOf(bloom) } as Part]
					: []),
			],
		};
	},
});
