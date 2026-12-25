/**
 * Two faces in one plane flicker where both show: from picture to picture now the one, now the other
 * is a hair nearer to the eye. So nothing that is built of boxes may be built like that. This finds
 * such places.
 */
import { BLOCK, STRIDE } from "../src/parts/town/kinds";

/** Metres from the eye that are looked at; of a street, those within which blocks are built whole (../src/parts/town/town.ts). */
const NEAR = 190;
/** Metres from the eye that a pixel is as wide as one metre is long, 1080 of them high. */
const PIXEL = 0.0009;
/** What tells two depths apart: 24 bits from the camera's near plane on. */
const DEPTHS = 2 ** 24;
/** Closer than this, two planes are looked at more closely; further apart, none flicker within 160 m of one who walks. */
const CLOSE = 0.015;
/** Square metres: here and there a pipe meets another by chance. */
const LEAST = 0.05;

export type V = readonly [number, number, number];
const less = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
];
const on = (p: V, way: V, by: number): V => [
	p[0] + way[0] * by,
	p[1] + way[1] * by,
	p[2] + way[2] * by,
];
const mean = (ps: readonly V[]): V =>
	ps.reduce<V>((sum, p) => on(sum, p, 1 / ps.length), [0, 0, 0]);

type Bounds = { low: V; high: V };
const boundsOf = (ps: readonly V[]): Bounds => {
	const of = (pick: (...values: number[]) => number) =>
		[0, 1, 2].map((i) => pick(...ps.map((p) => p[i]!))) as unknown as V;
	return { low: of(Math.min), high: of(Math.max) };
};
const meet = (a: Bounds, b: Bounds, by = 0) =>
	a.low[0] - by < b.high[0] &&
	b.low[0] - by < a.high[0] &&
	a.low[1] - by < b.high[1] &&
	b.low[1] - by < a.high[1] &&
	a.low[2] - by < b.high[2] &&
	b.low[2] - by < a.high[2];

type Face = Bounds & { corners: V[]; middle: V; out: V };
/** A box as it is drawn, or one of the pieces that it is drawn in along a bend. */
type Piece = Bounds & { of: Box; faces: Face[] };
/** What a box is, and where, for whoever is to find it. */
export type Box = { kind: number; size: readonly number[]; at: string };
/** Of the corners below, whose bits say on which side they are: one face after the other, going round it. */
const SIDES = [
	[1, 5, 7, 3],
	[0, 4, 6, 2],
	[4, 5, 7, 6],
	[0, 1, 3, 2],
	[2, 3, 7, 6],
	[0, 1, 5, 4],
];
/** The piece whose eight corners are these, each of whose bits says on which side it is: along, up, across. */
export function pieceOf(of: Box, corners: readonly V[]): Piece {
	const inside = mean(corners);
	const faces = SIDES.map((ids): Face => {
		const own = ids.map((i) => corners[i]!);
		const middle = mean(own);
		const normal = cross(less(own[2]!, own[0]!), less(own[3]!, own[1]!));
		const size = Math.hypot(...normal);
		const way = dot(normal, less(middle, inside)) < 0 ? -1 : 1;
		const out = on([0, 0, 0], normal, way / (size || 1));
		return { ...boundsOf(own), corners: own, middle, out };
	});
	return { ...boundsOf(corners), of, faces };
}
export const turned = (x: number, z: number, by: number) =>
	[
		x * Math.cos(by) - z * Math.sin(by),
		x * Math.sin(by) + z * Math.cos(by),
	] as const;
