/** Socks, and the straps of a sandal: both lie on the foot and shin themselves. */
import {
	bounds,
	type Builder,
	hull,
	lerp,
	mixed,
	type Point,
	reach,
} from "./extras-mesh";
import type { Art } from "./piece";
import type { Foot } from "./shoes-foot";

const around = (n: number, k: number): Point => [
	Math.cos((k / n) * Math.PI * 2),
	Math.sin((k / n) * Math.PI * 2),
];
const middleOf = (points: Point[]): Point => {
	const b = bounds(points);
	return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
};
const SIDES = 12;
/** How far a sock stands off the skin. */
const THICK = 0.0038;

/** Where the two straps over a sandalled foot go, and how wide each is. */
const bands = (own: Foot): Point[] => [
	[own.ball - 0.008, 0.03 * own.scale],
	[own.ball - 0.066 * own.scale, 0.024 * own.scale],
];

/** A sock's leg, from inside the shoe to its top; `foot` covers the toes too, for sandals. */
export function sock(
	mesh: Builder,
	own: Foot,
	top: number,
	wholeFoot: boolean,
) {
	const { ankle } = own;
	const middle = middleOf(own.level(ankle + 0.02));
	// Closer together at the bottom, where the foot turns into the leg.
	const shin = ankle + 0.018;
	const heights = [
		ankle - 0.042,
		ankle - 0.028,
		ankle - 0.015,
		ankle,
		shin,
		lerp(shin, top, 0.34),
		lerp(shin, top, 0.67),
		top,
		top - 0.004,
	];
	const rows = heights.map((y, i) => {
		const outline = hull(own.level(Math.min(y, top)));
		const out = i === heights.length - 1 ? -0.0006 : THICK;
		return Array.from({ length: SIDES + 1 }, (_, k) => {
			const [x, z] = around(SIDES, k % SIDES);
			const far = reach(outline, middle, [x, z]) + out;
			return own.world(middle[0] + x * far, middle[1] + z * far, y);
		});
	});
	mesh.loft(rows, {
		uv: (i, k) => [k / SIDES, Math.max(0, 1 - i / (heights.length - 2))],
		bind: (p, i, k) => {
			const [x] = around(SIDES, k % SIDES);
			return own.bind(middle[0] + x * 0.03, Math.min(p.y, heights[i]!));
		},
	});
	if (!wholeFoot) return;
	const long = own.toe - own.heel;
	const at = (f: number) => own.heel + long * f;
	// A ring at each edge of a strap too, so that none of the sock stands out through it.
	const straps = bands(own);
	const places = [
		...[0.015, 0.12, 0.24, 0.38, 0.52, 0.8, 0.91, 0.975]
			.map(at)
			.filter((s) => straps.every(([b, w]) => Math.abs(s - b) > w / 2 + 0.006)),
		...straps.flatMap(([s, wide]) => [s - wide / 2, s + wide / 2]),
	].sort((a, b) => a - b);
	places.unshift(own.heel - THICK);
	places.push(own.toe + THICK);
	// The toes are all hidden, so the sock's end is one round toe rather than their outline.
	const tip = at(0.8);
	const feet = places.map((s, i) => {
		const here = Math.min(tip, Math.max(at(0.015), s));
		const outline = hull(own.across(here).filter((p) => p[1] < ankle - 0.004));
		const centre = middleOf(outline);
		const under = bounds(outline).y0;
		const past = Math.max(0, (s - tip) / (own.toe + THICK - tip));
		const left = i === 0 ? 0 : Math.sqrt(Math.max(0, 1 - past * past));
		return Array.from({ length: SIDES + 1 }, (_, k) => {
			const [x, y] = around(SIDES, k % SIDES);
			const far = i === 0 ? 0 : reach(outline, centre, [x, y]) + THICK;
			const high = centre[1] + y * far;
			return own.world(
				s,
				centre[0] + x * far * left ** 0.6,
				past > 0 ? under + (high - under) * (0.15 + 0.85 * left) : high,
			);
		});
	});
	mesh.loft(feet, {
		uv: (_, k) => [k / SIDES, 0.95],
		bind: (p, i) => own.bind(places[i]!, p.y),
	});
}

export function sockArt(colour: string): Art {
	return {
		key: `sock:${colour}`,
		width: 32,
		height: 128,
		draw: (on) => {
			on.fillStyle = colour;
			on.fillRect(0, 0, 32, 128);
			on.fillStyle = mixed(colour, "#1d1412", 0.3);
			on.fillRect(0, 13, 32, 2);
			on.fillRect(0, 21, 32, 2);
		},
	};
}

/** The straps go on the sandal's picture, in the upper's part of it. */
const along = (u: number, v: number): Point => [u, 0.075 + 0.15 * v];

