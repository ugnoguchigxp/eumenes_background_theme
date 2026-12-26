/** What is at the edge of something flat: the threads that hang out of a carpet's ends, and the seam that goes round it. */
import type { Mesh } from "../mesh";
import { cross, unit, type V } from "../vector";
import type { Line } from "./sheet";

/** A place on a sheet that lies along a line: so far across, so far along, and so high over its underside. */
export type Lying = (x: number, far: number, up: number) => V;
/** All of it is counted from the middle of the line, as `sheetOf` counts it. */
export function lyingOn(line: Line): Lying {
	const all = line.stops.map((far) => line.at(far).z);
	const middle = (Math.min(...all) + Math.max(...all)) / 2;
	return (x, far, up) => {
		const { y, z, turn } = line.at(far);
		return [x, y + Math.cos(turn) * up, z - middle - Math.sin(turn) * up];
	};
}

/** Some round things, each a ring of corners after the other, joined. */
function rings(
	all: readonly (readonly { at: V; out: V }[])[][],
	closed: boolean,
): Mesh {
	const position: number[] = [];
	const normal: number[] = [];
	const index: number[] = [];
	for (const one of all) {
		const first = position.length / 3;
		const round = one[0]!.length;
		for (const ring of one)
			for (const { at, out } of ring) {
				position.push(...at);
				normal.push(...out);
			}
		const many = one.length;
		for (let i = 0; i < (closed ? many : many - 1); i++)
			for (let k = 0; k < round; k++) {
				const [a, b] = [i, (i + 1) % many].map(
					(r) => first + r * round + k,
				) as [number, number];
				const [c, d] = [i, (i + 1) % many].map(
					(r) => first + r * round + ((k + 1) % round),
				) as [number, number];
				index.push(a, b, c, c, b, d);
			}
	}
	return {
		position: new Float32Array(position),
		normal: new Float32Array(normal),
		index: new Uint32Array(index),
		extra: {},
	};
}

/** So many tassels hang each their own way, and the next so many as those: nobody sees it, and a file has to hold no more. */
const OWN = 6;

/** Tassels at its ends, or at the first alone, each knotted at the edge, and lying on the floor from there on. */
export function fringeOf(
	{ long }: Line,
	lies: Lying,
	half: (far: number) => number,
	{
		hangs,
		apart,
		thick,
		chance,
		both = true,
	}: {
		hangs: number;
		apart: number;
		thick: number;
		chance: () => number;
		both?: boolean;
	},
): Mesh {
	const all: { at: V; out: V }[][][] = [];
	const ways = Array.from({ length: OWN }, () => ({
		sway: (chance() - 0.5) * 0.35,
		own: hangs * (0.88 + 0.12 * chance()),
	}));
	for (const end of both ? [0, long] : [0]) {
		// (What it is fastened to is a little way in, for an oval has no width at its very end.)
		const wide = 2 * half(Math.abs(end - long * 0.004));
		const many =
			OWN * Math.round(wide / apart / OWN) || Math.floor(wide / apart);
		const g = end ? 1 : -1;
		for (let i = 0; i < many; i++) {
			const x = ((i + 0.5) / many - 0.5) * wide * (1 - (0.2 * apart) / wide);
			const { sway, own } = ways[i % OWN]!;
			const from = lies(x, end, thick * 0.6);
			const one = (
				[
					[-0.02, 0.85, thick * 0.6],
					[0.78, 1.2, thick * 0.35],
					[1, 0.3, thick * 0.12],
				] as const
			).map(([t, wideness, up]) => {
				const middle: V = [
					from[0] + sway * own * t * t,
					// (It comes down to the floor at once, for it is soft.)
					from[1] - thick * 0.6 + up,
					from[2] + g * own * t,
				];
				return Array.from({ length: 3 }, (_, k) => {
					const turn = Math.PI / 2 - (g * k * 2 * Math.PI) / 3;
					const [c, s] = [Math.cos(turn), Math.sin(turn)];
					return {
						at: [
							middle[0] + c * wideness * apart * 0.4,
							middle[1] + s * up,
							middle[2],
						] as V,
						out: unit([c, s, 0]),
					};
				});
			});
			all.push(one);
		}
	}
	return rings(all, false);
}

/** A seam all round its edge, as thick as the sheet is. */
export function seamOf(
	lies: Lying,
	/** Its outline from corner to corner: how far across and along. */
	places: readonly (readonly [x: number, far: number])[],
	up: number,
	round: number,
	side = 5,
): Mesh {
	const all = places.map(([x, far]) => lies(x, far, up));
	const many = all.length;
	const ring = all.map((at, i) => {
		const [before, after] = [all[(i + many - 1) % many]!, all[(i + 1) % many]!];
		const way = unit([
			after[0] - before[0],
			after[1] - before[1],
			after[2] - before[2],
		]);
		// (Away from the sheet, and up from it.)
		const over = lies(places[i]![0], places[i]![1], up + 1);
		const high: V = [over[0] - at[0], over[1] - at[1], over[2] - at[2]];
		const out = unit(cross(way, high));
		const top = unit(cross(out, way));
		return Array.from({ length: side }, (_, k) => {
			const turn = (k / side) * Math.PI * 2;
			const [c, s] = [Math.cos(turn), Math.sin(turn)];
			const look: V = [
				out[0] * c + top[0] * s,
				out[1] * c + top[1] * s,
				out[2] * c + top[2] * s,
			];
			return {
				at: [
					at[0] + look[0] * round,
					at[1] + look[1] * round,
					at[2] + look[2] * round,
				] as V,
				out: look,
			};
		});
	});
	return rings([ring], true);
}
