/** Small things that are fixed to a vehicle, and are nothing without it: poles, and fans under the ceiling. */
import type { Mesh } from "../../algorithms/mesh";
import {
	line,
	meshOf,
	post,
	solid,
	swept,
	type V,
} from "../../algorithms/solid";
import type { RoomStuff } from "../../parts/rooms/kinds";
import type { Item } from "./kinds";

type Of<K extends Item["is"]> = Extract<Item, { is: K }>;

export function pole({ from, to, thick }: Of<"pole">): Mesh {
	const out = solid();
	post(out, from, to, [thick, thick], { sides: 10, bevel: 0 });
	return meshOf(out);
}

/** A fan in its cage, that hangs from the ceiling and blows down. */
export function fan({
	stuff,
	at: [x, y, z],
	wide,
	turn,
}: Of<"fan">): { stuff: RoomStuff; shape: Mesh }[] {
	const [cage, blades] = [solid(), solid()];
	const slim = { sides: 5, bevel: 0 };
	const top = y - 0.1;
	const r = wide / 2;
	post(cage, [x, y - 0.06, z], [x, y, z], [0.11, 0.11], { sides: 14 });
	post(cage, [x, top - 0.07, z], [x, y - 0.05, z], [0.075, 0.075], {
		sides: 12,
	});
	const ring = (far: number, up: number) =>
		swept(
			cage,
			line(
				Array.from({ length: 25 }, (_, i): V => {
					const a = (i / 24) * Math.PI * 2;
					return [x + far * Math.cos(a), up, z + far * Math.sin(a)];
				}),
			),
			[0.006, 0.006],
			{ up: [0, 1, 0], rows: 24, sides: 4 },
		);
	ring(r, top - 0.045);
	ring(r * 0.62, top - 0.1);
	ring(r * 0.26, top - 0.125);
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		const on = (far: number, up: number): V => [
			x + far * Math.cos(a),
			up,
			z + far * Math.sin(a),
		];
		post(
			cage,
			on(r * 0.2, top + 0.01),
			on(r, top - 0.045),
			[0.004, 0.004],
			slim,
		);
		post(
			cage,
			on(r, top - 0.045),
			on(r * 0.62, top - 0.1),
			[0.004, 0.004],
			slim,
		);
		post(
			cage,
			on(r * 0.62, top - 0.1),
			on(r * 0.1, top - 0.13),
			[0.004, 0.004],
			slim,
		);
	}
	for (let i = 0; i < 4; i++) {
		const a = turn + (i / 4) * Math.PI * 2;
		const on = (far: number, side: number, up: number): V => [
			x + far * Math.cos(a) - side * Math.sin(a),
			top - 0.05 + up,
			z + far * Math.sin(a) + side * Math.cos(a),
		];
		// (A blade is wide across, and one of its edges is higher.)
		swept(
			blades,
			line([on(r * 0.1, 0, 0), on(r * 0.5, 0, 0), on(r * 0.86, 0, 0)]),
			[(t) => 0.05 + 0.06 * t, 0.004],
			{ up: [-Math.sin(a), 0.35, Math.cos(a)], rows: 4, sides: 8 },
		);
	}
	post(blades, [x, top - 0.075, z], [x, top - 0.02, z], [0.07, 0.08], {
		sides: 14,
	});
	return [
		{ stuff, shape: meshOf(cage) },
		{ stuff: "white-metal", shape: meshOf(blades) },
	];
}
