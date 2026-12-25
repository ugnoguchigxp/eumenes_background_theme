/** Cloth that has been wrung out: a soft roll. */
import { line, type Solid, swept, type V } from "../../algorithms/solid";
import { mix, sub, unit } from "../../algorithms/vector";

/** One cloth, wrung: a soft roll that is thicker here and thinner there, and sinks towards its ends. */
export function rolled(
	out: Solid,
	{
		turn,
		off,
		room,
		thick,
		up,
		chance,
	}: {
		turn: number;
		off: number;
		room: number;
		thick: number;
		up: number;
		chance: () => number;
	},
) {
	// (As long as there is room for it so far from the middle.)
	const half = Math.sqrt(Math.max(0, room ** 2 - off ** 2)) - thick * 0.3;
	const [c, s] = [Math.cos(turn), Math.sin(turn)];
	const at = (along: number, aside: number, high: number): V => [
		c * along - s * (off + aside),
		high,
		s * along + c * (off + aside),
	];
	const sway = (chance() - 0.5) * thick * 0.6;
	const beat = chance() * 6;
	const way = line([
		at(-half, 0, up - thick * 0.12),
		at(-half * 0.5, sway, up + thick * 0.05),
		at(0, 0, up + thick * 0.1),
		at(half * 0.5, -sway, up + thick * 0.04),
		at(half, 0, up - thick * 0.14),
	]);
	swept(
		out,
		way,
		[
			(t) => thick * swell(t) * (0.86 + 0.1 * Math.sin(t * 11 + beat)),
			(t) => thick * swell(t) * (1.02 + 0.12 * Math.sin(t * 9 + beat)),
		],
		{ rows: 16, sides: 10 },
	);
	const palm = way(1);
	return { palm, into: unit(sub(way(0.99), palm)) };
}
/** Round at its ends. */
const swell = (t: number) =>
	Math.max(0.24, Math.sqrt(Math.sin(Math.PI * mix(0.03, 0.97, t))));
