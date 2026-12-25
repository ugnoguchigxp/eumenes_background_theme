/** Bands and knots that hold what is laid on: pulled tight, or tied. */
import { Vector3 } from "three";
import {
	bounds,
	type Builder,
	builder,
	hull,
	type Point,
	reach,
	type Skin,
} from "./extras-mesh";
import { away, type Over } from "./over-body";

/** On the plain strip at the left of a picture. */
export const onBand = (i: number, k: number): [number, number] => [
	0.02 + 0.03 * (k % 6),
	(i % 24) / 24,
];

/** A place on the body and its clothes, so far round at a height, `off` metres out: never under a belly. */
export function lies(over: Over, off: number) {
	return (round: number, y: number) =>
		away(over, round, over.trunk.out(y, round) + off, y);
}

/** A knot at `round` with two ends that hang from it. */
export function knot(
	over: Over,
	mesh: ReturnType<typeof builder>,
	round: number,
	y: number,
	size: number,
	ends: number,
) {
	const on = lies(over, 0.012 + size * 0.4);
	const at = on(round, y);
	const held = over.bind(at, 0);
	const skin = { uv: onBand, bind: () => held, line: 0.8 };
	mesh.ball(
		at,
		[
			new Vector3(size, 0, 0),
			new Vector3(0, size * 0.9, 0),
			new Vector3(0, 0, size * 0.7),
		],
		6,
		10,
		skin,
	);
	for (const g of [1, -1]) {
		const steps = 8;
		const hang = lies(over, 0.012);
		const rows = Array.from({ length: steps }, (_, i) => {
			const t = i / (steps - 1);
			const fall = y - ends * t;
			const aside = g * (size * 0.4 + 0.05 * ends * 6 * t * 0.5);
			const p = hang(round + (aside / 0.15) * 40, fall);
			const wide = size * (0.55 + 0.5 * Math.min(1, t * 2));
			return [-1, 0, 1, 0].map((s, k) =>
				p
					.clone()
					.add(
						new Vector3(
							s * wide * 0.8,
							0,
							(k === 1 ? 0.006 : k === 3 ? -0.004 : 0) * (round > 90 ? -1 : 1),
						),
					),
			);
		});
		mesh.loft(rows, {
			closed: true,
			uv: onBand,
			bind: (p) => over.bind(p, 0),
			line: 0.8,
		});
	}
}

/** A band along a path that lies on what is under it: `outs` point away from there. */
export function strap(
	mesh: Builder,
	path: Vector3[],
	outs: Vector3[],
	wide: number,
	how: Pick<Skin, "bind" | "uv"> & { loop?: boolean; thick?: number },
) {
	const thick = how.thick ?? 0.005;
	const n = path.length;
	const rows = path.map((p, i) => {
		const before = path[how.loop ? (i + n - 1) % n : Math.max(0, i - 1)]!;
		const after = path[how.loop ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
		const way = after.clone().sub(before).normalize();
		const side = new Vector3().crossVectors(way, outs[i]!).normalize();
		const up = new Vector3().crossVectors(side, way).normalize();
		return (
			[
				[-0.5, 0],
				[-0.42, 1],
				[0.42, 1],
				[0.5, 0],
			] as const
		).map(([across, off]) =>
			p
				.clone()
				.addScaledVector(side, across * wide)
				.addScaledVector(up, (off - 0.2) * thick),
		);
	});
	if (how.loop) rows.push(rows[0]!);
	mesh.loft(rows, {
		closed: true,
		uv: how.uv,
		bind: how.bind,
		line: 0.8,
	});
}

/**
 * How a strap lies that is pulled tight round the body: in the plane through `from` and `to` and straight
 * back it goes over what sticks out, and from there to there without following the hollows. Turns begin at
 * the end below and go by the front. What is more than `low` along the way does not count.
 */
export function tight(over: Over, from: Vector3, to: Vector3, low = 9) {
	const down = to.clone().sub(from).setZ(0).normalize();
	const side = new Vector3(-down.y, down.x, 0);
	const outline = (aside: number, thick = 0.018) => {
		const flat: Point[] = [];
		const { points } = over;
		for (let i = 0; i < points.length; i += 3) {
			const [x, y] = [points[i]! - from.x, points[i + 1]! - from.y];
			if (Math.abs(x * side.x + y * side.y - aside) > thick) continue;
			const along = x * down.x + y * down.y;
			if (along < low) flat.push([along, points[i + 2]!]);
		}
		return hull(flat);
	};
	return (aside: number, off: number) => {
		const edge = outline(aside);
		const b = bounds(edge);
		const middle: Point = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
		return (turn: number) => {
			const a = (turn * Math.PI) / 180;
			const way: Point = [Math.cos(a), Math.sin(a)];
			const far = reach(edge, middle, way) + off;
			return {
				at: from
					.clone()
					.setZ(0)
					.addScaledVector(side, aside)
					.addScaledVector(down, middle[0] + way[0] * far)
					.add(new Vector3(0, 0, middle[1] + way[1] * far)),
				out: new Vector3(down.x * way[0], down.y * way[0], way[1]),
			};
		};
	};
}
