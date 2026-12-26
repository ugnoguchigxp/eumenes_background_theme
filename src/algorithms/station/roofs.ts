/** What covers a platform's roof, what hangs from its edges, and how its ends are shut. */
import {
	board,
	type Built,
	type Frame,
	type Of,
	type P,
	quad,
	type Rgb,
	sheet,
	toned,
	within,
} from "../house/pieces";
import { oblong, swept } from "../house/swept";
import type { V } from "../vector";
import type { Shed } from "./shed";
import type { Lasting } from "./styles";
import type { Said } from "./wording";

/** What is there to draw: what light falls on, and panes that one sees through. */
export type Made = {
	shape: Built;
	panes: Built;
	/** What its signs say, if anybody has said what. */
	said?: Said | undefined;
};
export const PANE: Of = { stuff: "pane", tint: [0.62, 0.67, 0.67], seed: 0 };
export const MILK: Of = { stuff: "pane", tint: [0.7, 0.72, 0.71], seed: 1 };

/** How thick each cover is with what it lies on. */
const thick = {
	tile: 0.13,
	slate: 0.07,
	corrugated: 0.05,
	folded: 0.15,
	glass: 0.05,
	membrane: 0.02,
} as const;
const stuffOf = {
	tile: "smoked-tile",
	slate: "slate",
	corrugated: "corrugated",
	folded: "folded",
	membrane: "cloth",
} as const;

export function coverOf(
	{ cover, seed }: Pick<Shed, "cover" | "seed">,
	look: Lasting,
): Of {
	const tint =
		cover === "membrane"
			? ([0.7, 0.69, 0.66] as Rgb)
			: look.covers[seed % look.covers.length]!;
	return {
		stuff: cover === "glass" ? "paint" : stuffOf[cover],
		tint,
		seed: (seed * 29) % 256,
	};
}

/** The covering of one slope between two places of the underside, along x from `a` to `b`. */
function slope(
	{ shape, panes }: Made,
	f: Frame,
	shed: Shed,
	look: Lasting,
	[a, b]: P,
	[p, q]: readonly [P, P],
	/** Metres up the whole roof to where this slope begins. */
	gone: number,
) {
	const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
	const n: P = [(p[0] - q[0]) / long, (p[1] - q[1]) / -long];
	// (It is given from the front to the back: up is over it.)
	const up: P = [n[1], n[0]];
	const t = thick[shed.cover];
	const over = ([z, y]: P): P => [z + up[0] * t, y + up[1] * t];
	const [po, qo] = [over(p), over(q)];
	const at = (x: number, [z, y]: P): V => [x, y, z];
	if (shed.cover === "glass") {
		quad(panes, f, [at(a, po), at(b, po), at(b, qo), at(a, qo)], MILK, {
			from: [a, gone],
		});
		const bars: Of = { stuff: "iron", tint: shed.paint, seed: 9 };
		const many = Math.max(1, Math.round((b - a) / 0.62));
		for (let k = 0; k <= many; k++) {
			const x = a + 0.02 + ((b - a - 0.04) * k) / many;
			swept(
				shape,
				f,
				[at(x, [p[0], p[1] + t / 2]), at(x, [q[0], q[1] + t / 2])],
				oblong(0.04, 0.07),
				bars,
			);
		}
		return;
	}
	const cover = coverOf(shed, look);
	quad(shape, f, [at(a, po), at(b, po), at(b, qo), at(a, qo)], cover, {
		from: [a, gone],
	});
	quad(
		shape,
		f,
		[at(b, p), at(a, p), at(a, q), at(b, q)],
		// (Boards lie along the roof; plates run down it.)
		look.under,
		{ open: [0.8, 0.8, 0.8, 0.8], from: [-b, gone] },
	);
}

