/** Whoever acts a scene (./acting.test.ts) has their feet on the ground. */
import { expect, test } from "bun:test";
import type { Vector3 } from "three";
import {
	both,
	FRAME,
	groundAt,
	largest,
	placed,
	soleOf,
	times,
	walking,
} from "./acting.fixture";

const flat = (a: Vector3, b: Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

test.each([undefined, "slow", "fast"] as const)(
	"a foot that is down stays where it is, on the ground, and none goes into it: %s",
	(pace) => {
		const [slides, drifts, over, under] = [0, 0, 0, 0].map(largest);
		for (const [who, one] of walking(pace)) {
			const feet = both.map((side) => {
				const sole = soleOf(one, side);
				expect(sole.at.length).toBeGreaterThan(30);
				return {
					side,
					sole,
					/** The sole, and the corners of it that touched the ground. */
					last: undefined as { at: Float32Array; touch: number[] } | undefined,
					toes: [] as Vector3[],
				};
			});
			// Once the toes have come down they are where they stay until the foot goes.
			const gone = (foot: (typeof feet)[number], second: number) => {
				const { toes } = foot;
				const low = Math.min(...toes.map(({ y }) => y));
				const from = toes.findIndex(({ y }) => y < low + 5e-4);
				for (const it of toes.slice(from + 1))
					drifts!.put(flat(it, toes[from]!), who, second);
				foot.toes = [];
			};
			for (const second of times(one, 2 * FRAME)) {
				const now = one.at(second);
				const body = placed(one, now);
				for (const foot of feet) {
					const { side, sole, last } = foot;
					const at = body.shape(sole);
					const gaps = Array.from(
						{ length: at.length / 3 },
						(_, v) => at[v * 3 + 1]! - groundAt(at[v * 3]!, at[v * 3 + 2]!),
					);
					const gap = Math.min(...gaps);
					under!.put(-gap, who, second);
					if (!now.down[side]) {
						foot.last = undefined;
						gone(foot, second);
						continue;
					}
					over!.put(gap, who, second);
					// A foot that rolls has some place that touches the ground and stays; one that slides has none.
					if (last) {
						const { at: was, touch } = last;
						const moved = touch.map((v) =>
							Math.hypot(
								at[v * 3]! - was[v * 3]!,
								at[v * 3 + 2]! - was[v * 3 + 2]!,
							),
						);
						slides!.put(Math.min(...moved), who, second);
					}
					const touch = gaps.flatMap((it, v) =>
						it < Math.max(gap, 0) + 0.0025 ? [v] : [],
					);
					foot.last = { at, touch };
					foot.toes.push(body.joint(`${side}_toe_base`));
				}
			}
			for (const foot of feet) gone(foot, one.table.seconds);
		}
		slides!.below(0.002);
		drifts!.below(0.002);
		over!.below(0.01);
		under!.below(0.01);
	},
	120_000,
);
