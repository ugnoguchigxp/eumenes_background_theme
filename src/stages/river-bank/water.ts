/** The river's face at this bank. */
import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from "three";
import type { Face } from "../open-water";
import { flowAt, type Grid, landAt, shoreAt, WATER } from "./land";

/** The river's face, where it is water: on the ground's own grid near by, so that its shore is where the ground comes up. */
export function faceOf({ xs, zs, high }: Grid): Face {
	const position: number[] = [];
	const water: number[] = [];
	const index: number[] = [];
	/** A net `wide` by `tall` places; `place` says where each is, and how high the ground there. */
	function net(
		wide: number,
		tall: number,
		far: number,
		place: (i: number, j: number) => readonly [x: number, z: number, y: number],
	) {
		const known = new Map<number, number>();
		const deep = new Float32Array(wide * tall);
		for (let j = 0; j < tall; j++)
			for (let i = 0; i < wide; i++)
				deep[j * wide + i] = WATER - place(i, j)[2];
		const corner = (k: number) => {
			let own = known.get(k);
			if (own !== undefined) return own;
			own = position.length / 3;
			known.set(k, own);
			const [x, z] = place(k % wide, Math.floor(k / wide));
			position.push(x, WATER, z);
			const e = 0.2;
			const dx = shoreAt(x + e, z).along - shoreAt(x - e, z).along;
			const dz = shoreAt(x, z + e).along - shoreAt(x, z - e).along;
			const speed = flowAt(shoreAt(x, z)) / (Math.hypot(dx, dz) || 1);
			water.push(deep[k]!, dx * speed, dz * speed, far);
			return own;
		};
		for (let j = 1; j < tall; j++)
			for (let i = 1; i < wide; i++) {
				const d = j * wide + i;
				const four = [d - wide - 1, d - wide, d - 1, d];
				if (four.every((k) => deep[k]! <= 0)) continue;
				const [a, b, c, e] = four.map(corner) as [
					number,
					number,
					number,
					number,
				];
				index.push(a, c, b, b, c, e);
			}
	}
	net(xs.length, zs.length, 0, (i, j) => [
		xs[i]!,
		zs[j]!,
		high[j * xs.length + i]!,
	]);
	const around = 360;
	net(around + 1, 34, 1, (i, j) => {
		// (The other way round: seen from above it has to face up.)
		const angle = (-i / around) * 2 * Math.PI;
		const off = 56 * 1.08 ** j;
		const [x, z] = [Math.cos(angle) * off, Math.sin(angle) * off];
		return [x, z, landAt(x, z)];
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
	geometry.setAttribute("aWater", new Float32BufferAttribute(water, 4));
	geometry.setIndex(new BufferAttribute(new Uint32Array(index), 1));
	return {
		geometry,
		level: WATER,
		near: [xs[0]!, zs[0]!, xs.at(-1)!, zs.at(-1)!],
	};
}
