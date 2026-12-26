/** Roofs for the different styles of house, and the low roof over a townhouse's front. */
import { edgeOf, windowIn, type Hole, type Trim } from "./openings";
import {
	bar,
	board,
	quad,
	sheet,
	toned,
	turned,
	within,
	type Built,
	type Frame,
	type Of,
	type Rgb,
} from "./pieces";
import type { RoofKind, Style } from "./styles";

type Chance = () => number;

type Under = {
	half: number;
	deep: number;
	top: number;
	name?: string;
	wall: Of;
	style: Style;
};
/** A roof one could walk on, with a low wall round it; or a cornice that stands out. Answers how high all of it is. */
export function flat(
	out: Built,
	f: Frame,
	{ half, deep, top, name, wall, style }: Under,
	chance: Chance,
) {
	const soft = name === "adobe";
	const rim = soft ? 0.35 + 0.25 * chance() : name === "offices" ? 0.9 : 0.55;
	const thick = soft ? 0.34 : 0.22;
	const { over } = style.roof;
	if (soft) {
		// Its rim goes up and down as hands left it, and is round on top.
		const steps = Math.max(4, Math.round(half * 2));
		const rise = Array.from(
			{ length: steps + 1 },
			() => rim + 0.09 * (chance() - 0.5),
		);
		for (let i = 0; i < steps; i++) {
			const [a, b] = [
				-half + (2 * half * i) / steps,
				-half + (2 * half * (i + 1)) / steps,
			];
			const [p, q] = [rise[i]!, rise[i + 1]!];
			quad(
				out,
				f,
				[
					[a, top, 0],
					[b, top, 0],
					[b, top + q - 0.08, 0],
					[a, top + p - 0.08, 0],
				],
				wall,
				{ from: [a, top] },
			);
			quad(
				out,
				f,
				[
					[a, top + p - 0.08, 0],
					[b, top + q - 0.08, 0],
					[b, top + q, -0.1],
					[a, top + p, -0.1],
				],
				wall,
				{ from: [a, top + p] },
			);
			quad(
				out,
				f,
				[
					[a, top + p, -0.1],
					[b, top + q, -0.1],
					[b, top + q, -thick],
					[a, top + p, -thick],
				],
				wall,
				{ from: [a, 0] },
			);
		}
		for (const side of [-1, 1])
			board(
				out,
				f,
				[side < 0 ? -half : half - thick, top, -deep],
				[side < 0 ? -half + thick : half, top + rim - 0.03, -0.1],
				wall,
				{ but: "d", laid: true },
			);
	} else {
		const cap: Of = {
			stuff: "plaster",
			tint: style.has?.bands ?? toned(wall.tint, 0.9),
			seed: 7,
		};
		board(out, f, [-half, top, -thick], [half, top + rim, 0], wall, {
			but: "d",
			laid: true,
		});
		for (const side of [-1, 1])
			board(
				out,
				f,
				[side < 0 ? -half : half - thick, top, -deep],
				[side < 0 ? -half + thick : half, top + rim, -thick],
				wall,
				{ but: "d", laid: true },
			);
		if (over) {
			board(
				out,
				f,
				[-half - 0.02, top + rim - 0.3, 0],
				[half + 0.02, top + rim - 0.12, over * 0.6],
				cap,
				{ but: "b" },
			);
			board(
				out,
				f,
				[-half - 0.04, top + rim - 0.12, 0],
				[half + 0.04, top + rim, over],
				cap,
				{ but: "b" },
			);
			if (over > 0.2)
				for (let x = -half + 0.2; x < half; x += 0.52)
					board(
						out,
						f,
						[x, top + rim - 0.5, 0],
						[x + 0.12, top + rim - 0.3, over * 0.5],
						cap,
						{ but: "bt" },
					);
		} else
			board(
				out,
				f,
				[-half - 0.03, top + rim, -thick - 0.03],
				[half + 0.03, top + rim + 0.07, 0.04],
				cap,
			);
	}
	quad(
		out,
		f,
		[
			[-half, top + 0.02, 0],
			[half, top + 0.02, 0],
			[half, top + 0.02, -deep],
			[-half, top + 0.02, -deep],
		],
		{ stuff: style.roof.stuff, tint: style.roof.tints[0]!, seed: 2 },
	);
	return top + rim;
}
type Sloped = Under & {
	kind: RoofKind;
	covers: Of;
	attic: Trim;
	left: boolean;
	right: boolean;
};
/** Two slopes, with the ridge along the front or back from it. */
export function sloped(
	out: Built,
	f: Frame,
	{ half, deep, top, kind, covers, wall, style, attic, left, right }: Sloped,
	chance: Chance,
) {
	const { pitch, over } = style.roof;
	const across = kind === "gable" ? half : deep / 2;
	const high = across * pitch;
	/** So far it goes out over the walls at its ends. */
	const reach = kind === "gable" ? over : 0.22;
	const thick =
		style.roof.stuff === "smoked-tile" || style.roof.stuff === "clay"
			? 0.16
			: 0.11;
	const wood: Of = {
		stuff: "timber",
		tint: style.has?.beams ?? style.has?.ends ?? [0.4, 0.34, 0.28],
		seed: Math.floor(chance() * 256),
	};
	/** One slope: its foot from `a` to `b` where it meets the wall, `s` its side, given as if the ridge ran along x with this slope towards +z. */
	const slope = (own: Frame, a: number, b: number) => {
		const [foot, ridge] = [-over * pitch + 0.02, high + 0.02];
		const up = Math.hypot(1, pitch);
		const n: V3 = [0, 1 / up, pitch / up];
		const lift = (
			y: number,
			z: number,
			by: number,
		): readonly [number, number] => [y + n[1] * by, z + n[2] * by];
		const [y0, z0] = lift(foot, over, thick);
		const [y1, z1] = lift(ridge, -across, thick);
		quad(
			out,
			own,
			[
				[a, y0, z0],
				[b, y0, z0],
				[b, y1, z1],
				[a, y1, z1],
			],
			covers,
			{ from: [a, 0] },
		);
		quad(
			out,
			own,
			[
				[a, foot, over],
				[b, foot, over],
				[b, y0, z0],
				[a, y0, z0],
			],
			{ ...covers, stuff: covers.stuff === "planks" ? "timber" : covers.stuff },
		);
		quad(
			out,
			own,
			[
				[b, foot, over],
				[a, foot, over],
				[a, 0.02, 0],
				[b, 0.02, 0],
			],
			wood,
			{ open: [0.55, 0.55, 0.35, 0.35] },
		);
		// Its ends: a board along each, down from the ridge.
		for (const [x, side] of [
			[a, -1],
			[b, 1],
		] as const) {
			const four = [
				[x, foot - 0.06, over],
				[x, ridge - 0.06, -across],
				[x, y1 + 0.02, z1],
				[x, y0 + 0.02, z0],
			] as const;
			const outer = [four[1], four[0], four[3], four[2]] as const;
			quad(out, own, side < 0 ? outer : four, wood);
			// From below one sees its inner side too, and the boards under the tiles as far as the wall.
			const [p, q, r, t] = (side < 0 ? four : outer).map(([px, py, pz]): V3 => [
				px - side * 0.04,
				py,
				pz,
			]) as [V3, V3, V3, V3];
			quad(out, own, [p, q, r, t], wood);
			const inner = x - side * reach;
			const [l, m] = side < 0 ? [x, inner] : [inner, x];
			quad(
				out,
				own,
				[
					[m, 0.02, 0],
					[l, 0.02, 0],
					[l, ridge, -across],
					[m, ridge, -across],
				],
				wood,
				{ open: [0.55, 0.55, 0.55, 0.55] },
			);
		}
		for (let x = a + 0.3; over > 0.3 && x < b; x += 0.6)
			bar(
				out,
				own,
				[x, foot - 0.05, over - 0.05],
				[x, 0.0, -0.05],
				0.08,
				0.1,
				wood,
			);
		return y1;
	};
	if (kind === "gable") {
		// The wall goes up under both slopes, with a small window in it.
		const small = high > 1.9;
		const hole: Hole = {
			x: 0,
			y: top + 0.5,
			wide: 0.8,
			high: Math.min(1.05, high * 0.42),
			head: attic.round?.stuff === "timber" ? "flat" : style.window.head,
		};
		if (small) windowIn(out, f, hole, attic, chance);
		sheet(
			out,
			f,
			[
				[-half, top],
				[half, top],
				[0, top + high],
			],
			small ? [edgeOf(hole)] : [],
			0,
			wall,
		);
		if (style.has?.beams) {
			const w = 0.14;
			bar(
				out,
				f,
				[-half + 0.1, top + 0.12, 0.008],
				[-0.02, top + high - 0.1, 0.008],
				w,
				0.028,
				wood,
				[0, 0, 1],
			);
			bar(
				out,
				f,
				[half - 0.1, top + 0.12, 0.008],
				[0.02, top + high - 0.1, 0.008],
				w,
				0.028,
				wood,
				[0, 0, 1],
			);
			if (small)
				for (const x of [-0.55, 0.55])
					board(
						out,
						f,
						[x - w / 2, top, 0],
						[x + w / 2, top + high - Math.abs(x) * pitch - 0.12, 0.026],
						wood,
						{ but: "bd" },
					);
			board(
				out,
				f,
				[-half * 0.45, top + high * 0.55 - w / 2, 0],
				[half * 0.45, top + high * 0.55 + w / 2, 0.027],
				wood,
				{ but: "b" },
			);
		}
		quad(
			out,
			f,
			[
				[half, top, -deep],
				[-half, top, -deep],
				[0, top + high, -deep],
				[0, top + high, -deep],
			],
			wall,
		);
		slope(within(f, [half, top, 0], Math.PI / 2), -reach, deep + 0.1);
		slope(within(f, [-half, top, 0], -Math.PI / 2), -deep - 0.1, reach);
	} else {
		slope(
			within(f, [0, top, 0]),
			-half - (left ? reach : 0),
			half + (right ? reach : 0),
		);
		slope(
			within(f, [0, top, -deep], Math.PI),
			-half - (right ? reach : 0),
			half + (left ? reach : 0),
		);
		for (const [side, shown] of [
			[-1, left],
			[1, right],
		] as const)
			if (shown)
				sheet(
					out,
					within(
						f,
						[side * half, top, side > 0 ? 0 : -deep],
						(side * Math.PI) / 2,
					),
					[
						[0, 0],
						[deep, 0],
						[deep / 2, high],
					],
					[],
					0,
					wall,
				);
	}
	// Along the ridge a row of round tiles, or a board.
	const ridge = top + high + thick * Math.hypot(1, pitch);
	const cap: Of = {
		...covers,
		stuff: covers.stuff === "planks" ? "timber" : covers.stuff,
	};
	const size = covers.stuff === "smoked-tile" ? 0.3 : 0.17;
	if (kind === "gable")
		board(
			out,
			f,
			[-size / 2, ridge - 0.09, -deep - 0.1],
			[size / 2, ridge + size * 0.35, reach],
			cap,
		);
	else
		board(
			out,
			f,
			// (It ends a little over the boards at the roof's ends, not in one plane with them.)
			[-half - (left ? reach + 0.012 : 0), ridge - 0.09, -deep / 2 - size / 2],
			[
				half + (right ? reach + 0.012 : 0),
				ridge + size * 0.35,
				-deep / 2 + size / 2,
			],
			cap,
		);
	const chimney = style.has?.chimney;
	if (chimney && chance() < 0.75) {
		const x =
			kind === "gable"
				? half * (chance() < 0.5 ? -0.42 : 0.42)
				: half * (chance() < 0.5 ? -0.66 : 0.66);
		const z = kind === "gable" ? -deep * 0.42 : -deep * 0.36;
		const from = kind === "gable" ? top + high * 0.4 : top + high * 0.5;
		const up = ridge + 0.55 + 0.3 * chance();
		board(
			out,
			f,
			[x - 0.33, from, z - 0.28],
			[x + 0.33, up, z + 0.28],
			{ ...chimney, seed: 6 },
			{ but: "d", laid: true },
		);
		board(
			out,
			f,
			[x - 0.39, up, z - 0.34],
			[x + 0.39, up + 0.1, z + 0.34],
			{ ...chimney, tint: toned(chimney.tint, 0.85), seed: 6 },
			{ laid: true },
		);
		for (const s of [-0.14, 0.14])
			turned(
				out,
				f,
				[x + s, up + 0.1, z],
				[
					[0.09, 0],
					[0.075, 0.3],
					[0.05, 0.3],
					[0, 0.18],
				],
				{ stuff: "plaster", tint: [0.55, 0.42, 0.35], seed: 8 },
				8,
			);
		return up + 0.4;
	}
	return ridge + 0.1;
}
type V3 = readonly [number, number, number];
/** The low roof over the front of a townhouse, on arms out of its wall; and a cloth over its door. */
export function lean(
	out: Built,
	f: Frame,
	half: number,
	top: number,
	covers: Of,
	tint: Rgb,
) {
	const [z, drop, y] = [1.05, 0.42, top + 0.08];
	quad(
		out,
		f,
		[
			[-half - 0.1, y - drop, z],
			[half + 0.1, y - drop, z],
			[half + 0.1, y, 0],
			[-half - 0.1, y, 0],
		],
		covers,
		{ from: [-half, 0] },
	);
	quad(
		out,
		f,
		[
			[-half - 0.1, y - drop - 0.12, z],
			[half + 0.1, y - drop - 0.12, z],
			[half + 0.1, y - drop, z],
			[-half - 0.1, y - drop, z],
		],
		covers,
	);
	const wood: Of = { stuff: "timber", tint, seed: 11 };
	quad(
		out,
		f,
		[
			[half + 0.1, y - drop - 0.12, z],
			[-half - 0.1, y - drop - 0.12, z],
			[-half - 0.1, y - 0.12, 0],
			[half + 0.1, y - 0.12, 0],
		],
		wood,
		{ open: [0.55, 0.55, 0.3, 0.3] },
	);
	for (let x = -half + 0.05; x <= half; x += 0.45)
		bar(
			out,
			f,
			[x, y - 0.14, 0],
			[x, y - drop - 0.15, z - 0.04],
			0.06,
			0.07,
			wood,
		);
	for (const side of [-1, 1]) {
		const x = side * (half + 0.1);
		const four = [
			[x, y - drop - 0.14, z],
			[x, y - 0.14, 0],
			[x, y + 0.03, 0],
			[x, y - drop + 0.03, z],
		] as const;
		quad(out, f, side < 0 ? [four[1], four[0], four[3], four[2]] : four, wood);
	}
}
