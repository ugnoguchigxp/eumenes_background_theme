/** What moves by itself at a station (../../algorithms/climbs): all of it in one shape, put where it is at a second. */
import type { BufferAttribute, BufferGeometry } from "three";
import { way } from "../../algorithms/house/pieces";
import type { Moved } from "../../algorithms/station";
import { builtGeometry } from "../grounds/shapes";

export type Going = { geometry: BufferGeometry; go(second: number): void };
/** `up`: so much higher all of it stands than the station says. */
export function going(moves: readonly Moved[], up: number): Going {
	const geometry = builtGeometry(
		moves.map(({ shape, turn }) => ({ shape, x: 0, y: 0, z: 0, turn })),
	);
	const position = geometry.getAttribute("position") as BufferAttribute;
	const own = position.array as Float32Array;
	const still = own.slice();
	let was: number | undefined;
	return {
		geometry,
		go(second) {
			if (second === was) return;
			was = second;
			let k = 0;
			for (const { shape, at, in: f } of moves) {
				const [x, y, z] = way(f, at(second));
				const [a, b, c] = [f.at[0] + x, f.at[1] + y + up, f.at[2] + z];
				for (const stop = k + shape.position.length; k < stop; k += 3) {
					own[k] = still[k]! + a;
					own[k + 1] = still[k + 1]! + b;
					own[k + 2] = still[k + 2]! + c;
				}
			}
			position.needsUpdate = true;
		},
	};
}