/** The corners of a box of a town from one share of its width to another, as `boxVertex` puts them (../src/parts/town/box-glsl.ts). */
function cornersOf(
	row: readonly number[],
	origin: readonly [number, number],
	from: number,
	to: number,
) {
	const [px, py, pz, heading, width, height, depth] = row as [
		...V,
		number,
		...V,
	];
	const [u, shear, bend, yaw] = [row[13]!, row[14]!, row[16]!, row[18]!];
	return Array.from({ length: 8 }, (_, i): V => {
		const along = (i & 1 ? to : from) * width;
		let [x, z] = turned(along, (i & 4 ? 0.5 : -0.5) * depth, yaw);
		if (bend) {
			const by = (bend * x) / Math.max(1 - bend * u, 0.05);
			const across = u + z;
			x = (1 / bend - across) * Math.sin(by);
			z = (1 - Math.cos(by)) / bend + across * Math.cos(by) - u;
		}
		[x, z] = turned(x, z, heading);
		const y = (i & 2 ? height : 0) + shear * along;
		return [x + px + origin[0], y + py, z + pz + origin[1]];
	});
}
/** What the kinds of box are called; those that are all of one colour, and those one sees through or past. */
export type Look = {
	kinds: Readonly<Record<string, number>>;
	plain: readonly number[];
	clear: readonly number[];
	/** Metres to the camera's near plane. */
	near: number;
};
/** What is looked through: its boxes, one stretch after another, and from where one sees those of a stretch. */
export type Scene = Look & {
	pieces(index: number): Piece[];
	eyes(index: number): V[];
};
/** A road, and the lists of plain boxes that are built along it; its cylinders and its props are not among them. */
export type Town = Omit<Look, "near"> & {
	road: { at(s: number): { x: number; y: number; z: number } };
	/** Pieces that a box is drawn in along a bend. */
	cuts: number;
	build(index: number): {
		origin: readonly [number, number];
		lists: readonly (readonly number[])[];
	};
};
/** A town as one who walks in it sees it (../src/places/town/scene.ts). */
export const walked = ({ road, cuts, build, ...look }: Town): Scene => ({
	...look,
	near: 0.2,
	pieces(index) {
		const { origin, lists } = build(index);
		return lists.flatMap((list) =>
			Array.from({ length: list.length / STRIDE }, (_, i) => {
				const row = list.slice(i * STRIDE, (i + 1) * STRIDE);
				const parts = row[16] ? cuts : 1;
				const of = {
					kind: row[7]!,
					size: row.slice(4, 7),
					at: `${row[12]!.toFixed(1)}, ${row[13]!.toFixed(2)}`,
				};
				return Array.from({ length: parts }, (_, k) =>
					pieceOf(
						of,
						cornersOf(row, origin, k / parts - 0.5, (k + 1) / parts - 0.5),
					),
				);
			}).flat(),
		);
	},
	eyes(index) {
		const middle = (index + 0.5) * BLOCK;
		const eyes: V[] = [];
		for (let back = -14; back < NEAR && back < middle; back += 3) {
			const { x, y, z } = road.at(middle - back);
			eyes.push([x, y + 2.2, z]);
		}
		return eyes;
	},
});

const within = (piece: Piece, p: V) =>
	p[0] > piece.low[0] &&
	p[0] < piece.high[0] &&
	p[1] > piece.low[1] &&
	p[1] < piece.high[1] &&
	p[2] > piece.low[2] &&
	p[2] < piece.high[2] &&
	piece.faces.every(({ middle, out }) => dot(less(p, middle), out) < 0);
/** Whether `p`, in the plane of a face, lies on it. */
function covers({ corners, out }: Face, p: V) {
	const sides = corners.map((corner, i) =>
		Math.sign(
			dot(cross(less(corners[(i + 1) % 4]!, corner), less(p, corner)), out),
		),
	);
	return !(sides.includes(1) && sides.includes(-1));
}
/** Whether a piece stands somewhere on the line from `p` to `eye`. */
function hides(piece: Piece, p: V, eye: V) {
	let [enters, leaves] = [0, 1];
	const way = less(eye, p);
	for (const { middle, out } of piece.faces) {
		const by = dot(way, out);
		const off = dot(less(p, middle), out);
		if (by > 0) leaves = Math.min(leaves, -off / by);
		else if (by < 0) enters = Math.max(enters, -off / by);
		else if (off > 0) return false;
		if (enters >= leaves) return false;
	}
	return enters < leaves;
}

/** Where `face`, seen straight on, lies over `other`: the corners of that piece. */
const over = (face: Face, other: Face) =>
	other.corners.reduce((corners, from, i) => {
		const along = less(other.corners[(i + 1) % 4]!, from);
		const across = cross(other.out, along);
		const inwards = dot(less(other.middle, from), across) < 0 ? -1 : 1;
		const inside = (p: V) => dot(less(p, from), across) * inwards;
		return corners.flatMap((p, k) => {
			const next = corners[(k + 1) % corners.length]!;
			const [here, there] = [inside(p), inside(next)];
			const cut = on(p, less(next, p), here / (here - there));
			return [
				...(here >= 0 ? [p] : []),
				...(here >= 0 !== there >= 0 ? [cut] : []),
			];
		});
	}, face.corners);

/** Places that are looked at where two faces lie over one another, so many each way. */
const GRID = 8;
type Place = { p: V; gap: number };
/** Where two faces lie in one plane: places there, how large it is and how thin. */
function shared(a: Face, b: Face) {
	if (dot(a.out, b.out) < 0.9999 || !meet(a, b, CLOSE)) return;
	const corners = over(a, b);
	const doubled = corners.reduce<V>(
		(sum, p, i) =>
			on(
				sum,
				cross(
					less(p, corners[0]!),
					less(corners[(i + 1) % corners.length]!, corners[0]!),
				),
				1,
			),
		[0, 0, 0],
	);
	const area = Math.hypot(...doubled) / 2;
	if (area < LEAST) return;
	// (Along the longest side, the piece may be as thin as it likes: the places are spread over it.)
	const sides = corners.map((p, i) =>
		less(corners[(i + 1) % corners.length]!, p),
	);
	const longest = sides.reduce((a, b) =>
		Math.hypot(...b) > Math.hypot(...a) ? b : a,
	);
	const along = on([0, 0, 0], longest, 1 / Math.hypot(...longest));
	const up = cross(a.out, along);
	const reach = [along, up].map((way) => {
		const all = corners.map((p) => dot(less(p, corners[0]!), way));
		const least = Math.min(...all);
		return [least, Math.max(...all) - least] as const;
	}) as [readonly [number, number], readonly [number, number]];
	const places: Place[] = [];
	for (let i = 0; i < GRID * GRID; i++) {
		const [x, y] = [i % GRID, Math.floor(i / GRID)].map(
			(k, way) => reach[way]![0] + (reach[way]![1] * (k + 0.5)) / GRID,
		) as [number, number];
		const p = on(on(corners[0]!, along, x), up, y);
		if (!covers(a, p) || !covers(b, p)) continue;
		places.push({ p, gap: Math.abs(dot(less(p, b.middle), b.out)) });
	}
	const thin = Math.min(reach[0][1], reach[1][1]);
	return { places, area, thin };
}

