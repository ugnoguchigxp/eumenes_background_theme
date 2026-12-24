import { counted, positive, within } from "../limits";
import { add, length, mix, scale, sub, unit, type V } from "../vector";
import { beam, corner, MANY, mixed, type Of, type Works } from "./pieces";

/** Moves places a frame has `along`, `up` and `aside` of its middle into the land. */
export type Frame = (along: number, up: number, aside: number) => V;
/** The frame whose middle is there. Its `along` is +x turned towards +z by `heading`, in radians. */
export const frameAt =
	([x, y, z]: V, heading: number): Frame =>
	(along, up, aside) => {
		const [c, s] = [Math.cos(heading), Math.sin(heading)];
		return [x + c * along - s * aside, y + up, z + s * along + c * aside];
	};

/** A hewn block whose middle is at (`l`, `h`, `w`) of the frame, turned by `tilt` radians in its wall. */
export function block(
	out: Works,
	frame: Frame,
	[l, h, w]: V,
	[long, tall, wide]: V,
	of: Of,
	tilt = 0,
) {
	const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
	const a = frame(l - (c * long * 0.97) / 2, h - (s * long * 0.97) / 2, w);
	const b = frame(l + (c * long * 0.97) / 2, h + (s * long * 0.97) / 2, w);
	const zero = frame(0, 0, 0);
	const up = sub(frame(-s, c, 0), zero);
	beam(out, a, b, [tall * 0.96, wide], { up, rough: 0.025, ...of });
}

/**
 * An arch in a wall, its inside `radius` across from its middle at height `spring`: `rows` of wedges side by
 * side from `from` to `to` across the wall, `deep` metres thick.
 */
export function archRing(
	out: Works,
	frame: Frame,
	asked: {
		middle: number;
		spring: number;
		radius: number;
		deep: number;
		from: number;
		to: number;
		wedges: number;
		rows?: number;
	},
	of: Of,
	chance: () => number,
) {
	const { middle, spring, radius, deep, from, to, wedges, rows = 1 } = asked;
	counted("wedges", wedges, 1, MANY);
	counted("rows", rows, 1, MANY);
	const r = radius + deep / 2;
	const wide = (to - from) / rows;
	for (let row = 0; row < rows; row++)
		for (let k = 0; k < wedges; k++) {
			const a = (Math.PI * (k + 0.5)) / wedges;
			block(
				out,
				frame,
				[
					middle - Math.cos(a) * r,
					spring + Math.sin(a) * r,
					from + (row + 0.5) * wide,
				],
				[(Math.PI * r) / wedges, deep, wide],
				{
					...of,
					shade: (of.shade ?? 1) * (0.84 + 0.3 * chance()),
					seed: Math.floor(chance() * 90),
				},
				Math.PI / 2 - a,
			);
		}
}

/**
 * A wall laid in courses from `from` to `to` metres along the frame, where `has(l, h)` says there is any;
 * `thick` through, its middle at `aside`.
 */
export function courses(
	out: Works,
	frame: Frame,
	asked: {
		from: number;
		to: number;
		low: number;
		high: number;
		course: number;
		long: readonly [number, number];
		thick: number;
		aside: number;
		has: (l: number, h: number) => boolean;
	},
	of: Of,
	chance: () => number,
) {
	const { from, to, low, high, course, long, thick, aside, has } = asked;
	positive("course", course);
	for (const own of long) positive("long", own);
	const laid =
		(Math.abs(high - low) / course) * (Math.abs(to - from) / long[0]);
	within("blocks in a wall", laid, 0, MANY);
	for (let h = low + course / 2; h < high; h += course)
		for (let l = from - long[0] * chance(); l < to;) {
			const own = mix(...long, chance());
			const middle = l + own / 2;
			if (middle > from && middle < to && has(middle, h))
				block(out, frame, [middle, h, aside], [own, course, thick], {
					...of,
					shade: (of.shade ?? 1) * (0.84 + 0.3 * chance()),
					seed: Math.floor(chance() * 90),
				});
			l += own;
		}
}

/** A stone laid in the ground: `outline` is its upper face, as for `slab`, its edge worn down `round` metres. */
export function flag(
	out: Works,
	outline: readonly V[],
	round: number,
	of: Of & { along: V },
) {
	counted("corners of a flag", outline.length, 3, MANY);
	const middle = scale(
		outline.reduce((sum, v) => add(sum, v, 1), [0, 0, 0] as V),
		1 / outline.length,
	);
	const grain = (v: V) => [v[0] - middle[0], v[2] - middle[2]] as const;
	const rim = outline.map((v) => {
		const out_ = unit(sub(v, middle));
		return corner(
			out,
			add(v, [0, 1, 0], -round),
			unit([out_[0], 0.75, out_[2]]),
			of,
			grain(v),
			0.75,
		);
	});
	// (All drawn in by the same share: so it has no hollow either.)
	const wide =
		outline.reduce((sum, v) => sum + length(sub(v, middle)), 0) /
		outline.length;
	const top = outline.map((v) => {
		const at = mixed(v, middle, Math.min(0.3, (1.25 * round) / wide));
		return corner(out, at, [0, 1, 0], of, grain(at));
	});
	for (let k = 1; k < top.length - 1; k++)
		out.index.push(top[0]!, top[k]!, top[k + 1]!);
	outline.forEach((_, i) => {
		const n = (i + 1) % outline.length;
		out.index.push(rim[i]!, rim[n]!, top[n]!, rim[i]!, top[n]!, top[i]!);
	});
}
