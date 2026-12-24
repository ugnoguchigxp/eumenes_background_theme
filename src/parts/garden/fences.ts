import type { V } from "../vector";
import { tube, works, type Works } from "../works/shape";
import { kerbsOf, wallsOf } from "./built";
import { bambooFence } from "./gates";
import { court, type Place } from "./kinds";

/**
 * What a court ends at: a wall of earth or a white one, a hedge (./hedges.ts), a fence of bamboo, or nothing, so that
 * its ground goes on into the wood.
 */
export const fences = ["earth", "white", "hedge", "bamboo", "open"] as const;
export type Fence = (typeof fences)[number];
export const walled = (fence: Fence) => fence === "earth" || fence === "white";

/** Where a fence stands behind the sand's edge, and how far down each side towards the veranda it comes. */
export const FENCE = { off: 0.75, from: 0.5 } as const;
/** Its three straight lengths, each `right` and `away`: at the left, the back and the right. */
export const fenceLines = () => {
	const [side, back] = [court.side + FENCE.off, court.sand[1] + FENCE.off];
	return [
		[
			[-side, FENCE.from],
			[-side, back],
		],
		[
			[-side, back],
			[side, back],
		],
		[
			[side, back],
			[side, FENCE.from],
		],
	] as const;
};

/** Posts and canes so far apart that one sees through them, and so low that one looks over. `on`: its first post stands already. */
function openFence(
	out: Works,
	place: Place,
	a: readonly [number, number],
	b: readonly [number, number],
	seed: number,
	on: boolean,
) {
	const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
	const at = (l: number, h: number, w = 0): V =>
		place(a[0] + dx * l - dy * w, h, a[1] + dy * l + dx * w);
	const many = Math.round(long / 1.8);
	const step = long / many;
	const cane = (from: V, to: V, thick: number, own: number) =>
		tube(
			out,
			[
				[from, thick],
				[to, thick * 0.96],
			],
			{ stuff: "bamboo", shade: 0.97, seed: (seed + own) % 60, sides: 6 },
		);
	for (let k = 0; k <= many; k++) {
		if (k || !on)
			tube(
				out,
				[
					[at(k * step, -0.3), 0.038],
					[at(k * step, 1.12), 0.036],
				],
				{ stuff: "bark", shade: 0.62, seed: (seed + k) % 40, sides: 7 },
			);
		if (k === many) continue;
		// (Where two rails are tied together one lies on the other.)
		const lies = k % 2 ? 0.017 : -0.017;
		for (const [n, h] of [0.3, 0.62, 0.94].entries())
			cane(
				at((k - 0.02) * step, h + lies, 0.05),
				at((k + 1.02) * step, h + lies, 0.05),
				0.0155,
				k * 3 + n,
			);
		// (By turns before the rails and behind them.)
		for (let j = 1; j <= 4; j++) {
			const off = 0.05 + (j % 2 ? -0.031 : 0.031);
			const l = (k + j / 5) * step;
			cane(
				at(l, -0.05, off),
				at(l, 1.06 + 0.012 * (j % 3), off),
				0.013,
				k * 5 + j,
			);
		}
	}
}

/** What is built round a court: its fence, but for a hedge, and its kerbs, down each side as far as `sides` if it has a shore. */
export function fenceOf(
	place: Place,
	fence: Fence,
	seed: number,
	sides?: readonly [number, number],
): Works {
	if (walled(fence)) return wallsOf(place, fence === "white");
	const out = works();
	kerbsOf(out, place, sides);
	if (fence === "bamboo")
		for (const [k, [a, b]] of fenceLines().entries()) {
			const own = seed + k * 11;
			// (At the corners the back's canes lie on those of the sides.)
			const lifted: Place = (right, up, away) =>
				place(right, up + (k === 1 ? 0.012 : 0), away);
			if (seed % 2) openFence(out, lifted, a, b, own, k > 0);
			else bambooFence(out, lifted, a, b, own);
		}
	return out;
}
