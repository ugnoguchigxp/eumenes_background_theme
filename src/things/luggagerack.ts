import { block, line, post, solid, swept, type V } from "../algorithms/solid";
import { partsOf } from "./kit/soft";
import { thing } from "./kit/thing";

/** How far its arms go down the wall under it, and how much higher its front is than its back. */
const DOWN = 0.13;
const RISES = 0.035;

export const luggagerack = thing({
	means:
		"A rack for luggage as over the seats of a train: it is fixed to the wall behind it, and its front is a bar",
	values: {
		wide: { means: "how long it is", usual: 1.6, least: 0.4, most: 4.8 },
		deep: {
			means: "how far it stands out from the wall",
			usual: 0.38,
			least: 0.26,
			most: 0.55,
		},
		kind: {
			means:
				"what things lie on: a net, bars along it, a pane of glass or a board",
			usual: "bars",
			of: ["net", "bars", "glass", "board"],
		},
		metal: {
			means: "what its bars and its arms are of",
			usual: "alu",
			of: ["alu", "steel", "brass", "white-metal", "paint-green"],
		},
	},
	make({ wide, deep, kind, metal }) {
		const [frame, deck] = [solid(), solid()];
		const [back, front] = [-deep / 2, deep / 2];
		const slim = { sides: 8, bevel: 0 };
		/** How high it is so far from the wall. */
		const up = (z: number) => DOWN + ((z - back) / deep) * RISES;
		for (const [z, thick] of [
			[back + 0.03, 0.02],
			[front - 0.014, 0.028],
		] as const)
			post(frame, [-wide / 2, up(z), z], [wide / 2, up(z), z], [thick, thick], {
				sides: 10,
				bevel: 0.002,
			});
		// Its arms: out from the wall under the load, and down it again to where they are screwed on.
		const spans = Math.max(1, Math.round(wide / 1.1));
		for (let i = 0; i <= spans; i++) {
			const x = (i / spans - 0.5) * (wide - 0.05);
			block(
				frame,
				[x - 0.014, 0, back],
				[x + 0.014, DOWN + 0.05, back + 0.012],
				0.002,
			);
			swept(
				frame,
				line([
					[x, 0.03, back + 0.008],
					[x, DOWN * 0.62, back + deep * 0.3],
					[x, up(front) - 0.022, front - deep * 0.2],
					[x, up(front) - 0.004, front - 0.014],
				]),
				[0.022, 0.012],
				{ rows: 8, sides: 6 },
			);
		}
		const [near, far] = [back + 0.03, front - 0.02];
		if (kind === "bars") {
			const many = Math.max(3, Math.round((far - near) / 0.052));
			for (let i = 1; i < many; i++) {
				const z = near + ((far - near) * i) / many;
				post(
					frame,
					[-wide / 2 + 0.01, up(z), z],
					[wide / 2 - 0.01, up(z), z],
					[0.012, 0.012],
					slim,
				);
			}
		} else {
			const thick = { net: 0.004, glass: 0.008, board: 0.014 }[kind];
			/** A net hangs through a little. */
			const steps = kind === "net" ? 5 : 1;
			const sag = (t: number) => (kind === "net" ? 0.1 * t * (1 - t) : 0);
			for (let i = 0; i < steps; i++) {
				const [a, b] = [i / steps, (i + 1) / steps];
				const [z0, z1] = [near + (far - near) * a, near + (far - near) * b];
				const [y0, y1] = [up(z0) - sag(a), up(z1) - sag(b)];
				const tilt = (y1 - y0) / (z1 - z0);
				slab(
					deck,
					wide / 2 - 0.006,
					[z0, z1],
					thick,
					(z) => y0 + tilt * (z - z0),
				);
			}
		}
		const stuffs = { net: "mesh", glass: "glass", bars: metal, board: "alu" };
		return {
			parts: partsOf([
				["frame", metal, frame],
				["deck", stuffs[kind] as "mesh", deck],
			]),
		};
	},
});

/** A thin board that lies as high as `up` says at each of its two edges. */
function slab(
	out: ReturnType<typeof solid>,
	half: number,
	[z0, z1]: readonly [number, number],
	thick: number,
	up: (z: number) => number,
) {
	const first = out.position.length;
	block(out, [-half, 0, z0], [half, thick, z1], 0);
	for (let i = first; i < out.position.length; i += 3)
		out.position[i + 1]! += up(out.position[i + 2]!);
	const slope = (up(z1) - up(z0)) / (z1 - z0);
	const long = Math.hypot(1, slope);
	for (let i = first; i < out.normal.length; i += 3) {
		const [, y, z] = out.normal.slice(i, i + 3) as unknown as V;
		if (Math.abs(y) < 0.5) continue;
		out.normal[i + 1] = y / long;
		out.normal[i + 2] = z - (y * slope) / long;
	}
}
