/**
 * Lays the island, as the theme gets it, beside the survey: how far its roofs and walls are off, and its outline as one
 * sees it from the bridge. The lines it has to keep are those of ../../spec/mont-saint-michel-2026-12-24.md.
 */
import { join } from "node:path";
import sharp from "sharp";
import { Vector3 } from "three";
import { readIsland } from "../../src/themes/mont/load";
import { sources } from "./sources";

type Place = [number, number];
type Table = {
	houses: { parts: { poly: Place[] }[] }[];
	/** The map's outline of it, which has the bushes at its foot too, and what stands there. */
	abbey: Place[][];
	standing: Place[][];
	towers: Record<string, { poly: Place[] }>;
	walls: Record<string, number[][]>;
	trees: [number, number, number, number, number][];
};
/** The part of the survey that is looked at, in cells of half a metre: west and north sides, and how many. */
const WEST = -130;
const NORTH = 130;
const WIDE = 480;
const HIGH = 500;
const CELL = 0.5;
/** `surface.bil`: its own west and north sides, and cells to a side. */
const whole = { west: -300, north: 300, cells: 1200 };
/** The rest: whatever else there is on the rock, from ground to garden walls. */
const KINDS = ["abbey", "ramparts", "village", "rest"] as const;
const TREE = 255;
/** Metres: from there up is the rock, and no sand. */
const ROCK = 8;
type Kind = (typeof KINDS)[number];

async function surveyed(name: string) {
	const all = new Float32Array(
		await Bun.file(join(sources, name)).arrayBuffer(),
	);
	const left = (WEST - whole.west) / CELL;
	const top = (whole.north - NORTH) / CELL;
	return Float32Array.from(
		{ length: WIDE * HIGH },
		(_, i) =>
			all[(top + Math.floor(i / WIDE)) * whole.cells + left + (i % WIDE)]!,
	);
}

