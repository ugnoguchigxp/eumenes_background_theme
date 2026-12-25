/** The face of a river or a pond, for the water that throws back what stands by it (../open-water.ts). */
import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from "three";
import { BUILT, type Land, type Waters } from "../../algorithms/grounds";
import type { Face } from "../open-water";

/** How far it goes in a second; that of a pond hardly does. */
const [RIVER, POND] = [0.34, 0.05] as const;
/** From one place of the net near by to the next, across and along. */
const [ACROSS, ALONG] = [0.4, 0.6] as const;

export function faceOf(land: Land, by: Waters, river: boolean): Face {
	const { level, bed, sheer, dry, aside } = by;
	const position: number[] = [];
	const water: number[] = [];
	const index: number[] = [];
	const deepAt = (x: number, z: number) =>
		sheer && Math.max(Math.abs(x), Math.abs(z)) < BUILT
			? dry(x, z) < 0.5
				? level - bed
				: -1
			: level - land.at(x, z);
	function net(
		wide: number,
		tall: number,
		far: number,
		place: (i: number, j: number) => readonly [x: number, z: number],
	) {
		const known = new Map<number, number>();
		const deep = new Float32Array(wide * tall);
		for (let j = 0; j < tall; j++)
			for (let i = 0; i < wide; i++)
				deep[j * wide + i] = deepAt(...place(i, j));
		const corner = (k: number) => {
			let own = known.get(k);
			if (own !== undefined) return own;
			own = position.length / 3;
			known.set(k, own);
			const [x, z] = place(k % wide, Math.floor(k / wide));
			position.push(x, level, z);
			// Along its middle line, and the slower the nearer to the bank.
			const lean = river ? aside(z + 0.5) - aside(z - 0.5) : 0.3;
			const fast =
				(river ? RIVER : POND) *
				Math.min(1, 0.25 + Math.max(0, -dry(x, z)) * 0.5);
			const long = Math.hypot(1, lean);
			water.push(deep[k]!, (lean / long) * fast, fast / long, far);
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
	const side = BUILT - 1;
	net(
		Math.round((2 * side) / ACROSS) + 1,
		Math.round((2 * side) / ALONG) + 1,
		0,
		(i, j) => [-side + i * ACROSS, -side + j * ALONG],
	);
	if (river) {
		const around = 720;
		net(around + 1, 40, 1, (i, j) => {
			// (The other way round: seen from above it has to face up.)
			const angle = (-i / around) * 2 * Math.PI;
			const off = (side - 2) * 1.07 ** j;
			return [Math.cos(angle) * off, Math.sin(angle) * off];
		});
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
	geometry.setAttribute("aWater", new Float32BufferAttribute(water, 4));
	geometry.setIndex(new BufferAttribute(new Uint32Array(index), 1));
	return { geometry, level, near: [-side, -side, side, side] };
}
