/** Handrails, in one row or in two, and what is under them. */
import {
	board,
	type Built,
	type Frame,
	type Of,
	quad,
	toned,
} from "../house/pieces";
import { oblong, rounded, swept } from "../house/swept";
import type { V } from "../vector";
import type { Guard, Paint } from "./kind";

/** Metres from the step's front edge to a handrail: of two rows, and of a single one. */
export const HANDS = { two: [0.85, 0.65], one: [0.9] } as const;
/** A rail goes on level so far before the first step and behind the last. */
const ON = 0.45;

/** A place that a guard goes by: metres along (towards -z), and the height there. */
export type Along = readonly [far: number, y: number];
/** Along one side at `x`. `side`: on which side of it one walks, -1 or 1. */
export function guarded(
	{ shape, panes }: { shape: Built; panes: Built },
	f: Frame,
	x: number,
	side: -1 | 1,
	line: readonly Along[],
	{
		guard,
		two,
		paint,
		high = 1.1,
	}: { guard: Guard; two: boolean; paint: Paint; high?: number },
) {
	const at = ([far, y]: Along, up: number, off = 0): V => [
		x + off,
		y + up,
		-far,
	];
	const iron: Of = { stuff: "iron", tint: paint, seed: 13 };
	const hand: Of = { stuff: "iron", tint: [0.6, 0.61, 0.61], seed: 14 };
	const wall = guard === "wall";
	const [first, last] = [line[0]!, line.at(-1)!];
	// The handrails, on the side where one walks.
	const off = side * (wall ? 0.09 : 0.07);
	for (const up of HANDS[two ? "two" : "one"]) {
		swept(
			shape,
			f,
			[
				at([first[0] - ON, first[1]], up, off),
				...line.map((it) => at(it, up, off)),
				at([last[0] + ON, last[1]], up, off),
			],
			rounded(0.036, 7),
			guard === "iron" ? iron : hand,
			{ smooth: true, ends: true },
		);
	}
	const long = last[0] - first[0];
	const heightAt = (far: number) => {
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1]!, line[i]!];
			if (far <= b[0] + 1e-6)
				return a[1] + ((b[1] - a[1]) * (far - a[0])) / (b[0] - a[0] || 1);
		}
		return last[1];
	};
	const many = Math.max(1, Math.round(long / 1.3));
	for (let k = 0; k <= many; k++) {
		const far = first[0] + 0.03 + ((long - 0.06) * k) / many;
		const y = heightAt(far);
		if (wall) {
			for (const up of HANDS[two ? "two" : "one"])
				board(
					shape,
					f,
					[Math.min(x, x + off), y + up - 0.04, -far - 0.012],
					[Math.max(x, x + off), y + up - 0.016, -far + 0.012],
					hand,
				);
			continue;
		}
		board(
			shape,
			f,
			[x - 0.02, y - 0.05, -far - 0.02],
			[x + 0.02, y + high, -far + 0.02],
			iron,
			{ but: "d" },
		);
		for (const up of HANDS[two ? "two" : "one"])
			board(
				shape,
				f,
				[Math.min(x, x + off), y + up - 0.045, -far - 0.01],
				[Math.max(x, x + off), y + up - 0.02, -far + 0.01],
				iron,
				{ but: side > 0 ? "l" : "r" },
			);
	}
	if (wall) return;
	swept(
		shape,
		f,
		line.map((it) => at(it, high)),
		oblong(0.05, 0.04),
		iron,
		{ ends: true },
	);
	if (guard === "rails")
		for (const up of [0.18, 0.5])
			swept(
				shape,
				f,
				line.map((it) => at(it, up)),
				oblong(0.03, 0.03),
				iron,
			);
	if (guard === "iron") {
		swept(
			shape,
			f,
			line.map((it) => at(it, 0.1)),
			oblong(0.03, 0.03),
			iron,
		);
		const some = Math.round(long / 0.13);
		for (let k = 1; k < some; k++) {
			const far = first[0] + (long * k) / some;
			const y = heightAt(far);
			board(
				shape,
				f,
				[x - 0.008, y + 0.1, -far - 0.008],
				[x + 0.008, y + high - 0.02, -far + 0.008],
				iron,
				{ but: "td" },
			);
		}
	}
	if (guard === "panel" || guard === "glass")
		for (let i = 1; i < line.length; i++) {
			const [a, b] = [line[i - 1]!, line[i]!];
			for (const way of guard === "glass" ? [1] : [1, -1]) {
				const four = [
					at(a, 0.08, way * 0.012),
					at(b, 0.08, way * 0.012),
					at(b, high - 0.06, way * 0.012),
					at(a, high - 0.06, way * 0.012),
				] as const;
				quad(
					guard === "glass" ? panes : shape,
					f,
					way > 0 ? four : [four[1], four[0], four[3], four[2]],
					guard === "glass"
						? { stuff: "pane", tint: [0.62, 0.67, 0.67], seed: 0 }
						: { stuff: "paint", tint: toned(paint, 1.06), seed: 15 },
				);
			}
		}
}
