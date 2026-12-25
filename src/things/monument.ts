import {
	block,
	boxed,
	cornered,
	meshOf,
	rounds,
	solid,
	spun,
} from "../algorithms/solid";
import { thing } from "./kit/thing";

export const monument = thing({
	means:
		"A monument of stone on its steps: a needle, a column with a ball on it, or a standing stone",
	values: {
		high: { means: "how high all of it is", usual: 5, least: 1.6, most: 12 },
		kind: {
			means: "what stands on the steps",
			usual: "needle",
			of: ["needle", "column", "stone"],
		},
	},
	make({ high, kind }, chance) {
		const stone = solid();
		const wide = 0.24 * high + 0.5;
		const step = Math.min(0.16, high * 0.05);
		for (const k of [0, 1])
			block(
				stone,
				[-wide / 2 + k * 0.24, k * step, -wide / 2 + k * 0.24],
				[wide / 2 - k * 0.24, (k + 1) * step, wide / 2 - k * 0.24],
				0.012,
			);
		const foot = 2 * step;
		const die = (wide - 0.48) * 0.72;
		const top = foot + (kind === "stone" ? 0 : high * 0.2);
		if (kind !== "stone")
			boxed(
				stone,
				cornered(die, die, 0.01),
				rounds([
					[0.05, foot - 0.01],
					[0.05, foot + 0.08],
					[0, foot + 0.13],
					[0, top - 0.12],
					[0.06, top - 0.07, 0.01],
					[0.06, top, 0.01],
				]),
			);
		if (kind === "needle") {
			const [low, up] = [die * 0.31, die * 0.21];
			const point = high - up * 1.7;
			boxed(
				stone,
				cornered(2 * low, 2 * low, 0.006),
				rounds([
					[0, top - 0.01],
					[up - low, point],
					[-low + 0.004, high],
				]),
			);
		} else if (kind === "column") {
			const [r, ball] = [die * 0.26, die * 0.24];
			const cap = high - 2 * ball - 0.12;
			spun(
				stone,
				rounds([
					[0, top - 0.01],
					[r * 1.45, top - 0.01],
					[r * 1.45, top + 0.06, 0.02],
					[r * 1.05, top + 0.13, 0.02],
					[r * 0.86, cap - 0.16],
					[r * 1.4, cap - 0.03, 0.03],
					[r * 1.4, cap + 0.05, 0.01],
					[r * 0.5, cap + 0.09],
					[r * 0.4, cap + 0.14],
				]),
				24,
			);
			spun(
				stone,
				Array.from({ length: 13 }, (_, k) => {
					const turn = (k / 12 - 0.5) * Math.PI;
					const c = k % 12 ? Math.cos(turn) : 0;
					return [
						ball * c,
						high - ball + ball * Math.sin(turn),
						c,
						Math.sin(turn),
					] as const;
				}),
				20,
			);
		} else {
			// Hewn by nobody: each of its edges goes its own way.
			const lean = 0.06 * (chance() - 0.5);
			const half = die * 0.42;
			const first = stone.position.length;
			boxed(
				stone,
				cornered(2 * half, half * 0.9, half * 0.22, 3),
				rounds([
					[0, foot - 0.02],
					[half * 0.06, foot + (high - foot) * 0.35, 0.2],
					[-half * 0.1, foot + (high - foot) * 0.82, 0.12],
					[-half * 0.42, high],
				]),
			);
			for (let i = first; i < stone.position.length; i += 3)
				stone.position[i] =
					stone.position[i]! + lean * (stone.position[i + 1]! - foot);
		}
		return {
			parts: [{ name: "stone", stuff: "granite", shape: meshOf(stone) }],
		};
	},
});
