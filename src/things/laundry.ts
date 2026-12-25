import {
	bent,
	meshOf,
	rounds,
	solid,
	spun,
	type Row,
	type Solid,
} from "../algorithms/solid";
import { rolled } from "./kit/cloths";
import { thing } from "./kit/thing";

/** The fold on top, the same from either end. */
function upperFold(cloth: Solid, room: number, thick: number) {
	const first = cloth.position.length / 3;
	const end = room - thick * 0.28;
	const half = rounds(
		[
			[0, -end],
			[0.32 * thick, -0.88 * end],
			[0.48 * thick, -0.48 * end],
			[0.42 * thick, 0],
		],
		3,
	);
	const other = half
		.slice(0, -1)
		.reverse()
		.map(([far, up, out, along]): Row => [far, -up, out, -along]);
	spun(cloth, [...half, ...other], 12);
	bent(cloth, ([x, y, z]) => [y, 1.24 * thick - 1.12 * x, z], first);
}

export const laundry = thing({
	means: "One piece of washing, gathered up in both hands: a cloth or a shirt",
	values: {
		wide: {
			means: "how far apart the hands are that have it",
			usual: 0.34,
			least: 0.24,
			most: 0.44,
		},
		stuff: {
			means: "what cloth it is",
			usual: "sheet",
			of: ["sheet", "cotton", "cotton-blue", "linen"],
		},
	},
	make({ wide, stuff }, chance) {
		const thick = 0.022 + wide * 0.13;
		const cloth = solid();
		const room = wide / 2;
		const {
			palm: [x, y, z],
			into: [a, b, c],
		} = rolled(cloth, {
			turn: 0.1,
			off: -0.55 * thick,
			room,
			thick,
			up: 0.52 * thick,
			chance,
		});
		// (The other fold is the same turned round, so it is held alike from either side.)
		const corners = cloth.position.length / 3;
		const opposite = (values: readonly number[]) =>
			values.map((value, i) => (i % 3 === 1 ? value : -value));
		cloth.position.push(...opposite(cloth.position));
		cloth.normal.push(...opposite(cloth.normal));
		cloth.index.push(...cloth.index.map((it) => it + corners));
		upperFold(cloth, room, thick);
		let foot = Infinity;
		for (let i = 1; i < cloth.position.length; i += 3)
			foot = Math.min(foot, cloth.position[i]!);
		for (let i = 1; i < cloth.position.length; i += 3)
			cloth.position[i] = cloth.position[i]! - foot;
		return {
			parts: [{ name: "cloth", stuff, shape: meshOf(cloth) }],
			grips: {
				both: {
					left: { palm: [x, y - foot, z], into: [a, b, c] },
					right: { palm: [-x, y - foot, -z], into: [-a, b, -c] },
				},
			},
			uses: { wash: { at: [0, 0.54 * thick - foot, 0] } },
		};
	},
});
