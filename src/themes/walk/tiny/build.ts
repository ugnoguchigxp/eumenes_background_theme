/** Puts a room together (./house.ts) into a few shapes in the walk's metres: x to the right, y up, and on along -z. */
import {
	stuffNames,
	stuffNumber,
	stuffOf,
	type StuffName,
} from "../../../parts/household/kinds";
import type { Household } from "../../../parts/household/load";
import {
	boardOf,
	createPile,
	seenThrough,
	type Heap,
	type Part,
	type Pile,
	type Thing,
	type Xyz,
} from "../../../parts/household/pile";
import { hash } from "../../../parts/random";
import {
	doorOut,
	shellOf,
	sillOf,
	skirtingOf,
	type Flat,
	type Half,
	type RoomPlan,
} from "./house";
import { MM } from "./kinds";
import { END, START, type Board, type Place, type Put } from "./layout";

/** Four by four numbers, column by column. */
type Matrix = readonly number[];
const times = (a: Matrix, b: Matrix) =>
	Array.from({ length: 16 }, (_, i) =>
		[0, 1, 2, 3].reduce(
			(sum, k) => sum + a[(i % 4) + 4 * k]! * b[4 * (i >> 2) + k]!,
			0,
		),
	);
const moved = (x: number, y: number, z: number, by = 1): Matrix =>
	[
		[by, 0, 0, 0],
		[0, by, 0, 0],
		[0, 0, by, 0],
		[x, y, z, 1],
	].flat();
