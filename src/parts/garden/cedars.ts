import { randomOf } from "../random";
import { add, cross, mix, scale, smooth, sub, unit, type V } from "../vector";
import { beam, trunk, tube, works, type Works } from "../works/shape";
import { ropeAlong, SLACK, streamersOn } from "./rope";

/** An old cedar that a rope of straw is tied round: half how thick it is at a man's height, and how high its bare trunk goes. */
export const ELDER = { radius: 1.62, high: 21, rope: 2.35 } as const;
/** Metres from its middle to the low fence round its roots. */
export const FENCE = 3.9;

/** Its trunk at `foot`, the rope round it with its paper and its tufts of straw, and the fence. */
export function elderOf(foot: V, seed: number): Works[] {
	const wood = works();
	const { radius, high, rope } = ELDER;
	trunk(
		wood,
		foot,
		{ radius, high, roots: 7, lean: [0.25, 0, -0.2] },
		{ stuff: "bark", shade: 0.94, seed: seed % 50 },
	);
	// How far out the bark comes on each side where the rope lies: that lies on what comes out furthest.
	const parts = 48;
	const out = Array.from({ length: parts }, () => 0);
	const { position } = wood;
	for (let i = 0; i < position.length; i += 3) {
		if (Math.abs(position[i + 1]! - foot[1] - rope) > 0.5) continue;
		const [x, z] = [position[i]! - foot[0], position[i + 2]! - foot[2]];
		const a = Math.atan2(z, x) / (2 * Math.PI);
		for (const k of [-2, -1, 0, 1, 2]) {
			const own = (((Math.round(a * parts) + k) % parts) + parts) % parts;
			out[own] = Math.max(out[own]!, Math.hypot(x, z));
		}
	}
	// (Drawn tight, it bends evenly from one of them to the next.)
	const near = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
	const over = (k: number) => out[(k + 2 * parts) % parts]!;
	const taut = out.map((_, k) =>
		Math.max(
			over(k),
			near.reduce(
				(sum, by) =>
					sum + Math.max(...near.map((n) => over(k + by + (n >> 1)))),
				0,
			) / near.length,
		),
	);
	const thick = 0.165;
	const round = (t: number): V => {
		const k = (((t % 1) + 1) % 1) * parts;
		const [a, b] = [Math.floor(k) % parts, (Math.floor(k) + 1) % parts];
		const far =
			mix(taut[a]!, taut[b]!, smooth(0, 1, k - Math.floor(k))) + thick * 0.72;
		const turn = t * 2 * Math.PI;
		return add(foot, [
			Math.cos(turn) * far,
			rope + 0.035 * Math.sin(turn * 2 + 1),
			Math.sin(turn) * far,
		]);
	};
	const tied = works();
	const many = 9;
	ropeAlong(tied, round, { radius: () => thick, turns: 17, parts: 238 });
	streamersOn(
		tied,
		Array.from({ length: 2 * many }, (_, k) => {
			const t = (k + 0.5) / (2 * many);
			const at = round(t);
			const facing = unit(sub(at, add(foot, [0, rope, 0])));
			return {
				at: add(at, [0, 1, 0], -thick * 0.7),
				facing: unit([facing[0], 0, facing[2]]),
				paper: k % 2 === 0,
			};
		}),
		seed,
		1.6,
	);

	const fence = works();
	const posts = 17;
	const post = (k: number): V => {
		const a = (k / posts) * 2 * Math.PI;
		return add(foot, [Math.cos(a) * FENCE, 0, Math.sin(a) * FENCE]);
	};
	for (let k = 0; k < posts; k++) {
		tube(
			fence,
			[
				[add(post(k), [0, 1, 0], -0.35), 0.062],
				[add(post(k), [0, 1, 0], 0.72), 0.056],
			],
			{ stuff: "bark", shade: 0.85, seed: k, sides: 8 },
		);
		for (const [h, by] of [
			[0.3, 0.6],
			[0.58, 0.61],
		] as const)
			tube(
				fence,
				[
					[add(post(k), [0, 1, 0], h), 0.026 * by * 1.6],
					[add(post(k + 1), [0, 1, 0], h), 0.026 * by * 1.6],
				],
				{ stuff: "bamboo", shade: 0.95, seed: k + 20, sides: 7 },
			);
	}
	return [wood, tied, fence];
}

/** Two posts that a rope hangs between, over the way: from there on one is among the old trees. */
export function roped(left: V, right: V, seed: number): Works[] {
	const out = works();
	const high = 4.3;
	const across = unit(sub(right, left));
	const facing = cross([0, 1, 0], across);
	for (const [k, foot] of [left, right].entries()) {
		tube(
			out,
			[
				[add(foot, [0, 1, 0], -0.4), 0.15],
				[add(foot, [0, 1, 0], high / 2), 0.142],
				[add(foot, [0, 1, 0], high), 0.13],
			],
			{ stuff: "bark", shade: 1.02, seed: 7 + k, sides: 14, lump: 0.05 },
		);
		// A stone round its foot, and a cap that sheds the rain.
		beam(
			out,
			add(add(foot, across, -0.3), [0, 1, 0], 0.02),
			add(add(foot, across, 0.3), [0, 1, 0], 0.02),
			[0.22, 0.6],
			{ stuff: "dressed", shade: 0.88, seed: 4 + k },
		);
		beam(
			out,
			add(add(foot, across, -0.2), [0, 1, 0], high + 0.03),
			add(add(foot, across, 0.2), [0, 1, 0], high + 0.03),
			[0.06, 0.4],
			{ stuff: "plank", shade: 0.7, seed: 9 + k },
		);
	}
	const [a, b] = [left, right].map((foot, k) =>
		add(add(foot, [0, 1, 0], high - 0.5), across, k ? -0.13 : 0.13),
	) as [V, V];
	/** (Thickest in its middle, as one is that hangs.) */
	const thick = (t: number) => 0.045 + 0.05 * Math.sin(Math.PI * t);
	const hangs = (t: number): V =>
		add(add(scale(a, 1 - t), b, t), [0, 1, 0], -SLACK * 4 * t * (1 - t));
	const tied = works();
	ropeAlong(tied, hangs, { radius: thick, turns: 9, parts: 64 });
	const random = randomOf(seed, 443);
	streamersOn(
		tied,
		Array.from({ length: 7 }, (_, k) => {
			const t = (k + 1) / 8;
			return {
				at: add(hangs(t), [0, 1, 0], -thick(t) * 0.8),
				facing: scale(facing, random() < 0.5 ? 1 : -1),
				paper: k % 2 === 0,
			};
		}),
		seed,
	);
	return [out, tied];
}