/** All of the roof but what bears it. */
export function covered(made: Made, f: Frame, shed: Shed, look: Lasting) {
	const { from, to, roof } = shed;
	if (roof === "saw") return saw(made, f, shed, look);
	const { line, cover } = shed;
	let gone = 0;
	for (let i = 1; i < line.length; i++) {
		const [p, q] = [line[i - 1]!, line[i]!];
		slope(made, f, shed, look, [from, to], [p, q], gone);
		gone += Math.hypot(q[0] - p[0], q[1] - p[1]);
	}
	const t = thick[cover];
	const { shape } = made;
	const trim: Of = { stuff: "paint", tint: trimOf(shed), seed: 12 };
	const heavy = cover === "tile";
	const own = coverOf(shed, look);
	// Its four edges, each as thick as it is.
	for (const [k, [z, y]] of [line[0]!, line.at(-1)!].entries()) {
		const at = within(f, [0, 0, z], k ? Math.PI : 0);
		const [a, b] = k ? [-to, -from] : [from, to];
		quad(
			shape,
			at,
			[
				[a, y - 0.03, 0.004],
				[b, y - 0.03, 0.004],
				[b, y + t, 0.004],
				[a, y + t, 0.004],
			],
			heavy ? own : trim,
			{ from: [a, 0] },
		);
	}
	const peak = roof === "gable" ? line[1]! : undefined;
	if (peak && cover !== "glass") {
		const size = heavy ? 0.26 : 0.12;
		board(
			shape,
			f,
			[from - 0.05, peak[1] + t - 0.02, peak[0] - size / 2],
			[to + 0.05, peak[1] + t + size * 0.7, peak[0] + size / 2],
			heavy ? own : { stuff: "iron", tint: toned(own.tint, 0.9), seed: 4 },
			{ but: "d" },
		);
	}
	for (const side of [-1, 1] as const)
		if (!shed.joins[side < 0 ? 0 : 1]) ended(made, f, shed, look, side, trim);
}
/** The colour of its boards and its trim: pale beside dark iron, as it was the custom. */
export function trimOf({ paint, bears }: Shed): Rgb {
	return bears === "iron" ? [0.68, 0.65, 0.57] : toned(paint, 0.96);
}

/** One end: what one sees of its thickness, and a gable's three corners shut with boards. */
function ended(
	{ shape, panes }: Made,
	f: Frame,
	shed: Shed,
	look: Lasting,
	side: -1 | 1,
	trim: Of,
) {
	const { line, from, to, cover, roof, bears } = shed;
	const x = side < 0 ? from : to;
	const at = within(f, [x, 0, 0], (side * Math.PI) / 2);
	/** (Across it goes along that frame's own x, which is -z on the right side and z on the left.) */
	const flat = ([z, y]: P): P => [-side * z, y];
	const t = thick[cover] + 0.02;
	for (let i = 1; i < line.length; i++) {
		const [p, q] = [flat(line[i - 1]!), flat(line[i]!)];
		const [a, b] = side < 0 ? [q, p] : [p, q];
		const drop = bears === "timber" || bears === "iron" ? 0.14 : 0.03;
		quad(
			shape,
			at,
			[
				[a[0], a[1] - drop, 0.02],
				[b[0], b[1] - drop, 0.02],
				[b[0], b[1] + t, 0.02],
				[a[0], a[1] + t, 0.02],
			],
			trim,
		);
		quad(
			shape,
			at,
			[
				[b[0], b[1] - drop, -0.02],
				[a[0], a[1] - drop, -0.02],
				[a[0], a[1], -0.02],
				[b[0], b[1], -0.02],
			],
			trim,
			{ open: [0.6, 0.6, 0.6, 0.6] },
		);
	}
	if (roof !== "gable" || (bears !== "iron" && bears !== "timber")) return;
	const three = line.map(flat);
	if (side < 0) three.reverse();
	const [a, b, c] = three as [P, P, P];
	const of: Of =
		bears === "iron"
			? { stuff: "planks", tint: toned(trim.tint, 0.97), seed: 44 }
			: { stuff: "planks", tint: [0.41, 0.35, 0.28], seed: 45 };
	const inner = look.eave - 0.02;
	if (cover === "glass") {
		sheet(panes, at, [[a[0], inner], [c[0], inner], b], [], 0, PANE);
		return;
	}
	const ring: P[] = [
		[a[0], inner],
		[c[0], inner],
		[b[0], b[1] - 0.05],
	];
	sheet(shape, at, ring, [], -0.03, of);
	const back = within(at, [0, 0, -0.03], Math.PI);
	sheet(
		shape,
		back,
		ring.map(([u, v]): P => [-u, v]).toReversed(),
		[],
		0.012,
		of,
		() => 0.6,
	);
}