/** The highest of the island over the middle of each cell. */
async function built(file: Uint8Array) {
	const { shapes } = await readIsland(new Uint8Array(file).buffer);
	const top = new Float32Array(WIDE * HIGH).fill(-99);
	let triangles = 0;
	const v = new Vector3();
	for (const { geometry, matrix } of shapes) {
		const from = geometry.getAttribute("position");
		const index = geometry.index!;
		// In cells: right, down, and up in metres.
		const at = Array.from({ length: from.count }, (_, i): Corner => {
			v.fromBufferAttribute(from, i).applyMatrix4(matrix);
			return [(v.x - WEST) / CELL - 0.5, (NORTH + v.z) / CELL - 0.5, v.y];
		});
		triangles += index.count / 3;
		for (let i = 0; i < index.count; i += 3)
			fill(
				top,
				at[index.getX(i)]!,
				at[index.getX(i + 1)]!,
				at[index.getX(i + 2)]!,
			);
	}
	return { top, triangles };
}
type Corner = readonly [number, number, number];
function fill(top: Float32Array, a: Corner, b: Corner, c: Corner) {
	const twice = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
	if (Math.abs(twice) < 1e-9) return;
	const range = (k: 0 | 1, most: number) => [
		Math.max(0, Math.ceil(Math.min(a[k], b[k], c[k]))),
		Math.min(most - 1, Math.floor(Math.max(a[k], b[k], c[k]))),
	];
	const [x0, x1] = range(0, WIDE) as [number, number];
	const [y0, y1] = range(1, HIGH) as [number, number];
	for (let y = y0; y <= y1; y++)
		for (let x = x0; x <= x1; x++) {
			const v =
				((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / twice;
			const w =
				((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / twice;
			if (v < -1e-6 || w < -1e-6 || v + w > 1 + 1e-6) continue;
			const z = a[2] + (b[2] - a[2]) * v + (c[2] - a[2]) * w;
			const i = y * WIDE + x;
			if (z > top[i]!) top[i] = z;
		}
}

/** What each cell belongs to: 1… for the kinds, 0 for the sand, `TREE` for what a tree covers. */
function owners(table: Table, ground: Float32Array) {
	const own = Uint8Array.from(ground, (v) =>
		v > ROCK ? 1 + KINDS.indexOf("rest") : 0,
	);
	const each = (
		[x0, x1, y0, y1]: number[],
		mark: (x: number, y: number, i: number) => void,
	) => {
		for (let row = 0; row < HIGH; row++)
			for (let column = 0; column < WIDE; column++) {
				const x = WEST + (column + 0.5) * CELL;
				const y = NORTH - (row + 0.5) * CELL;
				if (x >= x0! && x <= x1! && y >= y0! && y <= y1!)
					mark(x, y, row * WIDE + column);
			}
	};
	const bounds = (places: readonly (readonly number[])[], more = 0) => [
		Math.min(...places.map((p) => p[0]!)) - more,
		Math.max(...places.map((p) => p[0]!)) + more,
		Math.min(...places.map((p) => p[1]!)) - more,
		Math.max(...places.map((p) => p[1]!)) + more,
	];
	const filled = (poly: Place[], kind: Kind, trees = false) =>
		each(bounds(poly), (x, y, i) => {
			let inside = false;
			poly.forEach(([ax, ay], k) => {
				const [bx, by] = poly[(k + 1) % poly.length]!;
				if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
					inside = !inside;
			});
			if (inside && !(trees && own[i] === TREE))
				own[i] = 1 + KINDS.indexOf(kind);
		});
	for (const [x, y, , , radius] of table.trees)
		each([x - radius, x + radius, y - radius, y + radius], (px, py, i) => {
			if (Math.hypot(px - x, py - y) < radius + 0.5) own[i] = TREE;
		});
	for (const way of Object.values(table.walls))
		way.slice(1).forEach((b, k) => {
			const a = way[k]!;
			const thick = a[3]!;
			if (a[7] || b[7]) return;
			const [ax, ay, bx, by] = [a[0]!, a[1]!, b[0]!, b[1]!];
			const long = Math.hypot(bx - ax, by - ay) || 1;
			const d = [(bx - ax) / long, (by - ay) / long];
			each(bounds([a, b], 3), (x, y, i) => {
				const t = (x - ax) * d[0]! + (y - ay) * d[1]!;
				// To the right lies the outside.
				const aside = (x - ax) * d[1]! - (y - ay) * d[0]!;
				if (t >= 0 && t <= long && aside > -thick && aside < a[5]! - 0.25)
					own[i] = 2;
			});
		});
	for (const house of table.houses)
		for (const part of house.parts) filled(part.poly, "village");
	for (const tower of Object.values(table.towers))
		filled(tower.poly, "ramparts");
	for (const poly of table.abbey) filled(poly, "abbey", true);
	for (const poly of table.standing) filled(poly, "abbey");
	return own;
}

const share = (sorted: number[], of: number) =>
	sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * of))]!;
/** How far off the heights are: cell on cell, and with the nearest of the cells beside it. */
function heights(top: Float32Array, survey: Float32Array, own: Uint8Array) {
	return KINDS.map((kind, k) => {
		const strict: number[] = [];
		const beside: number[] = [];
		for (let i = 0; i < own.length; i++) {
			if (own[i] !== k + 1) continue;
			strict.push(Math.abs(top[i]! - survey[i]!));
			let least = Infinity;
			for (const dy of [-1, 0, 1])
				for (const dx of [-1, 0, 1])
					least = Math.min(
						least,
						Math.abs(top[i + dy * WIDE + dx]! - survey[i]!),
						Math.abs(top[i]! - survey[i + dy * WIDE + dx]!),
					);
			beside.push(least);
		}
		for (const list of [strict, beside]) list.sort((a, b) => a - b);
		return {
			kind,
			cells: strict.length,
			median: share(strict, 0.5),
			most: share(strict, 0.9),
			besideMedian: share(beside, 0.5),
			besideMost: share(beside, 0.9),
		};
	});
}

/** The outline against the sky from a place on the bridge: for each direction how high it stands, in metres there. */
function outline(top: Float32Array, eye: readonly [number, number, number]) {
	const lines: { rise: number; away: number }[] = [];
	const middle = Math.atan2(5 - eye[1], -25 - eye[0]);
	for (let k = -400; k <= 400; k++) {
		const turn = middle + (k / 400) * 0.42;
		const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
		let best = { rise: -1, away: 0 };
		for (let away = 60; away < 620; away += CELL / 2) {
			const column = Math.floor((eye[0] + dx * away - WEST) / CELL);
			const row = Math.floor((NORTH - eye[1] - dy * away) / CELL);
			if (column < 0 || row < 0 || column >= WIDE || row >= HIGH) continue;
			const rise = (top[row * WIDE + column]! - eye[2]) / away;
			if (rise > best.rise) best = { rise, away };
		}
		lines.push(best);
	}
	return lines;
}

/** Blue is too low, red too high: white where it is right. */
async function drawn(
	top: Float32Array,
	survey: Float32Array,
	own: Uint8Array,
	to: string,
) {
	const pixels = new Uint8Array(WIDE * HIGH * 3);
	for (let i = 0; i < own.length; i++) {
		const off = Math.max(-1, Math.min(1, (top[i]! - survey[i]!) / 4));
		const pale = own[i] === 0 || own[i] === TREE ? 0.45 : 1;
		pixels.set(
			[1 + Math.min(0, off), 1 - Math.abs(off), 1 - Math.max(0, off)].map(
				(v) => v * 255 * pale,
			),
			i * 3,
		);
	}
	await sharp(pixels, { raw: { width: WIDE, height: HIGH, channels: 3 } })
		.resize(WIDE * 2, HIGH * 2, { kernel: "nearest" })
		.webp({ quality: 90 })
		.toFile(to);
}

export async function checked(file: Uint8Array, table: Table, picture: string) {
	const [{ top, triangles }, surface, ground] = await Promise.all([
		built(file),
		surveyed("surface.bil"),
		surveyed("ground.bil"),
	]);
	const own = owners(table, ground);
	const found = heights(top, surface, own);
	const m = (v: number) => v.toFixed(2);
	for (const one of found)
		console.log(
			`${one.kind}: ${one.cells} cells, median ${m(one.median)} m, 90% ${m(one.most)} m; a cell aside ${m(one.besideMedian)} m, ${m(one.besideMost)} m`,
		);
	// What is taken for a tree is looked at nowhere. In the map's outline of the abbey that may hide what has not been built.
	const framed = owners({ ...table, trees: [] }, ground);
	const hidden = own.reduce(
		(sum, kind, i) => sum + Number(kind === TREE && framed[i] === 1),
		0,
	);
	const all = heights(top, surface, framed)[0]!;
	console.log(
		`${hidden} cells of the abbey's outline are taken for trees; with them its median is ${m(all.median)} m, 90% ${m(all.most)} m`,
	);
	// (No tree is in either outline, for the island's own stand in the theme.)
	const bare = (from: Float32Array, but: Uint8Array) =>
		from.map((v, i) => (own[i] === TREE && but[i] !== 1 ? ground[i]! : v));
	const [none, abbey] = [own, framed].map(
		(but) => [bare(top, but), bare(surface, but)] as const,
	);
	const outlines = (
		[
			[73.8, -356.3, 11.2],
			[2, -257, 9.6],
		] as const
	).map((eye) => {
		const off = ([ours, theirs]: NonNullable<typeof none>, reach: number) => {
			const [a, b] = [outline(ours, eye), outline(theirs, eye)];
			return a
				.map((one, i) =>
					Math.min(
						...b
							.slice(Math.max(0, i - reach), i + reach + 1)
							.map((o) => Math.abs(o.rise - one.rise) * Math.max(o.away, 60)),
					),
				)
				.filter((_, i) => a[i]!.away > 0)
				.sort((x, y) => x - y);
		};
		const said = (list: number[]) =>
			`median ${m(share(list, 0.5))} m, 90% ${m(share(list, 0.9))} m, within 1 m ${Math.round((list.filter((v) => v <= 1).length / list.length) * 100)}%`;
		const strict = off(none!, 0);
		// (Two of these directions are apart by as much as a cell and a half is wide there.)
		console.log(
			`outline from ${eye.join(", ")}: ${said(strict)}; a direction aside ${said(off(none!, 1))}; with the cells taken for trees ${said(off(abbey!, 0))}`,
		);
		return { median: share(strict, 0.5), most: share(strict, 0.9) };
	});
	await drawn(top, surface, own, picture);
	console.log(
		`${triangles} triangles, ${(file.length / 1e6).toFixed(2)} MB; ${picture}`,
	);
	return { found, outlines, triangles };
}