/** An arch over the foot, from one edge of the sole to the other. */
function arch(mesh: Builder, own: Foot, at: number, wide: number, off: number) {
	const ends = [at - wide / 2, at + wide / 2].map((s) => {
		const outline = hull(own.across(s).filter((p) => p[1] < own.ankle));
		const b = bounds(outline);
		return { s, outline, centre: [(b.x0 + b.x1) / 2, 0.012] as Point };
	});
	const steps = 12;
	const rows = Array.from({ length: steps + 1 }, (_, i) => {
		const angle = ((i / steps) * 204 - 12) * (Math.PI / 180);
		const way: Point = [Math.cos(angle), Math.sin(angle)];
		const [a, b] = ends.map(({ s, outline, centre }) => {
			const far = Math.max(0.01, reach(outline, centre, way));
			return (out: number) =>
				own.world(
					s,
					centre[0] + way[0] * (far + out),
					centre[1] + way[1] * (far + out),
				);
		}) as [
			(out: number) => ReturnType<Foot["world"]>,
			(out: number) => ReturnType<Foot["world"]>,
		];
		return [a(off), a(off + 0.0032), b(off + 0.0032), b(off)];
	});
	// No face underneath: on a twisted strap it would show through the one on top.
	mesh.loft(rows, {
		uv: (i, k) => along(i / steps, k === 1 ? 0 : k === 2 ? 1 : 0.5),
		bind: (p) => own.bind(at, Math.min(p.y, 0.05)),
	});
}

/** Two cords over the foot, from between the big toe and the next to the edges of the sole before the heel. */
export function thong(mesh: Builder, own: Foot, socked: boolean) {
	const off = socked ? THICK + 0.0008 : 0.0008;
	const [from, to] = [
		own.toe - 0.042 * own.scale,
		own.ball - 0.062 * own.scale,
	];
	const half = 0.0062 * own.scale;
	const steps = 9;
	for (const side of [1, -1]) {
		const rows = Array.from({ length: steps + 1 }, (_, i) => {
			const t = i / steps;
			const s = lerp(from, to, t);
			const outline = hull(own.across(s).filter((p) => p[1] < own.ankle));
			const b = bounds(outline);
			const centre: Point = [(b.x0 + b.x1) / 2, 0.012];
			// The hole is nearer to the big toe, and the ends go down past the edge of the foot.
			const start = 104;
			const end = side > 0 ? -10 : 190;
			const angle = (start + (end - start) * t ** 1.25) * (Math.PI / 180);
			const way: Point = [Math.cos(angle), Math.sin(angle)];
			const far = Math.max(0.01, reach(outline, centre, way));
			const low = i === 0 ? -0.012 : off;
			const at = (along: number, out: number) =>
				own.world(
					s + along,
					centre[0] + way[0] * (far + out),
					centre[1] + way[1] * (far + out),
				);
			return [
				at(-half, low),
				at(-half * 0.7, low + 0.0058),
				at(half * 0.7, low + 0.0058),
				at(half, low),
			];
		});
		mesh.loft(rows, {
			uv: (i, k) => along(i / steps, k === 1 ? 0 : k === 2 ? 1 : 0.5),
			bind: (p, i) => own.bind(lerp(from, to, i / steps), Math.min(p.y, 0.05)),
		});
	}
}

export function straps(mesh: Builder, own: Foot, socked: boolean) {
	const off = socked ? THICK + 0.0022 : 0.0012;
	for (const [s, wide] of bands(own)) arch(mesh, own, s, wide, off);

	// Round the ankle, and down the back of the heel to the sole.
	const y = own.ankle - 0.006;
	const outline = hull(own.level(y));
	const middle = middleOf(outline);
	const rows = Array.from({ length: SIDES + 1 }, (_, k) => {
		const way = around(SIDES, k % SIDES);
		const far = reach(outline, middle, way);
		const at = (out: number, up: number) =>
			own.world(
				middle[0] + way[0] * (far + out),
				middle[1] + way[1] * (far + out),
				y + up,
			);
		return [
			at(off, -0.007),
			at(off + 0.003, -0.007),
			at(off + 0.003, 0.007),
			at(off, 0.007),
		];
	});
	mesh.loft(rows, {
		uv: (i, k) => along(i / SIDES, k === 1 ? 0 : k === 2 ? 1 : 0.5),
		bind: (p) => own.bind(0, p.y),
	});
	// Over socks it is worn loose at the heel.
	if (socked) return;
	// A high-arched heel may not reach down to the lowest of these.
	const levels = [0.004, 0.02, 0.045, y - 0.004]
		.map((h) => ({ h, cut: own.level(h) }))
		.filter((level) => level.cut.length > 0);
	const back = levels.map(({ h, cut }) => {
		const s = Math.min(...cut.map((p) => p[0])) - off;
		const t = bounds(cut.filter((p) => p[0] < s + 0.02));
		const centre = (t.y0 + t.y1) / 2;
		return [
			own.world(s, centre - 0.009, h),
			own.world(s - 0.003, centre - 0.009, h),
			own.world(s - 0.003, centre + 0.009, h),
			own.world(s, centre + 0.009, h),
		];
	});
	mesh.loft(back, {
		uv: (i) => along(i / (levels.length - 1), 0.5),
		bind: (p) => own.bind(0, p.y),
	});
}
