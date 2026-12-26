/** The wall behind a platform that its roof leans on: it stands where else a fence does. */
import { board, frame, type Of, type P } from "../house/pieces";
import type { Platform } from "./deck";
import type { Made } from "./roofs";
import { heightAt, type Shed } from "./shed";
import type { Lasting } from "./styles";

/** Metres from the platform's edge to its middle, and half of how thick it is. */
const [IN, HALF] = [0.12, 0.11] as const;
/** What lies between it and the roof's underside; and how high its openings are. */
const [UNDER, DOOR] = [0.14, 2.35] as const;

/** Where along a platform such walls are: no fence stands there. */
export const wallsOn = (
	sheds: readonly (Shed & { on: number })[],
	on: number,
): P[] =>
	sheds
		.filter((it) => it.on === on && it.walled)
		.map(({ from, to }): P => [from, to]);

/** `open`: from and to where along it one goes through. */
export function wall(
	{ shape }: Made,
	{ front, back, high, rails }: Platform,
	shed: Shed,
	{ wall: stone }: Lasting,
	open: readonly P[],
) {
	const f = frame([0, high, 0]);
	const z = rails.front ? back + IN : front - IN;
	const top = heightAt(shed.line, z) - UNDER;
	// (Of rubble one builds no wall as thin as that.)
	const of: Of =
		stone.stuff === "rubble"
			? { stuff: "plaster", tint: [0.56, 0.54, 0.49], seed: 41 }
			: { ...stone, seed: ((stone.seed ?? 0) + 7) % 256 };
	const put = (x: P, y: P) => {
		if (x[1] - x[0] > 0.05)
			board(shape, f, [x[0], y[0], z - HALF], [x[1], y[1], z + HALF], of, {
				but: y[0] ? "" : "d",
				laid: true,
			});
	};
	let from = shed.from;
	for (const it of open.toSorted((a, b) => a[0] - b[0])) {
		const [a, b] = [Math.max(from, it[0]), Math.min(shed.to, it[1])];
		if (b <= a) continue;
		put([from, a], [0, top]);
		put([a, b], [Math.min(DOOR, top - 0.2), top]);
		from = b;
	}
	put([from, shed.to], [0, top]);
}