/** Many small roofs side by side, their ridges across the platform: glass on iron. */
function saw(made: Made, f: Frame, shed: Shed, look: Lasting) {
	const { shape, panes } = made;
	const { from, to, front, back, bay, eave, paint } = shed;
	const many = Math.round((to - from) / bay) * 2;
	const wide = (to - from) / many;
	const rise = wide * 0.34;
	const trim: Of = { stuff: "paint", tint: trimOf(shed), seed: 12 };
	const bars: Of = { stuff: "iron", tint: toned(paint, 1.05), seed: 9 };
	const solid = coverOf(shed, look);
	const glazed = shed.cover === "glass" || shed.cover === "slate";
	for (let k = 0; k < many; k++) {
		const [a, c] = [from + k * wide, from + (k + 1) * wide];
		const b = (a + c) / 2;
		for (const [low, top, side] of [
			[a, b, -1],
			[c, b, 1],
		] as const) {
			const four = (y: number, z0: number, z1: number) =>
				side < 0
					? ([
							[low, eave + y, z1],
							[low, eave + y, z0],
							[top, eave + rise + y, z0],
							[top, eave + rise + y, z1],
						] as const)
					: ([
							[low, eave + y, z0],
							[low, eave + y, z1],
							[top, eave + rise + y, z1],
							[top, eave + rise + y, z0],
						] as const);
			if (glazed) {
				quad(panes, f, four(0.05, front, back), MILK);
				const rows = Math.max(2, Math.round((front - back) / 0.62));
				for (let r = 0; r <= rows; r++) {
					const z = back + 0.03 + ((front - back - 0.06) * r) / rows;
					swept(
						shape,
						f,
						[
							[low, eave + 0.025, z],
							[top, eave + rise + 0.025, z],
						],
						oblong(0.035, 0.06),
						bars,
					);
				}
			} else {
				quad(shape, f, four(0.08, front, back), solid);
				const [p, q, r, s] = four(0, front, back);
				quad(shape, f, [q, p, s, r], look.under, {
					open: [0.62, 0.62, 0.62, 0.62],
				});
			}
		}
		board(
			shape,
			f,
			[b - 0.05, eave + rise + 0.01, back],
			[b + 0.05, eave + rise + 0.12, front],
			bars,
		);
		// A gutter between two of them.
		if (k)
			board(
				shape,
				f,
				[a - 0.09, eave - 0.1, back],
				[a + 0.09, eave + 0.03, front],
				bars,
			);
		for (const [z, turn] of [
			[front, 0],
			[back, Math.PI],
		] as const) {
			const at = within(f, [b, 0, z], turn);
			const h = wide / 2;
			const ring = (by: number): P[] => [
				[-h + by, eave - 0.02],
				[h - by, eave - 0.02],
				[0, eave + rise - by * 0.7],
			];
			sheet(shape, at, ring(0.01), [], 0.011, {
				stuff: "planks",
				tint: toned(trim.tint, 0.98),
				seed: 40 + k,
			});
			sheet(
				shape,
				within(at, [0, 0, 0], Math.PI),
				ring(0.01),
				[],
				0.02,
				{ ...trim, seed: 41 },
				() => 0.6,
			);
			for (const s of [-1, 1])
				swept(
					shape,
					at,
					[
						[s * h, eave + 0.03, 0.03],
						[0, eave + rise + 0.09, 0.03],
					],
					oblong(0.035, 0.12),
					trim,
				);
		}
	}
}

