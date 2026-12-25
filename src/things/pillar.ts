import {
	block,
	boxed,
	cornered,
	type Flat,
	meshOf,
	rounds,
	solid,
	spun,
} from "../algorithms/solid";
import { type Part, thing } from "./kit/thing";

/** What it is of, and what of that stands upright. */
const stuffs = {
	"white-paint": "white-paint",
	plaster: "plaster",
	concrete: "concrete",
	granite: "granite",
	oak: "oak-up",
	walnut: "walnut-up",
	cedar: "cedar-up",
	vermilion: "vermilion",
	lacquer: "lacquer",
	iron: "iron",
} as const;

export const pillar = thing({
	means:
		"A pillar that holds up a ceiling: square, round, a column with a foot and a head, a round one of wood on a drum of stone, or a slender one",
	values: {
		kind: {
			means:
				"what it is like: square, round, column (with a foot, a head, and a shaft that gets thinner), drum (round, of wood, on a stone) or slender (a thin one with a broad head, as in a Moorish hall)",
			usual: "square",
			of: ["square", "round", "column", "drum", "slender"],
		},
		wide: {
			means: "how thick it is, without its foot and its head",
			usual: 0.2,
			least: 0.12,
			most: 0.6,
		},
		high: { means: "how high it is", usual: 2.6, least: 1.8, most: 6.6 },
		stuff: {
			means: "what it is of",
			usual: "white-paint",
			of: Object.keys(stuffs) as [
				keyof typeof stuffs,
				...(keyof typeof stuffs)[],
			],
		},
	},
	make({ kind, wide, high, stuff }) {
		const own = solid();
		const stone = solid();
		const r = wide / 2;
		if (kind === "square")
			boxed(
				own,
				cornered(wide, wide, Math.min(0.008, wide * 0.05), 1),
				rounds([
					[0, 0],
					[0, high],
				]),
			);
		else if (kind === "round")
			spun(
				own,
				rounds([
					[0, 0],
					[r, 0],
					[r, high],
					[0, high],
				]),
				32,
			);
		else if (kind === "drum") {
			const foot = wide * 0.55;
			spun(
				stone,
				rounds(
					[
						[0, 0],
						[r * 1.35, 0],
						[r * 1.62, foot * 0.5, foot * 0.5],
						[r * 1.25, foot, 0.01],
						[0, foot],
					],
					5,
				),
				36,
			);
			spun(
				own,
				rounds([
					[r, foot - 0.004],
					[r, high],
					[0, high],
				]),
				32,
			);
			const top = wide * 0.5;
			boxed(
				own,
				cornered(wide * 1.5, wide * 1.5, 0.01, 1),
				rounds([
					[-wide * 0.2, high - top],
					[0, high - top * 0.5],
					[0, high],
				]),
			);
		} else {
			const thin = kind === "slender";
			const [foot, head] = thin
				? [wide * 0.9, wide * 1.9]
				: [wide * 0.5, wide * 0.55];
			const top = thin ? r * 0.94 : r * 0.85;
			const slab = thin ? 1.3 : 1.36;
			const step = foot * (thin ? 0.35 : 0.4);
			block(own, [-r * slab, 0, -r * slab], [r * slab, step, r * slab], 0.004);
			// (Its shaft swells a little, and gets thinner towards its head.)
			const shaft = Array.from({ length: 9 }, (_, i): Flat => {
				const t = i / 8;
				const y = foot + (high - head - foot) * t;
				return [r + (top - r) * t ** 1.7, y];
			});
			spun(
				own,
				rounds(
					[
						[0, step],
						[r * 1.3, step],
						[r * 1.3, step + (foot - step) * 0.55, foot * 0.2],
						[r * 1.08, step + (foot - step) * 0.7],
						[r * 1.12, foot * 0.97, 0.006],
						...shaft,
						[top * 1.12, high - head + 0.004, 0.005],
						[top * 1.12, high - head + head * 0.12, 0.005],
						[top, high - head + head * 0.16],
						[top * 1.04, high - head * 0.72],
						[r * (thin ? 1.5 : 1.3), high - head * 0.3, head * 0.3],
						[0, high - head * 0.3],
					],
					3,
				),
				32,
			);
			const over = r * (thin ? 1.75 : 1.42);
			block(own, [-over, high - head * 0.32, -over], [over, high, over], 0.004);
		}
		const parts: Part[] = [
			{ name: "shaft", stuff: stuffs[stuff], shape: meshOf(own) },
		];
		if (stone.index.length)
			parts.push({ name: "stone", stuff: "granite", shape: meshOf(stone) });
		return { parts };
	},
});
