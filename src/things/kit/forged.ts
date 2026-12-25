/** What a sword is made of: its blade or its sheath, its handle and its metals, for whichever thing has some of them. */
import {
	bent,
	meshOf,
	plate,
	solid,
	swept,
	type Flat,
	type V,
} from "../../algorithms/solid";
import { gently, mix } from "../../algorithms/vector";
import type { Part } from "./thing";

/** How wide and how thick its blade is, and its sheath; how thick its guard is. */
const BLADE = [0.031, 0.007] as const;
const SHEATH = [0.041, 0.026] as const;
const GUARD = 0.007;
/** Of a piece that is out of its edge: metres along it to either side, and how much of its width. */
const CHIP = [0.034, 0.62] as const;

/** What may be asked of any of them. */
export const swords = {
	long: {
		means: "how long all of it is, with its handle",
		usual: 0.95,
		least: 0.5,
		most: 1.3,
	},
	blade: {
		means: "what its blade is like: curved with one edge, or straight with two",
		usual: "curved",
		of: ["curved", "straight"],
	},
	metal: {
		means: "what its guard and the end of its handle are of",
		usual: "iron",
		of: ["iron", "brass", "gold"],
	},
} as const;

type Asked = {
	long: number;
	curved: boolean;
	metal: Part["stuff"];
	/** What its sheath is of; without it the blade is bare. */
	sheath?: Part["stuff"];
	/** There is nothing in the sheath. */
	empty?: boolean;
	/** How far along a bare blade there is a piece out of its edge, 0 to 1. */
	chip?: number;
};
/** It lies along x with its handle at -x, on its side: on its guard, and on its other end. The edge of a curved one looks along +z. */
export function forged({
	long,
	curved,
	metal,
	sheath,
	empty = false,
	chip,
}: Asked) {
	const [head, tip] = [-long / 2, long / 2];
	/** Where its handle ends. */
	const at = head + long * (curved ? 0.27 : 0.2);
	const bare = sheath === undefined;
	const [wide, thick] = bare ? BLADE : SHEATH;
	// (Without a guard it lies flat.)
	const round = empty ? thick / 2 : curved ? 0.037 : 0.017;
	const lean = (round - thick / 2) / (tip - at);
	const up = (x: number) => round - lean * (x - at);
	const bow = curved ? long * 0.024 : 0;
	const on = (x: number): V => [
		x,
		up(x),
		bow * (0.5 - (2 * x) ** 2 / long ** 2),
	];
	const from =
		(a: number, b: number) =>
		(t: number): V =>
			on(mix(a, b, t));
	const [long1, handle, metals] = [solid(), solid(), solid()];
	const broad = (t: number) =>
		curved
			? wide * Math.max(0.12, 1 - 0.2 * t - gently((t - 0.93) / 0.07))
			: wide * 1.25 * Math.max(0.08, 1 - 0.25 * t - gently((t - 0.86) / 0.14));
	if (bare)
		swept(long1, from(at, tip), [BLADE[1], broad], {
			rows: chip === undefined ? 22 : 90,
			sides: 8,
			even: 0.7,
		});
	else
		swept(
			long1,
			from(at, tip),
			[(t) => thick * ended(t), (t) => wide * ended(t)],
			{ rows: 16, sides: 12, even: 0.6 },
		);
	if (chip !== undefined)
		bent(long1, ([x, y, z]): V => {
			const [, , middle] = on(x);
			const own = broad((x - at) / (tip - at));
			const out = 1 - Math.abs(x - mix(at, tip, chip)) / CHIP[0];
			const most = middle + own * (0.5 - CHIP[1] * Math.max(0, out));
			// (What was there lies all along the new edge: flat, it would look nowhere.)
			return [x, y, z > most ? most + 0.02 * (z - most) : z];
		});
	swept(
		handle,
		from(head, at),
		[
			(t) => 0.026 * (1 - 0.1 * Math.sin(Math.PI * t)),
			(t) => 0.034 * (1 - 0.1 * Math.sin(Math.PI * t)),
		],
		{ rows: 6, sides: 12, even: 0.8 },
	);
	const [, high, aside] = on(at);
	const disc: Flat[] = curved
		? Array.from({ length: 28 }, (_, k): Flat => {
				const turn = (k / 28) * Math.PI * 2;
				return [aside + round * Math.cos(turn), high + round * Math.sin(turn)];
			})
		: [
				[-0.085, -0.6],
				[-0.02, -1],
				[0.02, -1],
				[0.085, -0.6],
				[0.085, 0.6],
				[0.02, 1],
				[-0.02, 1],
				[-0.085, 0.6],
			].map(([z, y]): Flat => [z!, high + y! * round]);
	plate(metals, disc, "x", [at - GUARD / 2, at + GUARD / 2], 40);
	// Bands at both ends of the handle, and one where the sheath begins.
	const band = (a: number, b: number, high: number, wide: number) =>
		swept(metals, from(a, b), [high, wide], { rows: 1, sides: 12 });
	band(head - 0.004, head + 0.022, 0.031, 0.039);
	band(at - 0.02, at - 0.002, 0.029, 0.037);
	if (!bare) band(at + 0.002, at + 0.02, thick + 0.004, wide + 0.004);
	const own: Part = {
		name: bare ? "blade" : "sheath",
		stuff: sheath ?? "polished",
		shape: meshOf(long1),
	};
	const parts: Part[] = [
		own,
		{ name: "handle", stuff: "ink", shape: meshOf(handle) },
		{ name: "metal", stuff: metal, shape: meshOf(metals) },
	];
	return { parts: empty ? [own] : parts, on, head, at, tip, wide, thick };
}

/** A sheath is as thick all along, and round at its far end. */
const ended = (t: number) =>
	mix(1, 0.9, t) * Math.sqrt(1 - 0.75 * gently((t - 0.95) / 0.05));
