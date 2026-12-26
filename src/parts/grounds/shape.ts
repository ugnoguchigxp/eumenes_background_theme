/** The shape of what is built for the graphics card, to be drawn with ./built.ts; and of what of it moves by itself. */
import { BufferAttribute, BufferGeometry } from "three";
import { type Built, way } from "../../algorithms/house/pieces";
import type { Moved } from "../../algorithms/station";

/** A shape, where it stands and how far it is turned. */
export type Placed = {
	shape: Built;
	x: number;
	y: number;
	z: number;
	turn: number;
};
/** All that is built, in one. */
export function builtGeometry(all: readonly Placed[]) {
	const sum = (own: (it: Placed) => number) =>
		all.reduce((n, it) => n + own(it), 0);
	const many = sum(({ shape }) => shape.position.length / 3);
	const position = new Float32Array(many * 3);
	const normal = new Int8Array(many * 4);
	const grain = new Float32Array(many * 2);
	const tint = new Uint8Array(many * 4);
	const look = new Uint8Array(many * 4);
	const index = new Uint32Array(sum(({ shape }) => shape.index.length));
	let [k, n] = [0, 0];
	for (const { shape, x, y, z, turn } of all) {
		const [c, s] = [Math.cos(turn), Math.sin(turn)];
		const first = k;
		for (let i = 0; i < shape.position.length; i += 3, k++) {
			const [px, py, pz] = [
				shape.position[i]!,
				shape.position[i + 1]!,
				shape.position[i + 2]!,
			];
			const [nx, ny, nz] = [
				shape.normal[i]!,
				shape.normal[i + 1]!,
				shape.normal[i + 2]!,
			];
			position[k * 3] = x + c * px + s * pz;
			position[k * 3 + 1] = y + py;
			position[k * 3 + 2] = z - s * px + c * pz;
			normal[k * 4] = 127 * (c * nx + s * nz);
			normal[k * 4 + 1] = 127 * ny;
			normal[k * 4 + 2] = 127 * (c * nz - s * nx);
			for (let j = 0; j < 3; j++) {
				tint[k * 4 + j] = 255 * shape.tint[i + j]!;
				look[k * 4 + j] = shape.look[i + j]!;
			}
			grain[k * 2] = shape.grain[(i / 3) * 2]!;
			grain[k * 2 + 1] = shape.grain[(i / 3) * 2 + 1]!;
		}
		for (const i of shape.index) index[n++] = first + i;
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new BufferAttribute(position, 3));
	geometry.setAttribute("normal", new BufferAttribute(normal, 4, true));
	geometry.setAttribute("aGrain", new BufferAttribute(grain, 2));
	geometry.setAttribute("aTint", new BufferAttribute(tint, 4, true));
	geometry.setAttribute("aLook", new BufferAttribute(look, 4, true));
	geometry.setIndex(new BufferAttribute(index, 1));
	return geometry;
}

/** Where all of it stands: moved, turned, and so much higher. */
export type Put = { x: number; z: number; turn: number; up: number };
export type Going = { geometry: BufferGeometry; go(second: number): void };
/** All that moves in one shape, put where it is at a second. */
export function goingGeometry(moves: readonly Moved[], put: Put): Going {
	const geometry = builtGeometry(
		moves.map(({ shape, turn }) => ({
			shape,
			x: 0,
			y: 0,
			z: 0,
			turn: turn + put.turn,
		})),
	);
	const position = geometry.getAttribute("position") as BufferAttribute;
	const own = position.array as Float32Array;
	const still = own.slice();
	const [c, s] = [Math.cos(put.turn), Math.sin(put.turn)];
	let was: number | undefined;
	return {
		geometry,
		go(second) {
			if (second === was) return;
			was = second;
			let k = 0;
			for (const { shape, at, in: f } of moves) {
				const [x, y, z] = way(f, at(second));
				const [px, pz] = [f.at[0] + x, f.at[2] + z];
				const a = put.x + c * px + s * pz;
				const b = f.at[1] + y + put.up;
				const d = put.z - s * px + c * pz;
				for (const stop = k + shape.position.length; k < stop; k += 3) {
					own[k] = still[k]! + a;
					own[k + 1] = still[k + 1]! + b;
					own[k + 2] = still[k + 2]! + d;
				}
			}
			position.needsUpdate = true;
		},
	};
}
