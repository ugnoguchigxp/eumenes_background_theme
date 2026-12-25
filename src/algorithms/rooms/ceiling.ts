/** How high the ceiling of a room is, and the beams under it. */
import { beam, meshOf, works } from "../works";
import type { P, RoomPlan } from "./kinds";
import { after } from "./outline";
import type { Pieces } from "./pieces";

export function ceilingOf({
	outline,
	high,
	ceiling,
}: Pick<RoomPlan, "outline" | "high" | "ceiling">) {
	const { kind, rise } = ceiling;
	const turn = (ceiling.way * Math.PI) / 180;
	const way: P = [Math.cos(turn), Math.sin(turn)];
	const all = outline.map(([x, z]) => x * way[0] + z * way[1]);
	const [low, top] = [Math.min(...all), Math.max(...all)];
	/** How far along the way that it rises a place is, 0 to 1. */
	const at = ([x, z]: P) => (x * way[0] + z * way[1] - low) / (top - low);
	return {
		way,
		at,
		up(p: P) {
			if (kind === "flat") return high;
			const t = at(p);
			return high + rise * (kind === "shed" ? t : 1 - Math.abs(2 * t - 1));
		},
		/** On which side of the ridge a place is, if there is one: 0 right under it. */
		side: kind === "gable" ? (p: P) => at(p) - 0.5 : undefined,
	};
}
export type Sky = ReturnType<typeof ceilingOf>;

/** Beams go the way that a ceiling rises; under a level one from the front to the back. */
export function beams<S extends string>(
	{ outline, ceiling }: RoomPlan<S>,
	out: Pieces<S>,
	sky: Sky,
) {
	const { beams: own, kind } = ceiling;
	if (!own) return;
	const { each, stuff } = own;
	const [wide, high] = own.size;
	const run: P = kind === "flat" ? [0, 1] : sky.way;
	const across: P = kind === "flat" ? [1, 0] : [-sky.way[1], sky.way[0]];
	const along = ([x, z]: P) => x * run[0] + z * run[1];
	const aside = ([x, z]: P) => x * across[0] + z * across[1];
	const all = outline.map(aside);
	const [from, to] = [Math.min(...all), Math.max(...all)];
	const many = Math.max(1, Math.round((to - from) / each));
	const made = works();
	for (let k = 0; k < many; k++) {
		const s = from + ((k + 0.5) / many) * (to - from);
		const place = (t: number): P => [
			across[0] * s + run[0] * t,
			across[1] * s + run[1] * t,
		];
		/** Where that line goes in and out of the room. */
		const ends = outline
			.flatMap((a, i) => {
				const b = after(outline, i);
				const [da, db] = [aside(a) - s, aside(b) - s];
				if (da > 0 === db > 0) return [];
				const t = da / (da - db);
				return [along(a) + (along(b) - along(a)) * t];
			})
			.toSorted((a, b) => a - b);
		for (let i = 0; i + 1 < ends.length; i += 2) {
			const [start, end] = [ends[i]!, ends[i + 1]!];
			const stops = [start, end];
			if (sky.side) {
				const [a, b] = [sky.side(place(start)), sky.side(place(end))];
				if (a * b < 0)
					stops.splice(1, 0, start + (a / (a - b)) * (end - start));
			}
			for (let m = 0; m + 1 < stops.length; m++) {
				const [a, b] = [place(stops[m]!), place(stops[m + 1]!)];
				if (stops[m + 1]! - stops[m]! < 0.05) continue;
				const under = (p: P) =>
					[p[0], sky.up(p) - high / 2 + 0.004, p[1]] as const;
				beam(made, under(a), under(b), [high, wide], { stuff: "plank" });
			}
		}
	}
	if (!made.index.length) return;
	const { extra, ...shape } = meshOf(made);
	const grain = extra.grain!.data;
	const on = new Float32Array(shape.position.length);
	for (let i = 0; i < on.length / 3; i++) {
		on[i * 3] = grain[i * 2]!;
		on[i * 3 + 1] = grain[i * 2 + 1]!;
	}
	out.add("beams", "solid", stuff, {
		...shape,
		extra: { on: { size: 3, data: on } },
	});
}
