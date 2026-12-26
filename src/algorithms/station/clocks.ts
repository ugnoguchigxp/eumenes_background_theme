/** The clocks of a station: what they show, and those that hang from its roofs. */
import {
	type Built,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	within,
} from "../house/pieces";
import { oblong, rounded, swept } from "../house/swept";
import type { V } from "../vector";
import type { Era, Land } from "./values";

const BLACK: Rgb = [0.13, 0.135, 0.14];
const ringOf = (r: number) =>
	Array.from({ length: 20 }, (_, k): P => {
		const a = ((k + 0.5) / 20) * 2 * Math.PI;
		return [Math.cos(a) * r, Math.sin(a) * r];
	});
/** What a clock shows, about the frame's place and so far before it: a pale face, twelve strokes and two hands. */
export function dial(
	out: Built,
	f: Frame,
	r: number,
	z: number,
	square: boolean,
	hour: number,
) {
	const pale: Of = { stuff: "lamp", tint: [0.62, 0.61, 0.57], seed: 252 };
	if (square)
		quad(
			out,
			f,
			[
				[-r * 0.96, -r * 0.96, z + 0.003],
				[r * 0.96, -r * 0.96, z + 0.003],
				[r * 0.96, r * 0.96, z + 0.003],
				[-r * 0.96, r * 0.96, z + 0.003],
			],
			pale,
		);
	else
		swept(
			out,
			f,
			[
				[0, 0, z],
				[0, 0, z + 0.004],
			],
			ringOf(r * 0.99),
			pale,
			{ ends: true },
		);
	const stroke = (
		a: number,
		from: number,
		to: number,
		wide: number,
		up: number,
	) => {
		const [s, c] = [Math.sin(a), Math.cos(a)];
		const at = (l: number, side: number): V => [
			s * l + c * side,
			c * l - s * side,
			z + up,
		];
		quad(
			out,
			f,
			[
				at(from, wide),
				at(from, -wide),
				at(to, -wide),
				at(to, wide),
			].toReversed() as unknown as [V, V, V, V],
			{ stuff: "paint", tint: BLACK, seed: 119 },
		);
	};
	// (On a large one they are broader.)
	const by = Math.max(1, r / 0.32);
	for (let k = 0; k < 12; k++)
		stroke(
			(k / 12) * 2 * Math.PI,
			r * 0.76,
			r * 0.89,
			(k % 3 ? 0.006 : 0.012) * by,
			0.006,
		);
	stroke((hour / 12) * 2 * Math.PI, -0.03, r * 0.5, 0.014 * by, 0.008);
	stroke((hour % 1) * 2 * Math.PI, -0.04, r * 0.78, 0.009 * by, 0.01);
}
/** A clock with a face on both sides, its upper edge at the frame's place, the roof `up` over it: round, or later in Japan square. */
export function hungClock(
	out: Built,
	f: Frame,
	land: Land,
	seen: Era,
	up: number,
	hour: number,
) {
	const square = land === "japan" && (seen === "1980" || seen === "now");
	const r = seen === "1900" ? 0.3 : 0.27;
	const iron: Of = {
		stuff: "iron",
		tint:
			seen === "1900"
				? [0.2, 0.24, 0.22]
				: square
					? [0.55, 0.56, 0.56]
					: [0.24, 0.24, 0.24],
		seed: 118,
	};
	const middle: V = [0, -r, 0];
	swept(
		out,
		f,
		[
			[0, up, 0],
			[0, -0.02, 0],
		],
		rounded(0.05, 6),
		iron,
		{ up: [0, 0, 1] },
	);
	const deep = square ? 0.16 : 0.12;
	swept(
		out,
		f,
		[
			[0, middle[1], -deep / 2],
			[0, middle[1], deep / 2],
		],
		square ? oblong(2.1 * r, 2.1 * r) : ringOf(r * 1.1),
		iron,
		{ ends: true },
	);
	for (const turn of [0, Math.PI])
		dial(out, within(f, [0, middle[1], 0], turn), r, deep / 2, square, hour);
}