/** Round an axis, by so many degrees. */
function turned([x, y, z]: Xyz, degrees: number): Matrix {
	const long = Math.hypot(x, y, z) || 1;
	const [a, b, c] = [x / long, y / long, z / long];
	const by = (degrees * Math.PI) / 180;
	const [cos, sin] = [Math.cos(by), Math.sin(by)];
	const t = 1 - cos;
	return [
		[t * a * a + cos, t * a * b + sin * c, t * a * c - sin * b, 0],
		[t * a * b - sin * c, t * b * b + cos, t * b * c + sin * a, 0],
		[t * a * c + sin * b, t * b * c - sin * a, t * c * c + cos, 0],
		[0, 0, 0, 1],
	].flat();
}
/** A place in a room's millimetres, in the walk's metres. */
const there = ([x, y, z]: Place): Xyz => [x * MM, z * MM, -y * MM];
/** From a thing's own metres to the walk's. */
function standing({ at, turn = 0, tilt, size = 1, mirrored }: Put): Matrix {
	const turns = times(
		moved(...there(at), 1000 * MM * size),
		turned([0, 1, 0], turn),
	);
	const stood = mirrored
		? times(turns, [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
		: turns;
	if (!tilt) return stood;
	const [x, y, z, by] = tilt;
	return times(stood, turned([x, z, -y], by));
}

/** Which of a thing's parts are put down, each in its place. */
export function partsOf(thing: Thing, put: Put) {
	const { only, without, swing = {}, drawn = {} } = put;
	const stands = standing(put);
	const has = (part: Part, name: string) => part.names.includes(name);
	return thing.parts.flatMap((part) => {
		if (only && !only.some((name) => has(part, name))) return [];
		if (without?.some((name) => has(part, name))) return [];
		let to = stands;
		for (const [name, [x, y, by]] of Object.entries(swing))
			if (has(part, name)) {
				const hinge = [x / 1000, 0, -y / 1000] as const;
				to = times(
					to,
					times(
						moved(...hinge),
						times(
							turned([0, 1, 0], by),
							moved(-hinge[0], -hinge[1], -hinge[2]),
						),
					),
				);
			}
		for (const [name, [x, y, z]] of Object.entries(drawn))
			if (has(part, name)) to = times(to, moved(x / 1000, z / 1000, -y / 1000));
		return [{ part, to }];
	});
}
/** How high a thing reaches up and down from where it stands, in its metres. */
function reachOf({ parts }: Thing) {
	let [low, high] = [0, 0];
	for (const { position } of parts)
		for (let i = 1; i < position.length; i += 3) {
			low = Math.min(low, position[i]!);
			high = Math.max(high, position[i]!);
		}
	return { low, high };
}

/** The corner of a thing next to a place on it: where it is, and which way it faces. */
function nextTo({ parts }: Thing, [x, y, z]: Xyz): Record<"at" | "faces", Xyz> {
	let least = Infinity;
	let next: Record<"at" | "faces", Xyz> = { at: [x, y, z], faces: [0, 1, 0] };
	for (const { position, normal } of parts)
		for (let i = 0; i < position.length; i += 3) {
			const three = (of: Float32Array): Xyz => [of[i]!, of[i + 1]!, of[i + 2]!];
			const at = three(position);
			const away = Math.hypot(at[0] - x, at[1] - y, at[2] - z);
			if (away >= least) continue;
			least = away;
			next = { at, faces: three(normal) };
		}
	return next;
}

const PLAIN = moved(0, 0, 0, 1000 * MM);
export function partOf({ stuff, low, high, edge = 1, along }: Board) {
	const long = [0, 1, 2].map((k) => high[k]! - low[k]!);
	const grain = along
		? { x: 0, z: 1, y: 2 }[along]
		: [0, 2, 1][long.indexOf(Math.max(...long))]!;
	return boardOf(
		stuffNumber[stuff],
		[low[0], low[2], -high[1]],
		[high[0], high[2], -low[1]],
		edge,
		grain as 0 | 1 | 2,
	);
}
type Piece = Omit<Part, "names">;
/** Four corners of one flat piece, its pattern laid out along its sides. */
function fourOf(
	stuff: StuffName,
	corners: readonly [Place, Place, Place, Place],
	on: readonly (readonly [number, number])[],
	normals?: readonly Place[],
): Piece {
	const [a, b, , d] = corners;
	const [u, v] = [b, d].map((p) => p.map((q, k) => q - a[k]!));
	const flat = [0, 1, 2].map(
		(k) =>
			u![(k + 1) % 3]! * v![(k + 2) % 3]! - u![(k + 2) % 3]! * v![(k + 1) % 3]!,
	) as [number, number, number];
	const turn = ([x, y, z]: Place) => [x, z, -y];
	return {
		stuff: stuffNumber[stuff],
		position: Float32Array.from(
			corners.flatMap((p) => turn(p).map((q) => q / 1000)),
		),
		normal: Float32Array.from(
			[0, 1, 2, 3].flatMap((i) => {
				const n = turn(normals?.[i] ?? flat);
				const long = Math.hypot(...n);
				return n.map((q) => q / long);
			}),
		),
		on: Float32Array.from(on.flatMap(([p, q]) => [p, q, 0])),
		index: Uint32Array.from([0, 1, 2, 0, 2, 3]),
	};
}
const flatOf = ({ stuff, at, u, v }: Flat) => {
	const [wide, high] = [Math.hypot(...u), Math.hypot(...v)];
	const by = (a: number, b: number): Place => [
		at[0] + a * u[0] + b * v[0],
		at[1] + a * u[1] + b * v[1],
		at[2] + a * u[2] + b * v[2],
	];
	const [x, y] = [at[0] + at[1], at[2]];
	return fourOf(
		stuff,
		[by(0, 0), by(1, 0), by(1, 1), by(0, 1)],
		[
			[x, y],
			[x + wide, y],
			[x + wide, y + high],
			[x, y + high],
		],
	);
};

/** The inside of half a way between two rooms: its floor, its sides and what is overhead. */
export function liningOf({ doorway, steps: own, lined, floor }: Half) {
	const { wide, high } = doorway;
	const last = own.at(-1)!;
	const backwards = last.y < own[0]!.y;
	// (The half that goes on reaches a little round the other one: no light comes through between the two.)
	const steps: readonly ((typeof own)[number] & { wider?: number })[] =
		backwards
			? own
			: [
					...own,
					{
						turn: last.turn,
						x: last.x + 8 * Math.sin(last.turn),
						y: last.y + 8 * Math.cos(last.turn),
						along: last.along + 8,
						wider: 2,
					},
				];
	const half = wide / 2;
	/** Its section, once round to the left as one looks along it. */
	const section = [
		[-half, 0],
		[half, 0],
		[half, high],
		[-half, high],
	] as const;
	const pieces: Piece[] = [];
	for (let i = 1; i < steps.length; i++) {
		const [near, far] = backwards
			? [steps[i]!, steps[i - 1]!]
			: [steps[i - 1]!, steps[i]!];
		const place = (
			step: typeof near,
			[x, z]: readonly [number, number],
		): Place => [
			step.x + (x + Math.sign(x) * (step.wider ?? 0)) * Math.cos(step.turn),
			step.y - (x + Math.sign(x) * (step.wider ?? 0)) * Math.sin(step.turn),
			z + (z ? 1 : -1) * (step.wider ?? 0),
		];
		let round = 0;
		section.forEach((from, k) => {
			const to = section[(k + 1) % 4]!;
			const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
			// (Looking along it, the inside lies to the left of its section.)
			const [nx, nz] = [-(to[1] - from[1]) / long, (to[0] - from[0]) / long];
			const facing = (step: typeof near): Place => [
				nx * Math.cos(step.turn),
				-nx * Math.sin(step.turn),
				nz,
			];
			const on = (step: typeof near, at: number) => [step.along, at] as const;
			pieces.push(
				fourOf(
					k ? lined : floor,
					[
						place(near, from),
						place(near, to),
						place(far, to),
						place(far, from),
					],
					[
						on(near, round),
						on(near, round + long),
						on(far, round + long),
						on(far, round),
					],
					[facing(near), facing(near), facing(far), facing(far)],
				),
			);
			round += long;
		});
	}
	return pieces;
}

/** How a room stands in a cube of cells: its lower corner and its size in metres, and the cells along each way. */
export type Box = {
	low: Xyz;
	size: Xyz;
};
export const CELLS = [128, 64, 72] as const;
/** So many of them are looked through, and so many places marked in them, before the page gets its turn. */
const CELLS_ONCE = 150_000;
const MARKS = 60_000;
/**
 * What stands in each cell: the root of the share of light that it throws back, and how much it hides. The light in the
 * room is worked out from that alone (./rays-glsl.ts).
 */
function createCells(box: Box) {
	const [wide, high, deep] = CELLS;
	const count = wide * high * deep;
	const colour = new Float32Array(count * 3);
	const area = new Float32Array(count);
	const per = CELLS.map((n, k) => n / box.size[k]!) as [number, number, number];
	/** Square metres that fill a cell from side to side. */
	const full = 1 / (per[0] * per[1] * per[2]) ** (2 / 3);
	const linear = stuffNames.map((name) =>
		stuffOf(name).colour.map((c) => (c / 255) ** 2.2),
	);
	const hides = stuffNames.map((name) => stuffOf(name).hides ?? 1);
	return {
		/** Puts triangles of it into the cells, from the `from`th corner on, until about `most` places are marked: how far it got. */
		add({ position, on, index }: Heap, from: number, most: number) {
			let marked = 0;
			let t = from;
			for (; t < index.length && marked < most; t += 3) {
				const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3];
				const [ax, ay, az] = [position[a]!, position[a + 1]!, position[a + 2]!];
				const [ux, uy, uz] = [
					position[b]! - ax,
					position[b + 1]! - ay,
					position[b + 2]! - az,
				];
				const [vx, vy, vz] = [
					position[c]! - ax,
					position[c + 1]! - ay,
					position[c + 2]! - az,
				];
				const size =
					Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) /
					2;
				const stuff = on[index[t]! * 4 + 3]! & 255;
				const [red, green, blue] = linear[stuff]!;
				const rows = Math.ceil(Math.sqrt((size / full) * 5));
				const share = (size * hides[stuff]!) / (rows * rows || 1);
				marked += rows * rows + 4;
				for (let i = 0; i < rows; i++)
					for (let j = 0; j < rows; j++) {
						// (Evenly over the triangle: what falls beyond it is folded back.)
						let [p, q] = [(i + 0.5) / rows, (j + 0.5) / rows];
						if (p + q > 1) [p, q] = [1 - p, 1 - q];
						const x = Math.floor((ax + p * ux + q * vx - box.low[0]) * per[0]);
						const y = Math.floor((ay + p * uy + q * vy - box.low[1]) * per[1]);
						const z = Math.floor((az + p * uz + q * vz - box.low[2]) * per[2]);
						if (x < 0 || y < 0 || z < 0 || x >= wide || y >= high || z >= deep)
							continue;
						const cell = (z * high + y) * wide + x;
						area[cell]! += share;
						colour[cell * 3]! += share * red!;
						colour[cell * 3 + 1]! += share * green!;
						colour[cell * 3 + 2]! += share * blue!;
					}
			}
			return t;
		},
		*made(): Generator<undefined, Uint8Array> {
			const out = new Uint8Array(count * 4);
			for (let i = 0; i < count; i++) {
				if (i % CELLS_ONCE === 0) yield;
				const much = area[i]!;
				if (!much) continue;
				for (let k = 0; k < 3; k++)
					out[i * 4 + k] = 255 * Math.sqrt(colour[i * 3 + k]! / much);
				out[i * 4 + 3] = 255 * Math.min(1, much / full);
			}
			// (What is empty takes the colour of what is next to it: between the cells the two are blended.)
			yield;
			for (let i = 1; i < count; i++)
				if (!area[i] && area[i - 1])
					for (let k = 0; k < 3; k++) out[i * 4 + k] = out[i * 4 - 4 + k]!;
			yield;
			for (let i = count - 2; i >= 0; i--)
				if (!area[i] && area[i + 1] && !out[i * 4])
					for (let k = 0; k < 3; k++) out[i * 4 + k] = out[i * 4 + 4 + k]!;
			return out;
		},
	};
}

