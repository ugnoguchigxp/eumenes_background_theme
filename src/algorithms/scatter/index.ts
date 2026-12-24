/**
 * Things strewn over the ground: which of some shapes lies where, how large and which way up. `scatter(values,
 * chance)` gives the places, `meshOf` all of it as one shape. A shape is 1 across and stands on y = 0; what of
 * it is below that is let into the ground, as with those of ../rock.
 */
import { both, counted, listed, placed, positive, seeded } from "../limits";
import type { Mesh } from "../mesh";
import { add, axesOf, length, mix, scale, unit, type V } from "../vector";

export type { Mesh } from "../mesh";
export { randomOf } from "../random";
export type { V } from "../vector";

/** One thing where it lies. */
export type Placement = {
	/** Which of the shapes. */
	shape: number;
	/** Where the middle of its foot is, in metres. */
	at: V;
	/** Metres across, and how many times as high as its shape is. */
	width: number;
	tall: number;
	/** The way it stands, and how far it is turned about that, in radians. */
	up: V;
	yaw: number;
	/** How light it is, about 1; and a whole number that its marks are drawn from. */
	shade: number;
	seed: number;
};

/** What has to be known of a shape to lay it: its corners on the ground or in it, and how high it stands. */
export type Standing = { foot: readonly V[]; high: number };
export function standing({ position }: Mesh): Standing {
	const foot: V[] = [];
	let high = 0;
	for (let i = 0; i < position.length; i += 3) {
		const p: V = [position[i]!, position[i + 1]!, position[i + 2]!];
		if (p[1] <= 0) foot.push(p);
		high = Math.max(high, p[1]);
	}
	return { foot, high };
}

/** How things lie: one alone, fallen together, grown out of the ground, or strewn small. */
const patterns = ["single", "heap", "outcrop", "pebbles"] as const;
export type Pattern = (typeof patterns)[number];
export type Scatter = {
	pattern: Pattern;
	/** The middle, x and z, and how many metres across it all is. */
	at: readonly [x: number, z: number];
	across: number;
	/** The shapes there are, and those that are a heap already. A place's `shape` counts through both, these last. */
	shapes: readonly Standing[];
	heaps?: readonly Standing[];
	/** One of the shapes for all of them; without it any, as chance has it. */
	shape?: number;
	/** How high the ground is at a place. */
	ground: (x: number, z: number) => number;
};

/** Metres up for each along, that no heap comes to rest on. */
const STEEP = 0.8;
/** Of its height: what has to go deeper than this to leave no gap is not laid. */
const SUNK = 0.6;
/** Of its width: how far the ground closes over a foot. */
const CLOSED = 0.01;
const MANY = 10_000;

function check({ pattern, at, across, shapes, heaps = [], shape }: Scatter) {
	if (!patterns.includes(pattern))
		throw new RangeError(
			`pattern is one of ${patterns.join(", ")}, not ${pattern}`,
		);
	positive("across", across);
	both("at", at, -Infinity, Infinity);
	listed("shapes", shapes, 1, MANY);
	listed("heaps", heaps, 0, MANY);
	if (pattern === "heap" && !heaps.length)
		throw new RangeError("a heap wants some of its shapes: give `heaps`");
	if (shape !== undefined)
		counted("shape", shape, 0, shapes.length + heaps.length - 1);
}

/**
 * Where things come to lie; `chance` gives numbers from 0 to 1, as `randomOf(seed)` does. Each leans as the ground
 * does and is let down until no light shows under it: one that would have to go in too deep is left out.
 */
export function scatter(asked: Scatter, chance: () => number): Placement[] {
	check(asked);
	const { pattern, at, across } = asked;
	const placements: Placement[] = [];
	const put = (off: number, width: number, how: How = {}) => {
		const angle = chance() * Math.PI * 2;
		const own = lay(
			asked,
			chance,
			at[0] + Math.cos(angle) * off,
			at[1] + Math.sin(angle) * off,
			width,
			how,
		);
		if (own) placements.push(own);
	};
	if (pattern === "single") put(0, across);
	else if (pattern === "heap") {
		put(0, across * 0.8, { heap: true });
		// What has rolled clear of it.
		for (let k = 2 + Math.floor(chance() * 3); k > 0; k--)
			put(across * mix(0.4, 0.55, chance()), across * mix(0.08, 0.2, chance()));
	} else if (pattern === "outcrop") {
		// All of one bed: it dips one way, and has parted along the same lines.
		const yaw = chance() * Math.PI * 2;
		const up = unit([(chance() - 0.5) * 0.3, 1, (chance() - 0.5) * 0.3]);
		const many = 5 + Math.floor(chance() * 4);
		for (let k = 0; k < many; k++) {
			const t = k / many;
			put(across * mix(0, 0.4, Math.sqrt(t)), across * mix(0.55, 0.22, t), {
				yaw: yaw + (chance() - 0.5) * 0.3 + (chance() < 0.5 ? Math.PI : 0),
				up,
				tall: mix(1, 0.6, t),
			});
		}
	} else
		for (let k = 14 + Math.floor(chance() * 10); k > 0; k--)
			put(
				(across / 2) * Math.sqrt(chance()),
				across * mix(0.02, 0.09, chance() ** 2),
			);
	return placements;
}

type How = Partial<Pick<Placement, "yaw" | "up" | "tall">> & { heap?: boolean };

