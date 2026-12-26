/** Shapes put down in a room: each is written as if it stood at the back wall, and is turned to where it belongs. */
import type { Mesh } from "../mesh";
import { block, meshOf, type Side, solid } from "../solid";
import type { V } from "../vector";
import type { P } from "./kinds";

/**
 * How a piece is there: `floor` is drawn and throws no shadow; a `wall`, or a ceiling, is seen from its front alone, so
 * that one looks in past it from outside; what is `solid` is seen from all sides; through what is `clear` one sees; and
 * what is `unseen` throws its shadow, and is not drawn.
 */
export type Role = "floor" | "wall" | "solid" | "clear" | "unseen";
export type Piece<Stuff extends string = string> = {
	name: string;
	role: Role;
	stuff: Stuff;
	/** `extra.on`: where each corner lies on its stuff, in metres; the grain runs along the first of the three. */
	shape: Mesh;
	/** It is of a wall that one looks in through: what is drawn of it is there only for an eye that is in the room. */
	near?: true;
};

/** Where something is put down: turned to the left by `turn`, as seen from above. */
export type Frame = { at: P; turn: number };
export const HOME: Frame = { at: [0, 0], turn: 0 };

/** Where a place in a frame is in the room. */
export function placed({ at: [x, z], turn }: Frame, [a, b, c]: V): V {
	const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
	return [x + a * cos + c * sin, b, z - a * sin + c * cos];
}
/** A shape of a frame as it is in the room, moved up by `up` first. */
export function moved(shape: Mesh, frame: Frame, up = 0): Mesh {
	const { position: p, normal: n } = shape;
	const [position, normal] = [
		new Float32Array(p.length),
		new Float32Array(n.length),
	];
	const turned: Frame = { at: [0, 0], turn: frame.turn };
	for (let i = 0; i < p.length; i += 3) {
		position.set(placed(frame, [p[i]!, p[i + 1]! + up, p[i + 2]!]), i);
		normal.set(placed(turned, [n[i]!, n[i + 1]!, n[i + 2]!]), i);
	}
	return { ...shape, position, normal };
}

/** Where the corners of a shape lie on its stuff if that goes by where they are, its grain along x, y or z. */
export function onItself(
	{ position }: Pick<Mesh, "position">,
	grain: 0 | 1 | 2,
) {
	const data = new Float32Array(position.length);
	const [a, b, c] = [
		[0, 1, 2],
		[1, 0, 2],
		[2, 1, 0],
	][grain]!;
	for (let i = 0; i < data.length; i += 3) {
		data[i] = position[i + a!]!;
		data[i + 1] = position[i + b!]!;
		data[i + 2] = position[i + c!]!;
	}
	return { size: 3 as const, data };
}

/** What a room is put together in. */
export function createPieces<Stuff extends string>() {
	const all: Piece<Stuff>[] = [];
	let near = false;
	const add = (
		name: string,
		role: Role,
		stuff: Stuff,
		shape: Mesh,
		frame: Frame = HOME,
	) => {
		if (shape.index.length)
			all.push({
				name,
				role,
				stuff,
				shape: moved(shape, frame),
				...(near && { near }),
			});
	};
	return {
		all,
		add,
		/** All that `make` puts down is of a wall that one looks in through. */
		nearer(make: () => void) {
			near = true;
			make();
			near = false;
		},
		/** Boards from corner to corner, all of one stuff, each with its grain along its longest side. */
		boards(
			name: string,
			stuff: Stuff,
			list: readonly (readonly [low: V, high: V])[],
			frame: Frame = HOME,
			edge = 0.004,
			skip: readonly Side[] = [],
		) {
			const out = solid();
			const grains: [upTo: number, grain: 0 | 1 | 2][] = [];
			for (const [low, high] of list) {
				const sides = [0, 1, 2].map((k) => high[k]! - low[k]!);
				if (Math.min(...sides) < 1e-4) continue;
				block(out, low, high, Math.min(edge, Math.min(...sides) / 3), skip);
				grains.push([
					out.position.length,
					sides.indexOf(Math.max(...sides)) as 0 | 1 | 2,
				]);
			}
			if (!grains.length) return;
			const shape = meshOf(out);
			const on = new Float32Array(shape.position.length);
			let from = 0;
			for (const [k, [to, grain]] of grains.entries()) {
				const position = shape.position.subarray(from, to);
				const lies = onItself({ position }, grain).data;
				// (Each lies round the middle of its stuff, but for so much that no two next to one another have the same grain.)
				for (let axis = 0; axis < 3; axis++) {
					let [low, high] = [Infinity, -Infinity];
					for (let i = axis; i < lies.length; i += 3) {
						low = Math.min(low, lies[i]!);
						high = Math.max(high, lies[i]!);
					}
					const off = (axis ? 0.23 : 0.31) * ((k * (axis + 1)) % 5) - 0.4;
					const by = (high - low > 11 ? 0 : off) - (low + high) / 2;
					for (let i = axis; i < lies.length; i += 3) lies[i]! += by;
				}
				on.set(lies, from);
				from = to;
			}
			add(
				name,
				"solid",
				stuff,
				{ ...shape, extra: { on: { size: 3, data: on } } },
				frame,
			);
		},
	};
}
export type Pieces<Stuff extends string> = ReturnType<
	typeof createPieces<Stuff>
>;

/** Triangles that grow corner by corner, each with the way it looks and where it lies on its stuff. */
export function growing() {
	const position: number[] = [];
	const normal: number[] = [];
	const on: number[] = [];
	const index: number[] = [];
	return {
		index,
		corner(at: V, look: V, lies: V) {
			position.push(...at);
			normal.push(...look);
			on.push(...lies);
			return position.length / 3 - 1;
		},
		/** A flat piece of four corners, going round as seen from before it. */
		quad(four: readonly [V, V, V, V], look: V, lies: readonly [V, V, V, V]) {
			const [a, b, c, d] = four.map((at, i) =>
				this.corner(at, look, lies[i]!),
			) as [number, number, number, number];
			index.push(a, b, c, a, c, d);
		},
		mesh: (): Mesh => ({
			position: Float32Array.from(position),
			normal: Float32Array.from(normal),
			index: Uint32Array.from(index),
			extra: { on: { size: 3, data: Float32Array.from(on) } },
		}),
	};
}