/** What flickers in `count` stretches from the one called `first` on: how much of it, and which two boxes are at odds. */
export function flickers(scene: Scene, first: number, count: number) {
	const { kinds, plain, clear, near } = scene;
	const depths = near * DEPTHS;
	const names = Object.fromEntries(
		Object.entries(kinds).map(([name, kind]) => [kind, name]),
	);
	// (And what comes before the first and after the last, which hide their ends.)
	const before = Math.min(first, 1);
	const blocks = Array.from({ length: before + count + 1 }, (_, i) =>
		scene.pieces(first - before + i).sort((a, b) => a.low[0] - b.low[0]),
	);
	const wrong: { area: number; of: string[]; where: string }[] = [];
	for (let index = before; index < before + count; index++) {
		const own = blocks[index]!;
		const eyes = scene.eyes(first - before + index);
		const next = blocks[index + 1]!;
		const solid = blocks
			.slice(Math.max(0, index - 8), index + 2)
			.flat()
			.filter(({ of }) => !clear.includes(of.kind));
		// (What stands between the eye and a place: the large ones will do.)
		const large = solid.filter(({ of }) => of.size[0]! * of.size[1]! > 0.5);
		const both = [
			...own.map((piece) => ({ piece, here: true })),
			...next.map((piece) => ({ piece, here: false })),
		].sort((a, b) => a.piece.low[0] - b.piece.low[0]);
		for (const [i, { piece: a, here }] of both.entries())
			for (let k = i + 1; k < both.length; k++) {
				const { piece: b, here: too } = both[k]!;
				if (b.low[0] > a.high[0] + CLOSE) break;
				if (!(here || too) || a.of === b.of || !meet(a, b, CLOSE)) continue;
				if (a.of.kind === b.of.kind && plain.includes(a.of.kind)) continue;
				for (const one of a.faces)
					for (const other of b.faces) {
						const met = shared(one, other);
						if (!met) continue;
						const { places, area, thin } = met;
						const { out } = one;
						/** Whether from `eye` nobody can tell which of the two is nearer at a place. */
						const torn = ({ p, gap }: Place, eye: V) => {
							const x = eye[0] - p[0];
							const y = eye[1] - p[1];
							const z = eye[2] - p[2];
							const along = x * out[0] + y * out[1] + z * out[2];
							if (along <= 0) return false;
							const far = Math.hypot(x, y, z);
							const slant = along / far;
							return (
								far < NEAR &&
								thin * slant > far * PIXEL &&
								gap < (2 * slant * far ** 2) / depths
							);
						};
						const visible = places.filter((place) =>
							eyes.some((eye) => torn(place, eye)),
						);
						if (visible.length === 0) continue;
						const outside = visible.map(({ p, gap }) => on(p, out, gap + 0.02));
						const bounds = boundsOf(outside);
						const obstacles = solid.filter(
							(c) => c !== a && c !== b && meet(c, bounds),
						);
						const open = visible.filter(
							(_, i) => !obstacles.some((c) => within(c, outside[i]!)),
						);
						const shows = (area * open.length) / places.length;
						if (!(shows >= LEAST)) continue;
						const seen = eyes.some((eye) =>
							open.some((place) => {
								if (!torn(place, eye)) return false;
								const way = less(eye, place.p);
								const from = on(
									on(place.p, out, 0.02),
									way,
									0.02 / Math.hypot(...way),
								);
								const line = boundsOf([from, eye]);
								return !large.some((c) => meet(c, line) && hides(c, from, eye));
							}),
						);
						if (!seen) continue;
						wrong.push({
							area: +shows.toFixed(2),
							of: [a, b].map(({ of }) => names[of.kind]!).sort(),
							where: [a, b]
								.map(
									({ of }) => `${of.size.map((v) => v.toFixed(2))} at ${of.at}`,
								)
								.join(" and "),
						});
					}
			}
	}
	return wrong;
}
