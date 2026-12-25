import {
	boxed,
	cornered,
	meshOf,
	type Outline,
	oval,
	type Row,
	rounds,
	solid,
	spun,
} from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";

export const fountain = thing({
	means:
		"A fountain: a basin of stone with water in it, and bowls over it that run over",
	values: {
		high: { means: "how high all of it is", usual: 2.2, least: 1, most: 4 },
		wide: { means: "how wide the basin is", usual: 3.2, least: 1.6, most: 6 },
		bowls: {
			means: "how many bowls there are, one over the other",
			usual: "two",
			of: ["one", "two"],
		},
		basin: {
			means: "what the basin is like from above",
			usual: "round",
			of: ["round", "eight-sided", "square"],
		},
	},
	make({ high, wide, bowls, basin }) {
		const [stone, water] = [solid(), solid()];
		const half = wide / 2;
		const rim = Math.min(0.62, high * 0.3);
		const wall = 0.1 + 0.03 * wide;
		const outline: Outline =
			basin === "square"
				? cornered(wide, wide, 0.03)
				: oval(wide, wide, basin === "round" ? 44 : 8);
		boxed(
			stone,
			outline,
			rounds([
				[-0.02, 0],
				[0, 0.0],
				[0, 0.08, 0.012],
				[-0.05, 0.11],
				[-0.05, rim - 0.1],
				[0, rim - 0.08, 0.02],
				[0, rim, 0.02],
				[-wall, rim, 0.02],
				[-wall, 0.1],
			]),
		);
		boxed(water, outline, [
			[-wall + 0.01, rim - 0.12, 0, 1],
			[-wall - 0.02, rim - 0.1, 0, 1],
		]);
		const foot = Math.min(0.16, half * 0.14);
		const two = bowls === "two";
		const levels = two ? [0.56, 0.86] : [0.8];
		const wides = two
			? [Math.min(half * 0.46, high * 0.34), Math.min(half * 0.25, high * 0.19)]
			: [Math.min(half * 0.46, high * 0.36)];
		const rows: (readonly [number, number, number?])[] = [
			[0, 0.02],
			[foot * 1.7, 0.02],
			[foot * 1.7, rim * 0.5, 0.03],
			[foot, rim * 0.8, 0.05],
		];
		for (const [k, level] of levels.entries()) {
			const [up, far] = [level * high, wides[k]!];
			const depth = far * 0.42;
			rows.push(
				[foot * (0.8 - 0.25 * k), up - depth * 1.1, 0.04],
				[far * 0.6, up - depth * 0.6, far * 0.3],
				[far, up - 0.015, 0.01],
				[far - 0.02, up, 0.008],
				[far * 0.9, up - 0.03, 0.01],
				[foot * (0.7 - 0.25 * k), up - 0.035],
			);
			// What it holds, and what runs over its rim into the one below.
			const falls = (k ? levels[k - 1]! * high : rim - 0.1) - 0.0;
			spun(
				water,
				[
					[foot * 0.4, up - 0.014, 0, 1],
					[far - 0.012, up - 0.012, 0, 1],
					[far + 0.012, up - 0.002, 0.7, 0.7],
				] satisfies Row[],
				32,
			);
			const many = 12;
			for (let i = 0; i < many; i++) {
				const turn = ((i + 0.5 * k) / many) * 2 * Math.PI;
				const first = water.position.length;
				spun(
					water,
					[
						[0, falls, 0, -1],
						[0.014, falls, 1, 0],
						[0.009, (falls + up) / 2, 1, 0],
						[0.013, up, 1, 0],
						[0, up + 0.002, 0, 1],
					],
					6,
				);
				for (let c = first; c < water.position.length; c += 3) {
					const t = (up - water.position[c + 1]!) / (up - falls || 1);
					const out = far + 0.01 + 0.09 * Math.sqrt(Math.max(0, t));
					water.position[c] = water.position[c]! + out * Math.cos(turn);
					water.position[c + 2] = water.position[c + 2]! + out * Math.sin(turn);
				}
			}
		}
		const end = levels.at(-1)! * high;
		rows.push(
			[foot * 0.5, end + (high - end) * 0.35, 0.02],
			[foot * 0.72, end + (high - end) * 0.62, 0.03],
			[foot * 0.3, high - 0.02],
			[0, high],
		);
		spun(stone, rounds(rows), 28);
		const parts: Part[] = [
			{ name: "stone", stuff: "granite", shape: meshOf(stone) },
			{ name: "water", stuff: "water", shape: meshOf(water) },
		];
		return { parts };
	},
});