/** One thing on the ground, leaning as that does and let down until no light shows under it. */
function lay(
	{ shapes, heaps = [], shape: asked, ground }: Scatter,
	chance: () => number,
	x: number,
	z: number,
	width: number,
	{ heap = false, yaw = chance() * Math.PI * 2, up, tall = 1 }: How,
): Placement | null {
	const run = width * 0.35;
	const gx = (ground(x + run, z) - ground(x - run, z)) / (2 * run);
	const gz = (ground(x, z + run) - ground(x, z - run)) / (2 * run);
	if (!Number.isFinite(gx + gz))
		throw new RangeError(`the ground is no number about ${x}, ${z}`);
	const [first, some] =
		heap && Math.hypot(gx, gz) < STEEP ? [shapes.length, heaps] : [0, shapes];
	const own: Placement = {
		shape: asked ?? first + Math.floor(chance() * some.length),
		at: [x, ground(x, z), z],
		width,
		tall: tall * mix(0.85, 1.15, chance()),
		up: up ?? unit([-gx, 1, -gz]),
		yaw,
		shade: mix(0.9, 1.1, chance()),
		seed: Math.floor(chance() * 997),
	};
	const { foot, high } = (shapes[own.shape] ??
		heaps[own.shape - shapes.length])!;
	if (!foot.length)
		throw new RangeError(
			`shape ${own.shape} has no corner on y = 0 or under it to stand on`,
		);
	const { place } = lying(own);
	let down = 0;
	for (const corner of foot) {
		const [px, py, pz] = place(corner);
		down = Math.max(down, py - ground(px, pz));
	}
	if (!Number.isFinite(down))
		throw new RangeError(`the ground is no number about ${x}, ${z}`);
	if (down > high * own.tall * width * SUNK) return null;
	return { ...own, at: [x, own.at[1] - down - width * CLOSED, z] };
}

/** Where the places of a shape come to be, and which way its ways then go, for a thing that lies so. */
export function lying({ at, width, tall, up, yaw }: Placement) {
	const [x, y, z] = axesOf(up, yaw);
	const turned = ([a, b, c]: V) => add(add(scale(x, a), y, b), z, c);
	return {
		place: ([a, b, c]: V) => add(at, turned([a, b * tall, c]), width),
		way: ([a, b, c]: V) => unit(turned([a, b / tall, c])),
	};
}

/** Stops a place that may have been written by hand. */
function checkPlace({ at, width, tall, up, yaw, shade, seed }: Placement) {
	positive("width", width);
	positive("tall", tall);
	for (const value of [...at, yaw, shade]) placed("a placement's value", value);
	if (!(Math.abs(length(up) - 1) < 1e-3))
		throw new RangeError(`up is a direction 1 long, not ${up}`);
	seeded(seed);
}

/**
 * All of it as one shape; `shapes` are those the places count through. What else a shape's corners know (`extra`,
 * `uv`) stays with them, so all that are laid have to know the same; `extra.shade` and `extra.seed` are those of the
 * thing.
 */
export function meshOf(
	placements: readonly Placement[],
	shapes: readonly Mesh[],
): Mesh {
	const all = placements.map((own) => {
		checkPlace(own);
		const shape = shapes[own.shape];
		if (!shape) throw new RangeError(`there is no shape ${own.shape}`);
		return { own, shape };
	});
	const corners = all.reduce(
		(sum, { shape }) => sum + shape.position.length / 3,
		0,
	);
	const list = (size: number) => new Float32Array(corners * size);
	const knownBy = ({ uv, extra }: Mesh) =>
		Object.entries({ ...extra, ...(uv && { uv: { size: 2, data: uv } }) });
	const known = Object.fromEntries(
		all
			.slice(0, 1)
			.flatMap(({ shape }) => knownBy(shape))
			.map(([name, { size }]) => [name, { size, data: list(size) }]),
	) as Mesh["extra"];
	const position = list(3);
	const normal = list(3);
	const [shade, seed] = [list(1), list(1)];
	const index: number[] = [];
	let first = 0;
	for (const { own, shape } of all) {
		const { place, way } = lying(own);
		const many = shape.position.length / 3;
		const at = (from: Float32Array, i: number): V => [
			from[i * 3]!,
			from[i * 3 + 1]!,
			from[i * 3 + 2]!,
		];
		for (let i = 0; i < many; i++) {
			position.set(place(at(shape.position, i)), (first + i) * 3);
			normal.set(way(at(shape.normal, i)), (first + i) * 3);
		}
		shade.fill(own.shade, first, first + many);
		seed.fill(own.seed, first, first + many);
		const has = knownBy(shape);
		if (
			has.length !== Object.keys(known).length ||
			has.some(([name, { size }]) => known[name]?.size !== size)
		)
			throw new RangeError(
				`shape ${own.shape} does not know the same of its corners as shape ${all[0]!.own.shape}: ${has.map(([name]) => name).join(", ") || "nothing"}, not ${Object.keys(known).join(", ") || "nothing"}`,
			);
		for (const [name, { size, data }] of has)
			known[name]!.data.set(data, first * size);
		for (const k of shape.index) index.push(first + k);
		first += many;
	}
	const { uv, ...extra } = known;
	return {
		position,
		normal,
		index: Uint32Array.from(index),
		...(uv && { uv: uv.data }),
		extra: {
			...extra,
			shade: { size: 1, data: shade },
			seed: { size: 1, data: seed },
		},
	};
}