/** The lower edge of what hangs from the eaves, for each metre along: points, or half rounds. */
const teeth = {
	dagger: {
		wide: 0.15,
		drop: 0.52,
		foot: [
			[-0.5, 0.2],
			[0, 0],
			[0.5, 0.2],
		],
	},
	scale: {
		wide: 0.24,
		drop: 0.42,
		foot: [
			[-0.5, 0.36],
			[-0.42, 0.18],
			[-0.22, 0.04],
			[0, 0],
			[0.22, 0.04],
			[0.42, 0.18],
			[0.5, 0.36],
		],
	},
} as const;
/** What hangs from an edge that goes from `a` to `b`, looking along that frame's +z, with its top at `y`. */
function hung(
	{ shape, panes }: Made,
	f: Frame,
	[a, b]: P,
	y: number,
	shed: Shed,
) {
	const { edge, seed } = shed;
	const tint = trimOf(shed);
	const long = b - a;
	if (edge === "none" || long < 0.2) return;
	if (edge === "fascia") {
		const deep = shed.bears === "concrete" ? 0.36 : 0.3;
		board(
			shape,
			f,
			[a, y - deep * 0.62, 0],
			[b, y + deep * 0.38, 0.05],
			{ stuff: "paint", tint: toned(shed.paint, 1.04), seed: seed % 200 },
			{ laid: true },
		);
		return;
	}
	if (edge === "glass") {
		const many = Math.max(1, Math.round(long / 1.1));
		const iron: Of = { stuff: "iron", tint: shed.paint, seed: 5 };
		quad(
			panes,
			f,
			[
				[a, y - 0.92, 0.02],
				[b, y - 0.92, 0.02],
				[b, y, 0.02],
				[a, y, 0.02],
			],
			PANE,
			{ from: [a, 0] },
		);
		for (const h of [y - 0.94, y - 0.03])
			board(shape, f, [a, h, 0], [b, h + 0.05, 0.045], iron);
		for (let k = 0; k <= many; k++) {
			const x = Math.min(b - 0.04, a + (long * k) / many);
			board(shape, f, [x, y - 0.89, 0], [x + 0.04, y - 0.03, 0.045], iron, {
				but: "td",
			});
		}
		return;
	}
	const { wide, drop, foot } = teeth[edge];
	const many = Math.max(1, Math.round(long / wide));
	const w = long / many;
	for (let k = 0; k < many; k++) {
		const x = a + w * (k + 0.5);
		const of: Of = {
			stuff: "paint",
			tint: toned(tint, 0.94 + 0.03 * ((k * 5) % 4)),
			seed: (k * 13) % 256,
		};
		const points = foot.map(([u, v]): P => [
			x + u * (w - 0.012),
			y - drop + v * wide * 1.6,
		]);
		const top: P[] = [
			[x + w / 2 - 0.006, y],
			[x - w / 2 + 0.006, y],
		];
		for (const [z, turned_] of [
			[0.022, false],
			[0, true],
		] as const) {
			const ring = [...points, ...top];
			const own = turned_ ? within(f, [0, 0, 0], Math.PI) : f;
			sheet(
				shape,
				own,
				turned_ ? ring.map(([u, v]): P => [-u, v]).toReversed() : ring,
				[],
				z,
				of,
				() => (turned_ ? 0.6 : 1),
			);
		}
	}
	board(
		shape,
		f,
		[a, y - 0.06, 0.022],
		[b, y + 0.07, 0.06],
		{ stuff: "paint", tint, seed: 8 },
		{ laid: true },
	);
}
/** What hangs from all four edges of the roof. */
export function edged(made: Made, f: Frame, shed: Shed) {
	const { from, to, front, back, line, roof, walled } = shed;
	const [y0, y1] = [line[0]![1], line.at(-1)![1]];
	const thin = 0.006;
	hung(made, within(f, [0, 0, front + thin]), [from, to], y0, shed);
	if (!walled)
		hung(made, within(f, [0, 0, back - thin], Math.PI), [-to, -from], y1, shed);
	const level = Math.abs(y0 - y1) < 0.01;
	// (Across a roof that rises or falls only a board goes along with it, and that is there.)
	if (level && (roof === "gable" || roof === "flat" || roof === "saw"))
		for (const side of [-1, 1] as const) {
			if (shed.joins[side < 0 ? 0 : 1]) continue;
			hung(
				made,
				within(
					f,
					[side < 0 ? from - 0.03 : to + 0.03, 0, 0],
					(side * Math.PI) / 2,
				),
				side < 0 ? [back, front] : [-front, -back],
				y0,
				shed,
			);
		}
}