/** A drop in its place, in metres; the way that the leaf under it faces, and how much that moves in the wind, 0 to 1. */
export type Drop = { at: Xyz; leaf: readonly [...Xyz, number] };
export type Built = {
	/** The walls, the floor and the ceiling, which throw no shadow in the room; the two that one comes through. */
	shell: Heap;
	ends: Heap;
	/** All that stands in it, and what one sees through. */
	things: Heap;
	clear: Heap;
	drops: readonly Drop[];
	box: Box;
	cells: Uint8Array;
};
export function boxOf({ layout, mirrored }: RoomPlan): Box {
	const { left, right, drop, high } = layout;
	const [near, far] = [START, END];
	const [a, b] = mirrored ? [-right, left] : [-left, right];
	return {
		low: [a * MM, -drop * MM, -far * MM],
		size: [(b - a) * MM, high * MM, (far - near) * MM],
	};
}
/** Puts a room together, a little at a time: it gives way after every few milliseconds of work. */
export function* buildRoom(
	plan: RoomPlan,
	household: Household,
): Generator<undefined, Built> {
	const { layout, mirrored } = plan;
	const piles = {
		shell: createPile(mirrored),
		ends: createPile(mirrored),
		things: createPile(mirrored),
		clear: createPile(mirrored),
	};
	const side = mirrored ? -1 : 1;
	const drops: Drop[] = (layout.drops ?? []).map(([x, y, z]) => ({
		at: [side * x * MM, z * MM, -y * MM],
		leaf: [0, 1, 0, 0],
	}));
	/** Which of its kind a thing is: its grain, and how light it is. */
	let number = 0;
	const own = () => hash(plan.from, ++number) % 128;
	const add = (pile: Pile, piece: Piece, name = own()) =>
		pile.add(piece, { to: PLAIN, own: name });
	const { ends, shell } = shellOf(plan);
	for (const flat of shell) add(piles.shell, flatOf(flat), 0);
	for (const flat of ends) add(piles.ends, flatOf(flat), 0);
	for (const half of [plan.into, plan.out])
		for (const piece of liningOf(half)) add(piles.ends, piece, 0);
	for (const board of [...skirtingOf(plan), ...sillOf(plan), ...layout.boards])
		add(piles.things, partOf(board));
	let since = 0;
	for (const put of [...layout.puts, ...doorOut(plan)]) {
		const thing = household[put.file];
		const name = own();
		const { low, high } = reachOf(thing);
		const sways =
			put.sways &&
			(([, y]: Xyz) => {
				const share =
					put.sways === "hung"
						? y / Math.min(low, -1e-3)
						: y / Math.max(high, 1e-3);
				return Math.min(1, Math.max(0, share)) ** 2;
			});
		for (const { part, to } of partsOf(thing, put)) {
			const other = put.as?.[stuffNames[part.stuff]!];
			const stuff = other ? stuffNumber[other] : part.stuff;
			(seenThrough(stuff) ? piles.clear : piles.things).add(part, {
				to,
				stuff,
				own: name,
				sways,
				within: put.cut && [-END * MM, -START * MM],
			});
			since += part.index.length / 3;
			if (since < 4000) continue;
			since = 0;
			yield;
		}
		if (put.dewy) {
			const to = standing(put);
			/** A place on the thing, or with 0 a way that it points, in the room. */
			const set = ([x, y, z]: Xyz, w: 0 | 1): Xyz => {
				const [a, b, c] = [0, 1, 2].map(
					(k) => to[k]! * x + to[k + 4]! * y + to[k + 8]! * z + to[k + 12]! * w,
				) as [number, number, number];
				return [side * a, b, c];
			};
			for (const mark of Object.values(thing.marks)) {
				const { at, faces } = nextTo(thing, mark);
				const [x, y, z] = set(faces, 0);
				const long = Math.hypot(x, y, z);
				drops.push({
					at: set(mark, 1),
					leaf: [x / long, y / long, z / long, sways ? sways(at) : 0],
				});
			}
		}
	}
	const heaps = {
		shell: piles.shell.heap(),
		ends: piles.ends.heap(),
		things: piles.things.heap(),
		clear: piles.clear.heap(),
	};
	yield;
	const box = boxOf(plan);
	const cells = createCells(box);
	// (The walls stand round the cells, not in them.)
	for (const heap of [heaps.things, heaps.clear])
		for (let at = 0; at < heap.index.length; yield)
			at = cells.add(heap, at, MARKS);
	return { ...heaps, drops, box, cells: yield* cells.made() };
}
