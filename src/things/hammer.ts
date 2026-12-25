import {
	bent,
	block,
	meshOf,
	post,
	rounds,
	solid,
	spun,
	type V,
} from "../algorithms/solid";
import { thing } from "./kit/thing";
import { woods } from "./kit/woods";

/** How thick its handle is. */
const HANDLE = 0.032;

export const hammer = thing({
	means:
		"A large hammer for both hands: of iron for a smith or a god of thunder, a wooden mallet, or a golden one that grants wishes",
	values: {
		long: {
			means: "how long all of it is, from the end of its handle",
			usual: 0.55,
			least: 0.5,
			most: 1,
		},
		head: {
			means: "how long its head is, from face to face",
			usual: 0.2,
			least: 0.12,
			most: 0.24,
		},
		shape: {
			means: "what its head is like",
			usual: "square",
			of: ["square", "round"],
		},
		stuff: {
			means: "what its head is of",
			usual: "iron",
			of: ["iron", "oak", "gold"],
		},
		wood: { means: "what wood its handle is of", usual: "walnut", of: woods },
	},
	make({ long, head, shape, stuff, wood }) {
		const half = head / 2;
		const thick = head * 0.58;
		const r = thick / 2;
		// (Its head is to the left of whoever stands before it, and the end of its handle to their right.)
		const at = r - long / 2;
		const own = solid();
		if (shape === "square") {
			block(own, [at - r, 0, -half], [at + r, thick, half], thick * 0.11);
		} else {
			// (Turned as on a wheel, and laid on its side.)
			const rim = r * 0.92;
			spun(
				own,
				rounds([
					[0, -half],
					[rim, -half, 0.006],
					[r, -half * 0.72, 0.01],
					[r, half * 0.72, 0.01],
					[rim, half, 0.006],
					[0, half],
				]),
				28,
			);
			bent(own, ([x, y, z]): V => [at + x, r - z, y]);
		}
		// Its handle goes through the head, and the end of it lies on the ground.
		const end = long / 2;
		const slope = (r - HANDLE / 2) / (at - end);
		const up = (x: number) => HANDLE / 2 + slope * (x - end);
		const shaft = solid();
		const out = at - r - 0.012;
		post(shaft, [end, up(end), 0], [out, up(out), 0], [HANDLE, HANDLE], {
			sides: 14,
			bevel: 0.004,
		});
		// (As far apart as the head leaves room for.)
		const far = Math.min(0.1, -at - r - 0.045);
		const held = (x: number) =>
			({
				palm: [x, up(x) + HANDLE / 2, 0],
				into: [0, -1, 0],
				about: HANDLE,
			}) as const;
		return {
			parts: [
				{ name: "head", stuff, shape: meshOf(own) },
				{ name: "handle", stuff: wood, shape: meshOf(shaft) },
			],
			// (One hand has it near the end of its handle, as far from the head as it can still be swung.)
			grips: {
				one: { ...held(end - Math.min(0.11, long * 0.2)), hangs: true },
				both: { left: held(far), right: held(-far) },
			},
			uses: { swing: { at: [at, r, -half] } },
		};
	},
});
